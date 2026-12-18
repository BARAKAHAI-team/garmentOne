import { NextFunction, Request, Response, Router } from 'express';
import { requireAdmin as defaultRequireAdmin } from '../middleware/auth';
import { EngineError, validateDefinition } from './engine';
import { CalculatorStore, defaultCalculatorStore } from './store';
import type { CalculatorTestCaseRecord, GarmentDefinition } from './types';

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
