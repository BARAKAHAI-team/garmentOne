import { NextResponse } from 'next/server';
import { calculatorEnv } from './config';
import { calculate } from './engine';
import { sumEstimateTotals } from './money';
import {
  CalculatorStore,
  defaultCalculatorStore,
  type PublishedGarmentVersion,
  type StoredEstimateLine,
} from './store';
import { estimateRequestSchema } from './validators';
import type { z } from 'zod';

const MAX_BODY_BYTES = 32 * 1024;

type GlobalWithStore = typeof globalThis & {
  __g1CalculatorStore?: CalculatorStore;
};

export function getCalculatorStore(): CalculatorStore {
  const g = globalThis as GlobalWithStore;
  if (!g.__g1CalculatorStore) {
    g.__g1CalculatorStore = defaultCalculatorStore;
  }
  return g.__g1CalculatorStore;
}

export async function readBoundedJsonBody(
  req: Request
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  const cl = Number(req.headers.get('content-length') ?? 0);
  if (Number.isFinite(cl) && cl > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Request payload exceeds 32 KB limit' },
        { status: 413 }
      ),
    };
  }

  const rawText = await req.text();
  if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Request payload exceeds 32 KB limit' },
        { status: 413 }
      ),
    };
  }

  try {
    return { ok: true, data: rawText ? JSON.parse(rawText) : {} };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }),
    };
  }
}

export async function evaluateLines(
  store: CalculatorStore,
  rawLines: z.infer<typeof estimateRequestSchema>['lines']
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
      breakdownMode: calculatorEnv.CALC_BREAKDOWN_MODE,
      mode: calculatorEnv.CALC_CONTRAST_MODE,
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

export async function resolveVersionFieldMeta(
  store: CalculatorStore,
  lines: StoredEstimateLine[]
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
