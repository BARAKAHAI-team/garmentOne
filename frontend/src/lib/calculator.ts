export type FabricType = 'woven' | 'knit';

export interface FabricEstimateInput {
  fabricType: FabricType;
  qty: number;
  consumption: number;
  wastagePercent: number;
  rate: number;
}

export interface FabricEstimate {
  unit: 'm' | 'kg';
  netLabel: string;
  qty: number;
  consumption: number;
  wastagePercent: number;
  rate: number;
  /** Unrounded raw figures */
  rawNet: number;
  rawWastage: number;
  rawTotal: number;
  rawTotalCost: number;
  /** Displayed 2-decimal figures guaranteed to satisfy netDisplay + wastageDisplay === totalDisplay */
  netDisplay: number;
  wastageDisplay: number;
  totalDisplay: number;
  /** Whole rupee total and 2-decimal cost per piece, derived from unrounded total */
  totalCostRounded: number;
  costPerPiece: number;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function calculateFabricEstimate(input: FabricEstimateInput): FabricEstimate {
  const qty = Number.isFinite(input.qty) && input.qty >= 0 ? input.qty : 0;
  const consumption =
    Number.isFinite(input.consumption) && input.consumption >= 0 ? input.consumption : 0;
  const wastagePercent =
    Number.isFinite(input.wastagePercent) && input.wastagePercent >= 0
      ? Math.min(100, input.wastagePercent)
      : 0;
  const rate = Number.isFinite(input.rate) && input.rate >= 0 ? input.rate : 0;

  const rawNet = qty * consumption;
  const rawTotal = rawNet * (1 + wastagePercent / 100);
  const rawWastage = rawTotal - rawNet;

  // Round net and total to 2 decimals, then derive wastage display so displayed parts always sum exactly.
  const netDisplay = round2(rawNet);
  const totalDisplay = round2(rawTotal);
  const wastageDisplay = round2(totalDisplay - netDisplay);

  const rawTotalCost = rawTotal * rate;
  const totalCostRounded = Math.round(rawTotalCost);
  const costPerPiece = qty > 0 ? round2(rawTotalCost / qty) : 0;

  return {
    unit: input.fabricType === 'woven' ? 'm' : 'kg',
    netLabel: input.fabricType === 'woven' ? 'Net meterage' : 'Net weight',
    qty,
    consumption,
    wastagePercent,
    rate,
    rawNet,
    rawWastage,
    rawTotal,
    rawTotalCost,
    netDisplay,
    wastageDisplay,
    totalDisplay,
    totalCostRounded,
    costPerPiece,
  };
}
