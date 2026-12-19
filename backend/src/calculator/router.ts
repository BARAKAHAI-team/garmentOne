import { NextFunction, Request, Response, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env';
import { requireAuth as defaultRequireAuth } from '../middleware/auth';
import { calculate, toPublicDefinition } from './engine';
import { sumEstimateTotals } from './money';
import { generateEstimatePdf } from './reports/pdf';
import { generateEstimateXlsx } from './reports/xlsx';
import { CalculatorStore, defaultCalculatorStore, type PublishedGarmentVersion } from './store';
import type { ContrastMode, FabricResult } from './types';
import { calculateBodySchema, estimateRequestSchema } from './validators';

const MAX_BODY_BYTES = 32 * 1024;

function enforcePayloadLimit(req: Request, res: Response, next: NextFunction) {
  const cl = Number(req.headers['content-length'] ?? 0);
  if (Number.isFinite(cl) && cl > MAX_BODY_BYTES) {
    return res.status(413).json({ error: 'Request payload exceeds 32 KB limit' });
  }
  if (req.body !== undefined) {
    const serializedBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
    if (serializedBytes > MAX_BODY_BYTES) {
      return res.status(413).json({ error: 'Request payload exceeds 32 KB limit' });
    }
  }
  return next();
}

export interface CalculatorRouterOptions {
  store?: CalculatorStore;
  requireAuthMiddleware?: (req: Request, res: Response, next: NextFunction) => unknown;
  contrastEnabled?: boolean;
  contrastMode?: ContrastMode;
  breakdownMode?: 'areas' | 'full';
  disableRateLimit?: boolean;
}

export function createCalculatorRouter(options: CalculatorRouterOptions = {}): Router {
  const router = Router();
  const store = options.store ?? defaultCalculatorStore;
  const authGuard = options.requireAuthMiddleware ?? defaultRequireAuth;
  const contrastEnabled = options.contrastEnabled ?? env.CALC_CONTRAST_ENABLED;
  const contrastMode = options.contrastMode ?? env.CALC_CONTRAST_MODE;
  const breakdownMode = options.breakdownMode ?? env.CALC_BREAKDOWN_MODE;

  const noopLimiter = (_req: Request, _res: Response, next: NextFunction) => next();

  const calculateLimiter = options.disableRateLimit
    ? noopLimiter
    : rateLimit({
        windowMs: 60 * 1000,
        limit: 60,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { error: 'Too many requests. Wait a moment.' },
      });

  const previewLimiter = options.disableRateLimit
    ? noopLimiter
    : rateLimit({
        windowMs: 60 * 1000,
        limit: 20,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { error: 'Too many requests. Wait a moment.' },
      });

  const reportLimiter = options.disableRateLimit
    ? noopLimiter
    : rateLimit({
        windowMs: 60 * 1000,
        limit: 20,
        keyGenerator: (req) => req.user?.id ?? req.ip ?? 'anon',
        validate: { keyGeneratorIpFallback: false },
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { error: 'Too many report requests. Wait a moment.' },
      });

  // GET /api/v1/calculator/garments
  router.get('/garments', async (_req, res, next) => {
    try {
      const garments = await store.listPublishedGarments();
      res.json({
        features: { contrast: contrastEnabled },
        garments,
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/v1/calculator/garments/:slug
  router.get('/garments/:slug', async (req, res, next) => {
    try {
      const slug = String(req.params.slug ?? '').trim();
      const garment = await store.getPublishedGarment(slug);
      if (!garment) {
        return res.status(404).json({ error: 'Garment not found' });
      }

      const etag = `"${garment.definitionHash.slice(0, 16)}-v${garment.versionNo}"`;
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.setHeader('ETag', etag);

      if (req.headers['if-none-match'] === etag) {
        return res.status(304).end();
      }

      return res.json(toPublicDefinition(garment.definition));
    } catch (err) {
      next(err);
    }
  });

  // POST /api/v1/calculator/garments/:slug/calculate
  router.post(
    '/garments/:slug/calculate',
    calculateLimiter,
    enforcePayloadLimit,
    async (req, res, next) => {
      try {
        const parsed = calculateBodySchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(422).json({
            error: 'Malformed calculation payload',
            details: parsed.error.issues.map((i) => ({
              path: i.path.join('.'),
              message: i.message,
            })),
          });
        }

        const slug = String(req.params.slug ?? '').trim();
        const garment = await store.getPublishedGarment(slug);
        if (!garment) {
          return res.status(404).json({ error: 'Garment not found' });
        }

        // Verify assignment keys refer to known fabric keys on this garment
        const knownFabrics = new Set(garment.definition.fabrics.map((f) => f.key));
        const cleanAssignments = parsed.data.assignments ?? {};
        for (const [pieceKey, fabricKey] of Object.entries(cleanAssignments)) {
          if (!knownFabrics.has(fabricKey)) {
            return res.status(422).json({
              error: 'Malformed assignment payload',
              details: [{ path: `assignments.${pieceKey}`, message: `Unknown fabric '${fabricKey}'` }],
            });
          }
        }

        const result = calculate(
          garment.definition,
          parsed.data.inputs,
          cleanAssignments,
          {
            strict: true,
            breakdownMode,
            mode: contrastMode,
            fabricNames: parsed.data.fabric_names,
            order: parsed.data.order,
          }
        );

        // §7: Always HTTP 200 for both `ok` and `invalid`
        return res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  // Shared helper for /estimates/preview and POST /estimates
  async function evaluateLines(
    rawLines: ReturnType<typeof estimateRequestSchema.parse>['lines']
  ): Promise<
    | {
        ok: true;
        lines: Array<{
          garment: PublishedGarmentVersion;
          label: string;
          quantity: number;
          inputs: Record<string, unknown>;
          assignments: Record<string, string>;
          fabric_names: Record<string, string>;
          rates: Record<string, number | string>;
          result: ReturnType<typeof calculate>;
        }>;
        totals: {
          line_count: number;
          total_quantity: number;
          total_m: number;
          total_m_str: string;
          estimate_total: number;
          estimate_total_str: string;
          by_fabric: Record<string, { label: string; total_m: number; total_m_str: string; cost: number }>;
        };
      }
    | {
        ok: false;
        lineErrors: Array<{ index: number; errors: Array<{ field: string; message: string }> }>;
        unknownGarment?: string;
        badAssignment?: { index: number; message: string };
      }
  > {
    const lineResults = [];
    const lineErrors: Array<{ index: number; errors: Array<{ field: string; message: string }> }> = [];

    for (let i = 0; i < rawLines.length; i += 1) {
      const line = rawLines[i];
      const garment = await store.getPublishedGarment(line.garment_slug);
      if (!garment) {
        return { ok: false, lineErrors: [], unknownGarment: line.garment_slug };
      }

      const knownFabrics = new Set(garment.definition.fabrics.map((f) => f.key));
      for (const [pk, fk] of Object.entries(line.assignments ?? {})) {
        if (!knownFabrics.has(fk)) {
          return {
            ok: false,
            lineErrors: [],
            badAssignment: { index: i, message: `Unknown fabric '${fk}' for '${pk}'` },
          };
        }
      }

      const calcRes = calculate(garment.definition, line.inputs, line.assignments ?? {}, {
        strict: true,
        breakdownMode,
        mode: contrastMode,
        fabricNames: line.fabric_names ?? {},
        order: {
          quantity: line.quantity,
          rates: line.rates ?? {},
        },
      });

      if (calcRes.status === 'invalid') {
        lineErrors.push({ index: i, errors: calcRes.errors });
      } else {
        lineResults.push({
          garment,
          label: line.label ?? `${garment.name} ${i + 1}`,
          quantity: line.quantity,
          inputs: line.inputs,
          assignments: line.assignments ?? {},
          fabric_names: line.fabric_names ?? {},
          rates: line.rates ?? {},
          result: calcRes,
        });
      }
    }

    if (lineErrors.length > 0) {
      return { ok: false, lineErrors };
    }

    const totalCostObj = sumEstimateTotals(
      lineResults.map((lr) => lr.result.order?.line_total_str ?? '0.00')
    );

    const byFabric = new Map<string, { label: string; totalM: number; cost: number }>();
    let totalMetres = 0;
    let totalQty = 0;

    for (const lr of lineResults) {
      totalQty += lr.quantity;
      totalMetres += lr.result.order?.total_m ?? 0;
      for (const [fKey, fOrder] of Object.entries(lr.result.order?.fabrics ?? {})) {
        const cur = byFabric.get(fKey) ?? { label: fOrder.label, totalM: 0, cost: 0 };
        cur.totalM += fOrder.total_m;
        cur.cost += fOrder.cost;
        byFabric.set(fKey, cur);
      }
    }

    const byFabricOut: Record<
      string,
      { label: string; total_m: number; total_m_str: string; cost: number }
    > = {};
    for (const [k, v] of byFabric.entries()) {
      byFabricOut[k] = {
        label: v.label,
        total_m: Number(v.totalM.toFixed(2)),
        total_m_str: v.totalM.toFixed(2),
        cost: Number(v.cost.toFixed(2)),
      };
    }

    return {
      ok: true,
      lines: lineResults,
      totals: {
        line_count: lineResults.length,
        total_quantity: totalQty,
        total_m: Number(totalMetres.toFixed(2)),
        total_m_str: totalMetres.toFixed(2),
        estimate_total: totalCostObj.estimate_total,
        estimate_total_str: totalCostObj.estimate_total_str,
        by_fabric: byFabricOut,
      },
    };
  }

  // POST /api/v1/calculator/estimates/preview (Public)
  router.post(
    '/estimates/preview',
    previewLimiter,
    enforcePayloadLimit,
    async (req, res, next) => {
      try {
        const parsed = estimateRequestSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(422).json({
            error: 'Malformed preview payload',
            details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
          });
        }

        const evalRes = await evaluateLines(parsed.data.lines);
        if (!evalRes.ok) {
          if (evalRes.unknownGarment) {
            return res.status(404).json({ error: `Garment '${evalRes.unknownGarment}' not found` });
          }
          if (evalRes.badAssignment) {
            return res.status(422).json({ error: evalRes.badAssignment.message });
          }
          return res.status(200).json({
            status: 'invalid',
            line_errors: evalRes.lineErrors,
          });
        }

        return res.status(200).json({
          status: 'ok',
          meta: parsed.data.meta ?? {},
          lines: evalRes.lines.map((l, idx) => ({
            position: idx,
            label: l.label,
            garment_slug: l.garment.slug,
            garment_name: l.garment.name,
            version_no: l.garment.versionNo,
            quantity: l.quantity,
            result: l.result,
          })),
          totals: evalRes.totals,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // POST /api/v1/calculator/estimates (Authenticated, recalculates strictly on server)
  router.post(
    '/estimates',
    authGuard,
    enforcePayloadLimit,
    async (req, res, next) => {
      try {
        const parsed = estimateRequestSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(422).json({
            error: 'Malformed estimate payload',
            details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
          });
        }

        const evalRes = await evaluateLines(parsed.data.lines);
        if (!evalRes.ok) {
          if (evalRes.unknownGarment) {
            return res.status(404).json({ error: `Garment '${evalRes.unknownGarment}' not found` });
          }
          return res.status(422).json({
            error: evalRes.badAssignment?.message ?? 'Invalid estimate measurements',
            line_errors: evalRes.lineErrors,
          });
        }

        const stored = await store.createEstimate({
          userId: req.user!.id,
          meta: parsed.data.meta ?? {},
          totals: evalRes.totals,
          lines: evalRes.lines.map((l, idx) => ({
            garment_version_id: l.garment.versionId,
            garment_slug: l.garment.slug,
            garment_name: l.garment.name,
            version_no: l.garment.versionNo,
            label: l.label,
            quantity: l.quantity,
            inputs: l.inputs,
            assignments: l.assignments,
            fabric_names: l.fabric_names,
            rates: l.rates,
            result: l.result as unknown as Record<string, unknown>,
            position: idx,
          })),
        });

        return res.status(201).json({
          id: stored.id,
          reference_no: stored.reference_no,
          created_at: stored.created_at,
          meta: stored.meta,
          totals: stored.totals,
          lines: stored.lines,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/v1/calculator/estimates (Authenticated, current user paginated)
  router.get('/estimates', authGuard, async (req, res, next) => {
    try {
      const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
      const pageSize = Math.min(50, Math.max(1, Number.parseInt(String(req.query.page_size ?? '20'), 10) || 20));
      const { items, total } = await store.listEstimatesForUser(req.user!.id, page, pageSize);
      return res.json({
        items,
        page,
        page_size: pageSize,
        total,
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/v1/calculator/estimates/:id (Authenticated, own estimate only -> 404 for others)
  router.get('/estimates/:id', authGuard, async (req, res, next) => {
    try {
      const est = await store.getEstimateForUser(String(req.params.id), req.user!.id);
      if (!est) {
        return res.status(404).json({ error: 'Estimate not found' });
      }
      return res.json(est);
    } catch (err) {
      next(err);
    }
  });

  async function resolveVersionFieldMeta(
    lines: Array<{ garment_version_id: string }>
  ): Promise<Map<string, Array<{ key: string; label: string; unit: string | null }>>> {
    const map = new Map<string, Array<{ key: string; label: string; unit: string | null }>>();
    for (const l of lines) {
      if (map.has(l.garment_version_id)) continue;
      const ver = await store.getVersionById(l.garment_version_id);
      if (ver) {
        map.set(
          l.garment_version_id,
          ver.definition.fields.map((f) => ({
            key: f.key,
            label: f.label,
            unit: f.unit ?? null,
          }))
        );
      }
    }
    return map;
  }

  // GET /api/v1/calculator/estimates/:id/report.pdf
  router.get(
    '/estimates/:id/report.pdf',
    authGuard,
    reportLimiter,
    async (req, res, next) => {
      try {
        const est = await store.getEstimateForUser(String(req.params.id), req.user!.id);
        if (!est) {
          return res.status(404).json({ error: 'Estimate not found' });
        }
        const fieldMeta = await resolveVersionFieldMeta(est.lines);
        const pdfBuffer = await generateEstimatePdf(est, fieldMeta);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${est.reference_no}.pdf"`
        );
        return res.send(pdfBuffer);
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/v1/calculator/estimates/:id/report.xlsx
  router.get(
    '/estimates/:id/report.xlsx',
    authGuard,
    reportLimiter,
    async (req, res, next) => {
      try {
        const est = await store.getEstimateForUser(String(req.params.id), req.user!.id);
        if (!est) {
          return res.status(404).json({ error: 'Estimate not found' });
        }
        const fieldMeta = await resolveVersionFieldMeta(est.lines);
        const xlsxBuffer = await generateEstimateXlsx(est, fieldMeta);
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${est.reference_no}.xlsx"`
        );
        return res.send(xlsxBuffer);
      } catch (err) {
        next(err);
      }
    }
  );

  void (0 as unknown as FabricResult);
  return router;
}
