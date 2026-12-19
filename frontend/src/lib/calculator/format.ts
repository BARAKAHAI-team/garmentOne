import type { PublicFieldDef } from './types';

export function formatMetres(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCm(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** Areas: grouped integers, with decimals only when non-zero (§9.10). */
export function formatAreaCm2(value: number): string {
  const rounded2 = Math.round(value * 100) / 100;
  const hasDecimals = Math.abs(rounded2 - Math.trunc(rounded2)) > 1e-6;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rounded2);
}

/** Money: INR with en-IN grouping, 2 decimals (compact panel drops `.00`). */
export function formatMoneyINR(value: number, compact = false): string {
  const isWhole = Math.abs(value - Math.round(value)) < 1e-9;
  const decimals = compact && isWhole ? 0 : 2;
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

/**
 * Accepts `.` or `,` decimal separator; empty string returns `null` (not entered),
 * while `"0"` returns `0` as a genuine value.
 */
export function parseDecimalInput(raw: string | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function buildInitialRawInputs(
  fields: PublicFieldDef[],
  presetValues?: Record<string, number>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) {
    if (presetValues && Object.prototype.hasOwnProperty.call(presetValues, f.key)) {
      out[f.key] = String(presetValues[f.key]);
    } else if (f.default !== undefined) {
      out[f.key] = String(f.default);
    } else {
      out[f.key] = '';
    }
  }
  return out;
}

export function buildNumericScope(
  fields: PublicFieldDef[],
  rawInputs: Record<string, string>
): Record<string, number> {
  const scope: Record<string, number> = {};
  for (const f of fields) {
    const parsed = parseDecimalInput(rawInputs[f.key]);
    scope[f.key] = parsed === null ? (f.default ?? 0) : parsed;
  }
  return scope;
}

export function serializeInputsForApi(
  fields: PublicFieldDef[],
  rawInputs: Record<string, string>,
  activeExtraFabrics?: Set<string>
): Record<string, number | boolean | null> {
  const out: Record<string, number | boolean | null> = {};
  for (const f of fields) {
    if (
      activeExtraFabrics &&
      f.visible_when_fabric_used &&
      !activeExtraFabrics.has(f.visible_when_fabric_used)
    ) {
      continue;
    }
    const raw = rawInputs[f.key];
    if (f.type === 'toggle') {
      const parsed = parseDecimalInput(raw);
      out[f.key] = Boolean(parsed ?? f.default ?? 0);
      continue;
    }
    const parsed = parseDecimalInput(raw);
    if (parsed !== null && parsed >= 0) {
      out[f.key] = parsed;
    } else if (!f.required && f.default !== undefined && (raw === undefined || raw.trim() === '')) {
      out[f.key] = f.default;
    } else if (f.required && f.default !== undefined && raw === undefined) {
      out[f.key] = f.default;
    } else {
      out[f.key] = null;
    }
  }
  return out;
}
