'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import {
  buildConsumptionMatrixRows,
  extractShrinkage,
} from '@/lib/calculator/consumptionReport';
import {
  formatAreaCm2,
  formatCm,
  formatMetres,
  formatMoneyINR,
} from '@/lib/calculator/format';
import type {
  CalculateResponse,
  EstimateLineDraft,
  FabricUsedResult,
  PublicGarmentDefinition,
} from '@/lib/calculator/types';

const SHORT_FABRIC_LABELS: Record<string, string> = {
  main: 'Main fabric',
  contrast_1: '1-Contrast',
  contrast_2: '2-Contrast',
  bias: 'Bias',
};

function formatFabricHeading(
  fKey: string,
  fallbackLabel: string,
  customName?: string
): string {
  const short = SHORT_FABRIC_LABELS[fKey] ?? fallbackLabel;
  const trimmed = customName?.trim();
  return trimmed ? `${short} (${trimmed})` : short;
}

interface ResultPanelProps {
  line: EstimateLineDraft;
  definition: PublicGarmentDefinition;
  result: CalculateResponse | null;
  isUpdating: boolean;
  errorMsg: string | null;
  allLinesValid: boolean;
  invalidLinesCount: number;
  onRetry: () => void;
  onJumpToField: (fieldKey: string) => void;
  onChangeQuantity: (rawQty: string) => void;
  onChangeRate: (fabricKey: string, rawRate: string) => void;
  onAddGarment: () => void;
  onReviewDownload: () => void;
}

export function ResultPanel({
  line,
  definition,
  result,
  isUpdating,
  errorMsg,
  allLinesValid,
  onRetry,
  onJumpToField,
  onChangeQuantity,
  onChangeRate,
  onReviewDownload,
}: ResultPanelProps) {
  const [breakdownOpen, setBreakdownOpen] = React.useState(false);

  const usedFabrics = React.useMemo(() => {
    if (!result || result.status !== 'ok') return [];
    return Object.entries(result.fabrics)
      .filter(([, v]) => v.used)
      .map(([k, v]) => ({ key: k, data: v as FabricUsedResult }));
  }, [result]);

  const shrinkage = React.useMemo(
    () => extractShrinkage(line.rawInputs),
    [line.rawInputs]
  );

  const matrixRows = React.useMemo(() => {
    if (!result || result.status !== 'ok') return [];
    return buildConsumptionMatrixRows(result.fabrics, line.rawInputs, line.fabricNames);
  }, [result, line.rawInputs, line.fabricNames]);

  const missingErrors = result?.status === 'invalid' ? result.errors : [];
  const topMissing = missingErrors.slice(0, 6);
  const moreMissingCount = Math.max(0, missingErrors.length - topMissing.length);

  const fieldLookup = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const f of definition.fields) map.set(f.key, f.label);
    return map;
  }, [definition.fields]);

  const fabricHeading = (fKey: string, defaultLabel: string, resName?: string) =>
    formatFabricHeading(fKey, defaultLabel, resName ?? line.fabricNames[fKey]);

  const partBreakdownRows = React.useMemo(() => {
    if (!result || result.status !== 'ok') return [];
    const rows: Array<{ key: string; label: string; area: number; fabricLabel: string }> = [];
    for (const comp of result.components) {
      if (comp.visible === false) continue;
      for (const piece of comp.pieces) {
        const usedFb = result.fabrics[piece.fabric];
        const fallbackLabel =
          definition.fabrics.find((fb) => fb.key === piece.fabric)?.label ?? 'Main fabric';
        const customName =
          usedFb && usedFb.used ? usedFb.name : line.fabricNames[piece.fabric];
        rows.push({
          key: `${comp.key}.${piece.key}`,
          label: piece.label,
          area: piece.area_cm2,
          fabricLabel: formatFabricHeading(piece.fabric, fallbackLabel, customName),
        });
      }
    }
    return rows;
  }, [result, definition.fabrics, line.fabricNames]);

  return (
    <div className="overflow-hidden rounded-[8px] border border-ink/35 bg-paper">
      {/* Spreadsheet report header */}
      <div className="flex items-center justify-between gap-2 border-b border-ink/25 bg-cream px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-block rounded-[4px] border border-ink/25 bg-paper px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.05em] text-ink">
            PRINT
          </span>
          <h2 className="text-[14px] font-bold uppercase tracking-[0.03em] text-ink">
            Consumption Report
          </h2>
        </div>
        <span className="text-[12px] font-medium text-muted">{definition.name}</span>
      </div>

      {/* Live consumption summary */}
      <div
        aria-live="polite"
        className={cn(
          'transition-opacity duration-150',
          isUpdating ? 'opacity-60' : 'opacity-100'
        )}
      >
        {errorMsg && (
          <div className="m-3 rounded-[6px] border border-error/40 bg-error-tint px-3 py-2 text-[13px] text-error">
            <p>{errorMsg}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-1 font-semibold underline underline-offset-4 hover:text-ink cursor-pointer"
            >
              Try again
            </button>
          </div>
        )}

        {!result || result.status === 'invalid' ? (
          <div className="border-b border-line px-4 py-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[14px] font-semibold text-ink">
                {missingErrors.length > 0
                  ? `${missingErrors.length} ${missingErrors.length === 1 ? 'field' : 'fields'} needed`
                  : 'Enter measurements to calculate'}
              </p>
              {moreMissingCount > 0 && (
                <span className="text-[12px] text-muted tabular-nums">
                  +{moreMissingCount} more
                </span>
              )}
            </div>

            {topMissing.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {topMissing.map((err) => (
                  <button
                    key={err.field}
                    type="button"
                    onClick={() => onJumpToField(err.field)}
                    className="rounded-[4px] border border-line bg-cream px-2.5 py-1 text-[12px] font-medium text-ink transition-colors hover:border-ink hover:bg-paper cursor-pointer"
                  >
                    {fieldLookup.get(err.field) ?? err.field}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="border-b border-line">
            {/* Shrinkage header strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-cream/50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-muted tabular-nums">
              <span>Shrinkage</span>
              <span className="text-ink">
                Length {shrinkage.lengthPct}% &nbsp;|&nbsp; Width {shrinkage.widthPct}%
              </span>
            </div>

            {/* Excel PRINT Costing Consumption Report matrix */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-left text-[12px] tabular-nums">
                <thead>
                  <tr className="border-b border-line bg-cream text-[10px] font-bold uppercase tracking-[0.03em] text-muted">
                    <th className="border-r border-line px-2.5 py-2">Fabric</th>
                    <th className="border-r border-line px-2 py-2 text-center">Fabric width (in)</th>
                    <th className="border-r border-line px-2 py-2 text-right">Standard (cm)</th>
                    <th className="border-r border-line px-2 py-2 text-right">1G one way (cm)</th>
                    <th className="border-r border-line px-2 py-2 text-right">All one way (cm)</th>
                    <th className="border-r border-line px-2 py-2 text-right">CSV (cm)</th>
                    <th className="px-2.5 py-2 text-right">Checks fabric</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {matrixRows.map((row) => (
                    <tr key={row.key} className="bg-paper">
                      <td className="border-r border-line px-2.5 py-2 font-semibold text-ink whitespace-nowrap">
                        {row.label}
                      </td>
                      <td className="border-r border-line px-2 py-2 text-center text-muted">
                        {formatAreaCm2(row.widthIn)}
                      </td>
                      <td className="border-r border-line px-2 py-2 text-right font-semibold text-ink">
                        {row.standardCm.toFixed(2)}
                      </td>
                      <td className="border-r border-line px-2 py-2 text-right text-ink">
                        {row.oneGarmentOneWayCm !== null ? row.oneGarmentOneWayCm.toFixed(2) : ''}
                      </td>
                      <td className="border-r border-line px-2 py-2 text-right text-ink">
                        {row.allGarmentOneWayCm !== null ? row.allGarmentOneWayCm.toFixed(2) : ''}
                      </td>
                      <td className="border-r border-line px-2 py-2 text-right text-ink">
                        {row.csvCm !== null ? row.csvCm.toFixed(2) : ''}
                      </td>
                      <td className="px-2.5 py-2 text-right text-ink">
                        {row.checksFabricCm !== null ? row.checksFabricCm.toFixed(2) : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {result.mode !== 'excel_compat' &&
              typeof result.main_saving_cm === 'number' &&
              result.main_saving_cm > 0.005 && (
                <p className="border-t border-line bg-cream/60 px-3 py-1.5 text-[12px] text-muted tabular-nums">
                  Contrast assignment saves {formatMetres((result.main_saving_cm ?? 0) / 100)} m of main fabric.
                </p>
              )}

            {result.warnings.length > 0 && (
              <ul className="border-t border-line px-3 py-2 space-y-1">
                {result.warnings.map((w) => (
                  <li key={w.field} className="text-[12px] font-medium text-gold-text">
                    {w.message}
                  </li>
                ))}
              </ul>
            )}

            {/* Collapsible calculation steps */}
            <div className="border-t border-line">
              <button
                type="button"
                aria-expanded={breakdownOpen}
                onClick={() => setBreakdownOpen((v) => !v)}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-[12px] font-semibold text-muted hover:bg-cream/50 hover:text-ink cursor-pointer"
              >
                <span>Calculation breakdown</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 transition-transform duration-150',
                    breakdownOpen && 'rotate-180'
                  )}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </button>

              {breakdownOpen && (
                <div className="border-t border-line bg-cream/30 px-3 py-3 space-y-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12px] tabular-nums">
                      <thead>
                        <tr className="border-b border-line text-muted">
                          <th className="py-1 pr-2 font-medium">Part</th>
                          <th className="py-1 pr-2 text-right font-medium">Area (cm²)</th>
                          <th className="py-1 text-right font-medium">Fabric</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {partBreakdownRows.map((row) => (
                          <tr key={row.key}>
                            <td className="py-1 pr-2 text-ink">{row.label}</td>
                            <td className="py-1 pr-2 text-right text-ink">
                              {formatAreaCm2(row.area)}
                            </td>
                            <td className="py-1 text-right text-muted">{row.fabricLabel}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {usedFabrics.map(({ key, data }) => (
                    <div key={key} className="border-t border-line pt-2">
                      <p className="mb-1 text-[12px] font-semibold text-ink">
                        {fabricHeading(key, data.label, data.name)}
                      </p>
                      <table className="w-full text-left text-[12px] tabular-nums">
                        <tbody className="divide-y divide-line">
                          <tr>
                            <td className="py-1 text-muted">Ready</td>
                            <td className="py-1 text-right text-ink">
                              {formatCm(data.steps.ready_cm ?? 0)} cm
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1 text-muted">With buffer</td>
                            <td className="py-1 text-right text-ink">
                              {formatCm(data.steps.buffered_cm ?? 0)} cm
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1 text-muted">With shrinkage</td>
                            <td className="py-1 text-right text-ink">
                              {formatCm(data.steps.shrunk_cm ?? 0)} cm
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1 font-semibold text-ink">Final</td>
                            <td className="py-1 text-right font-semibold text-ink">
                              {formatCm(data.final_cm)} cm
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Order & Costing Excel grid */}
      <table className="w-full border-collapse text-left text-[13px] tabular-nums">
        <thead>
          <tr className="border-b border-line bg-cream text-[11px] font-bold uppercase tracking-[0.04em] text-muted">
            <th className="border-r border-line px-3 py-1.5">Order &amp; Costing</th>
            <th className="w-32 px-3 py-1.5 text-right">Input</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          <tr>
            <td className="border-r border-line px-3 py-1.5 font-medium text-ink">
              <label htmlFor={`order-qty-${line.id}`}>Order quantity (pcs)</label>
            </td>
            <td className="p-0">
              <input
                id={`order-qty-${line.id}`}
                type="text"
                inputMode="numeric"
                value={line.quantityRaw}
                onChange={(e) => onChangeQuantity(e.target.value)}
                className="h-8 w-full bg-paper px-3 text-right text-[13px] font-semibold text-ink tabular-nums focus:bg-cream/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ink"
              />
            </td>
          </tr>

          {definition.fabrics.map((fbDef) => {
            const usedFb =
              result?.status === 'ok' ? result.fabrics[fbDef.key] : undefined;
            const customName =
              usedFb && usedFb.used ? usedFb.name : line.fabricNames[fbDef.key];
            const fabLabel = fabricHeading(fbDef.key, fbDef.label, customName);
            return (
              <tr key={fbDef.key}>
                <td className="border-r border-line px-3 py-1.5 font-medium text-ink">
                  <label htmlFor={`order-rate-${line.id}-${fbDef.key}`}>
                    {fabLabel} rate (₹/m)
                  </label>
                </td>
                <td className="p-0">
                  <input
                    id={`order-rate-${line.id}-${fbDef.key}`}
                    type="text"
                    inputMode="decimal"
                    value={line.ratesRaw[fbDef.key] ?? ''}
                    placeholder="0"
                    onChange={(e) => onChangeRate(fbDef.key, e.target.value)}
                    className="h-8 w-full bg-paper px-3 text-right text-[13px] font-semibold text-ink tabular-nums placeholder:text-muted/50 focus:bg-cream/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ink"
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {result?.status === 'ok' && result.order && (
        <div className="border-t border-line bg-cream/60 px-3 py-2.5">
          <div className="flex items-baseline justify-between gap-2 text-[13px] tabular-nums">
            <span className="font-semibold text-ink">Estimated total</span>
            <span className="text-[16px] font-bold text-ink">
              {formatMoneyINR(result.order.line_total, false)}
            </span>
          </div>
        </div>
      )}

      {/* Single primary CTA */}
      <div className="border-t border-line p-3">
        <Button
          type="button"
          variant="primary"
          className="w-full"
          disabled={!allLinesValid}
          onClick={onReviewDownload}
        >
          Review &amp; download report
        </Button>
      </div>
    </div>
  );
}
