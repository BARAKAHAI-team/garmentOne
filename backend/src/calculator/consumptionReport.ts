export const CONSUMPTION_VARIANT_OFFSETS_CM = {
  oneGarmentOneWay: 2,
  allGarmentOneWay: 4,
  csv: 8,
  checksFabric: 14,
} as const;

export interface ConsumptionMatrixRow {
  key: 'main' | 'contrast_1' | 'contrast_2';
  label: string;
  used: boolean;
  widthIn: number;
  standardCm: number;
  oneGarmentOneWayCm: number | null;
  allGarmentOneWayCm: number | null;
  csvCm: number | null;
  checksFabricCm: number | null;
}

export interface ShrinkageSummary {
  lengthPct: number;
  widthPct: number;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function toNum(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const parsed = Number.parseFloat(v.replace(/,/g, '').trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function extractShrinkage(inputs: Record<string, unknown> | undefined): ShrinkageSummary {
  return {
    lengthPct: toNum(inputs?.shrink_len, 0),
    widthPct: toNum(inputs?.shrink_wid, 0),
  };
}

/**
 * Builds the 3-row COSTING CONSUMPTION REPORT matrix (MAIN FABRIC, CONTRAST 1, CONTRAST 2).
 * - Bias row is omitted (internal bias value routes via C104:C106).
 * - +2 / +4 / +8 / +14 cm variant columns are populated ONLY for MAIN FABRIC.
 */
export function buildConsumptionMatrixRows(
  fabrics:
    | Record<
        string,
        {
          used?: boolean;
          label?: string;
          name?: string;
          width_in?: number;
          final_cm?: number;
        }
      >
    | undefined,
  inputs?: Record<string, unknown>,
  fabricNames?: Record<string, string>
): ConsumptionMatrixRow[] {
  const mainWidthFallback = toNum(
    (fabrics?.main?.used ? fabrics.main.width_in : undefined) ?? inputs?.main_width_in,
    56
  );

  const specs: Array<{ key: ConsumptionMatrixRow['key']; baseLabel: string }> = [
    { key: 'main', baseLabel: 'MAIN FABRIC' },
    { key: 'contrast_1', baseLabel: 'CONTRAST 1' },
    { key: 'contrast_2', baseLabel: 'CONTRAST 2' },
  ];

  const rows: ConsumptionMatrixRow[] = [];

  for (const spec of specs) {
    const fb = fabrics?.[spec.key];
    const used = Boolean(fb?.used && Number(fb.final_cm ?? 0) !== 0);
    const customName = (fb?.name ?? fabricNames?.[spec.key] ?? '').trim();
    const label = customName ? `${spec.baseLabel} (${customName})` : spec.baseLabel;
    const widthIn = toNum(
      (fb?.used ? fb.width_in : undefined) ?? inputs?.[`${spec.key}_width_in`],
      mainWidthFallback
    );
    const standardCm = fb?.used ? round2(Number(fb.final_cm ?? 0)) : 0;
    const isMain = spec.key === 'main';

    rows.push({
      key: spec.key,
      label,
      used,
      widthIn,
      standardCm,
      oneGarmentOneWayCm: isMain
        ? round2(standardCm + CONSUMPTION_VARIANT_OFFSETS_CM.oneGarmentOneWay)
        : null,
      allGarmentOneWayCm: isMain
        ? round2(standardCm + CONSUMPTION_VARIANT_OFFSETS_CM.allGarmentOneWay)
        : null,
      csvCm: isMain ? round2(standardCm + CONSUMPTION_VARIANT_OFFSETS_CM.csv) : null,
      checksFabricCm: isMain
        ? round2(standardCm + CONSUMPTION_VARIANT_OFFSETS_CM.checksFabric)
        : null,
    });
  }

  return rows;
}
