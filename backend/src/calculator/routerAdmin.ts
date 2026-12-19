import { NextFunction, Request, Response, Router } from 'express';
import { requireAdmin as defaultRequireAdmin } from '../middleware/auth';
import { calculate, EngineError, validateDefinition } from './engine';
import { CalculatorStore, defaultCalculatorStore } from './store';
import type { CalculatorTestCaseRecord, FabricUsedResult, GarmentDefinition } from './types';
import { calculateBodySchema } from './validators';

export interface AdminCalculatorRouterOptions {
  store?: CalculatorStore;
  requireAdminMiddleware?: (req: Request, res: Response, next: NextFunction) => unknown;
}

export function createAdminCalculatorRouter(options: AdminCalculatorRouterOptions = {}): Router {
  const router = Router();
  const store = options.store ?? defaultCalculatorStore;
  const adminGuard = options.requireAdminMiddleware ?? defaultRequireAdmin;

  router.use(adminGuard);

  // POST /api/v1/admin/calculator/garments/:slug/validate
  router.post('/garments/:slug/validate', async (req, res, next) => {
    try {
      const defn = (req.body?.definition as GarmentDefinition | undefined) ??
        (await store.getPublishedGarment(String(req.params.slug)))?.definition;

      if (!defn) {
        return res.status(404).json({ error: 'Definition not found' });
      }
      const problems = validateDefinition(defn);
      return res.json({ valid: problems.length === 0, problems });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/v1/admin/calculator/garments/:slug/test
  router.post('/garments/:slug/test', async (req, res, next) => {
    try {
      const slug = String(req.params.slug);
      const published = await store.getPublishedGarment(slug);
      const defn = (req.body?.definition as GarmentDefinition | undefined) ?? published?.definition;
      if (!defn) {
        return res.status(404).json({ error: 'Definition not found' });
      }
      const cases = (req.body?.test_cases as CalculatorTestCaseRecord[] | undefined) ?? [];
      const results = await store.runTestCasesForDefinition(defn, cases);
      return res.json({
        passed: results.every((r) => r.passed),
        results,
      });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/v1/admin/calculator/garments/:slug/compare
  router.post('/garments/:slug/compare', async (req, res, next) => {
    try {
      const parsed = calculateBodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(422).json({
          error: 'Malformed compare payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        });
      }

      const slug = String(req.params.slug ?? '').trim();
      const published = await store.getPublishedGarment(slug);
      if (!published) {
        return res.status(404).json({ error: 'Garment not found' });
      }

      const knownFabrics = new Set(published.definition.fabrics.map((f) => f.key));
      for (const [pk, fk] of Object.entries(parsed.data.assignments ?? {})) {
        if (!knownFabrics.has(fk)) {
          return res.status(422).json({
            error: 'Malformed assignment payload',
            details: [{ path: `assignments.${pk}`, message: `Unknown fabric '${fk}'` }],
          });
        }
      }

      const corrected = calculate(published.definition, parsed.data.inputs, parsed.data.assignments, {
        strict: true,
        breakdownMode: 'areas',
        mode: 'corrected',
        fabricNames: parsed.data.fabric_names,
        order: parsed.data.order,
      });

      const excelCompat = calculate(published.definition, parsed.data.inputs, parsed.data.assignments, {
        strict: true,
        breakdownMode: 'areas',
        mode: 'excel_compat',
        fabricNames: parsed.data.fabric_names,
        order: parsed.data.order,
      });

      const differences: Record<
        string,
        {
          label: string;
          used: boolean;
          corrected_cm: number | null;
          excel_compat_cm: number | null;
          diff_cm: number | null;
        }
      > = {};

      for (const fb of published.definition.fabrics) {
        const cFb = corrected.fabrics[fb.key];
        const eFb = excelCompat.fabrics[fb.key];
        const cUsed = Boolean(cFb?.used);
        const eUsed = Boolean(eFb?.used);
        const cCm = cUsed ? (cFb as FabricUsedResult).final_cm : null;
        const eCm = eUsed ? (eFb as FabricUsedResult).final_cm : null;
        differences[fb.key] = {
          label: fb.label,
          used: cUsed || eUsed,
          corrected_cm: cCm,
          excel_compat_cm: eCm,
          diff_cm: cCm !== null && eCm !== null ? eCm - cCm : null,
        };
      }

      return res.json({
        slug: published.slug,
        version: published.versionNo,
        status: corrected.status === 'ok' && excelCompat.status === 'ok' ? 'ok' : 'invalid',
        corrected,
        excel_compat: excelCompat,
        differences,
      });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/v1/admin/calculator/garments/:slug/publish
  router.post('/garments/:slug/publish', async (req, res, next) => {
    try {
      const defn = req.body?.definition as GarmentDefinition | undefined;
      if (!defn) {
        return res.status(422).json({ error: 'Definition payload is required' });
      }
      const problems = validateDefinition(defn);
      if (problems.length > 0) {
        return res.status(422).json({ error: 'Definition validation failed', problems });
      }
      const testCases = (req.body?.test_cases as Array<Omit<CalculatorTestCaseRecord, 'id' | 'garment_id'>> | undefined) ?? [];
      const out = await store.seedAndPublishDefinition(defn, {
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        publishedBy: req.user?.id ?? null,
        testCases,
      });
      return res.status(200).json({
        created: out.created,
        slug: out.version.slug,
        version: out.version.versionNo,
      });
    } catch (err) {
      if (err instanceof EngineError) {
        return res.status(422).json({ error: err.message });
      }
      next(err);
    }
  });

  return router;
}
