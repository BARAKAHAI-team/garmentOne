import type { FabricResult, OrderFabricLine, OrderTotalsResult } from './types';

/**
 * Exact fixed-point Decimal arithmetic backed by BigInt so order metres and money
 * strictly obey ROUND_HALF_UP without IEEE-754 floating-point drift.
 */

const BIGINT_ZERO = BigInt(0);
const BIGINT_ONE = BigInt(1);
const BIGINT_TWO = BigInt(2);
const BIGINT_TEN = BigInt(10);

interface ParsedDecimal {
  sign: -1 | 1;
  digits: bigint;
  scale: number;
}

function parseDecimal(raw: string | number): ParsedDecimal {
  const s = typeof raw === 'number' ? raw.toString() : raw.trim();
  if (!s) throw new Error('Empty decimal value');

  let str = s;
  let sign: -1 | 1 = 1;
  if (str.startsWith('-')) {
    sign = -1;
    str = str.slice(1);
  } else if (str.startsWith('+')) {
    str = str.slice(1);
  }

  // Handle scientific notation (e.g. 1.23e-7)
  const expMatch = str.match(/^(\d+(?:\.\d+)?)[eE]([+-]?\d+)$/);
  if (expMatch) {
    const mantissa = expMatch[1];
    const exp = Number.parseInt(expMatch[2], 10);
    const dotIdx = mantissa.indexOf('.');
    const baseDigits = mantissa.replace('.', '');
    const baseScale = dotIdx === -1 ? 0 : mantissa.length - dotIdx - 1;
    const netScale = baseScale - exp;
    const big = BigInt(baseDigits);
    if (netScale >= 0) {
      return { sign: big === BIGINT_ZERO ? 1 : sign, digits: big, scale: netScale };
    }
    return {
      sign: big === BIGINT_ZERO ? 1 : sign,
      digits: big * BIGINT_TEN ** BigInt(-netScale),
      scale: 0,
    };
  }

  if (!/^\d+(?:\.\d+)?$/.test(str)) {
    throw new Error(`Invalid decimal string: ${raw}`);
  }

  const dotIdx = str.indexOf('.');
  if (dotIdx === -1) {
    const big = BigInt(str);
    return { sign: big === BIGINT_ZERO ? 1 : sign, digits: big, scale: 0 };
  }
  const intPart = str.slice(0, dotIdx);
  const fracPart = str.slice(dotIdx + 1);
  const big = BigInt(`${intPart}${fracPart}`);
  return {
    sign: big === BIGINT_ZERO ? 1 : sign,
    digits: big,
    scale: fracPart.length,
  };
}

function roundParsedHalfUp(d: ParsedDecimal, places: number): ParsedDecimal {
  if (d.digits === BIGINT_ZERO) return { sign: 1, digits: BIGINT_ZERO, scale: places };
  if (d.scale <= places) {
    const padded = d.digits * BIGINT_TEN ** BigInt(places - d.scale);
    return { sign: d.sign, digits: padded, scale: places };
  }
  const diff = BigInt(d.scale - places);
  const divisor = BIGINT_TEN ** diff;
  const quotient = d.digits / divisor;
  const remainder = d.digits % divisor;
  const half = divisor / BIGINT_TWO;
  const rounded = remainder >= half ? quotient + BIGINT_ONE : quotient;
  return { sign: rounded === BIGINT_ZERO ? 1 : d.sign, digits: rounded, scale: places };
}

function multiplyParsed(a: ParsedDecimal, b: ParsedDecimal): ParsedDecimal {
  const prod = a.digits * b.digits;
  const sign: -1 | 1 = prod === BIGINT_ZERO ? 1 : ((a.sign * b.sign) as -1 | 1);
  return { sign, digits: prod, scale: a.scale + b.scale };
}

function addParsed(a: ParsedDecimal, b: ParsedDecimal): ParsedDecimal {
  const maxScale = Math.max(a.scale, b.scale);
  const aScaled = a.digits * BIGINT_TEN ** BigInt(maxScale - a.scale) * BigInt(a.sign);
  const bScaled = b.digits * BIGINT_TEN ** BigInt(maxScale - b.scale) * BigInt(b.sign);
  const sum = aScaled + bScaled;
  if (sum === BIGINT_ZERO) return { sign: 1, digits: BIGINT_ZERO, scale: maxScale };
  return {
    sign: sum < BIGINT_ZERO ? -1 : 1,
    digits: sum < BIGINT_ZERO ? -sum : sum,
    scale: maxScale,
  };
}

function formatParsed(d: ParsedDecimal): string {
  const str = d.digits.toString().padStart(d.scale + 1, '0');
  const prefix = d.sign < 0 && d.digits > BIGINT_ZERO ? '-' : '';
  if (d.scale === 0) return `${prefix}${str}`;
  const split = str.length - d.scale;
  return `${prefix}${str.slice(0, split)}.${str.slice(split)}`;
}

/**
 * Divide exact Decimal `numStr` by `denInt` and round HALF_UP to `places`.
 * Used for `final_cm / 100 * quantity`.
 */
export function roundHalfUpDecimal(value: string | number, places = 2): { str: string; num: number } {
  const rounded = roundParsedHalfUp(parseDecimal(value), places);
  const str = formatParsed(rounded);
  return { str, num: Number.parseFloat(str) };
}

export function roundHalfUpFloat(value: number, places = 2): number {
  if (!Number.isFinite(value)) return 0;
  return roundHalfUpDecimal(value.toPrecision(17), places).num;
}

/**
 * §6: Per line and per used fabric:
 *   total_m = round_half_up(final_cm / 100 * quantity, 2)
 *   cost    = round_half_up(total_m * rate, 2)     (strictly uses the ROUNDED metres)
 *   line_total = sum(cost over fabrics)
 */
export function computeOrderTotals(
  fabricsResult: Record<string, FabricResult>,
  quantity: number,
  rates: Record<string, number | string> = {}
): OrderTotalsResult {
  const safeQty = Math.max(1, Math.min(10_000_000, Math.trunc(quantity)));
  const qtyDec = parseDecimal(safeQty);
  const perCmToMetres = parseDecimal('0.01');

  const fabricLines: Record<string, OrderFabricLine> = {};
  const orderedLines: OrderFabricLine[] = [];
  let totalMetresAcc = parseDecimal(0);
  let lineTotalAcc = parseDecimal(0);

  for (const [key, fb] of Object.entries(fabricsResult)) {
    if (!fb.used) continue;

    // Exact unrounded (final_cm * 0.01 * qty), then ROUND_HALF_UP to 2 decimals
    const finalCmDec = parseDecimal(fb.final_cm.toString());
    const rawMetres = multiplyParsed(multiplyParsed(finalCmDec, perCmToMetres), qtyDec);
    const totalMDec = roundParsedHalfUp(rawMetres, 2);

    const rawRate = rates[key] ?? 0;
    const rateParsed = roundParsedHalfUp(parseDecimal(typeof rawRate === 'string' && rawRate.trim() === '' ? '0' : rawRate), 2);
    const safeRate = rateParsed.sign < 0 ? parseDecimal('0.00') : rateParsed;

    // Multiply the ROUNDED total_m by the rate, then ROUND_HALF_UP to 2 decimals
    const costDec = roundParsedHalfUp(multiplyParsed(totalMDec, safeRate), 2);

    const totalMStr = formatParsed(totalMDec);
    const rateStr = formatParsed(safeRate);
    const costStr = formatParsed(costDec);

    const entry: OrderFabricLine = {
      fabric: key,
      label: fb.label,
      ...(fb.name ? { name: fb.name } : {}),
      width_in: fb.width_in,
      final_cm: fb.final_cm,
      final_m: fb.final_m,
      total_m: Number.parseFloat(totalMStr),
      total_m_str: totalMStr,
      rate: Number.parseFloat(rateStr),
      rate_str: rateStr,
      cost: Number.parseFloat(costStr),
      cost_str: costStr,
    };
    fabricLines[key] = entry;
    orderedLines.push(entry);

    totalMetresAcc = addParsed(totalMetresAcc, totalMDec);
    lineTotalAcc = addParsed(lineTotalAcc, costDec);
  }

  const totalMSum = roundParsedHalfUp(totalMetresAcc, 2);
  const lineTotalSum = roundParsedHalfUp(lineTotalAcc, 2);

  return {
    quantity: safeQty,
    fabrics: fabricLines,
    lines: orderedLines,
    total_m: Number.parseFloat(formatParsed(totalMSum)),
    total_m_str: formatParsed(totalMSum),
    line_total: Number.parseFloat(formatParsed(lineTotalSum)),
    line_total_str: formatParsed(lineTotalSum),
  };
}

export function sumEstimateTotals(lineTotals: Array<string | number>): {
  estimate_total: number;
  estimate_total_str: string;
} {
  let acc = parseDecimal(0);
  for (const val of lineTotals) {
    acc = addParsed(acc, roundParsedHalfUp(parseDecimal(val), 2));
  }
  const rounded = roundParsedHalfUp(acc, 2);
  const str = formatParsed(rounded);
  return {
    estimate_total: Number.parseFloat(str),
    estimate_total_str: str,
  };
}
