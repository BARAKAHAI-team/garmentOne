'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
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
  contrast_1: 'Contrast 1',
  contrast_2: 'Contrast 2',
  bias: 'Bias',
};

function formatFabricHeading(
  fKey: string,
  fallbackLabel: string,
  customName?: string
): string {
  const short = SHORT_FABRIC_LABELS[fKey] ?? fallbackLabel;
  const trimmed = customName?.trim();
  if (trimmed) {
    return `${short}, ${trimmed}`;
  }
  return fallbackLabel;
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
  invalidLinesCount,
  onRetry,
  onJumpToField,
  onChangeQuantity,
  onChangeRate,
  onAddGarment,
  onReviewDownload,
}: ResultPanelProps) {
  const [breakdownOpen, setBreakdownOpen] = React.useState(false);

  const usedFabrics = React.useMemo(() => {
    if (!result || result.status !== 'ok') return [];
    return Object.entries(result.fabrics)
      .filter(([, v]) => v.used)
      .map(([k, v]) => ({ key: k, data: v as FabricUsedResult }));
  }, [result]);

  const unusedAddedFabrics = React.useMemo(() => {
    if (!result || result.status !== 'ok') return [];
    const usedSet = new Set(usedFabrics.map((u) => u.key));
    return line.addedFabrics
      .filter((fk) => !usedSet.has(fk))
      .map((fk) => {
        const fbDef = definition.fabrics.find((f) => f.key === fk);
        return {
          key: fk,
          label: fbDef?.label ?? fk,
        };
      });
  }, [result, usedFabrics, line.addedFabrics, definition.fabrics]);

  const missingErrors = result?.status === 'invalid' ? result.errors : [];
  const topMissing = missingErrors.slice(0, 5);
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
    <div className="rounded-[10px] border-[1.5px] border-ink/35 bg-paper p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-medium text-muted">
          Consumption per {definition.name.toLowerCase()}
        </h2>
        <span className="text-[13px] text-muted tabular-nums">
          {line.label}
        </span>
      </div>

      {/* Live announced region (updates cleanly after request settles, dimmed 60% in flight) */}
      <div
        aria-live="polite"
        className={cn(
          'mt-3 transition-opacity duration-150',
          isUpdating ? 'opacity-60' : 'opacity-100'
        )}
      >
        {errorMsg && (
          <div className="mb-4 rounded-[6px] border border-error/40 bg-error-tint px-3.5 py-2.5 text-[14px] text-error">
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

        {(!result || result.status === 'invalid') ? (
          <div className="py-2">
            <p className="font-heading-section text-ink tabular-nums">
              {missingErrors.length > 0
                ? `${missingErrors.length} ${missingErrors.length === 1 ? 'measurement' : 'measurements'} to go`
                : 'Enter measurements'}
            </p>
            {topMissing.length > 0 && (
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {topMissing.map((err) => (
                  <li key={err.field}>
                    <button
                      type="button"
                      onClick={() => onJumpToField(err.field)}
                      className="flex min-h-[44px] w-full items-center justify-between py-2 text-left text-[14px] text-ink transition-colors duration-150 hover:text-gold-text cursor-pointer"
                    >
                      <span>{fieldLookup.get(err.field) ?? err.field}</span>
                      <span className="text-[13px] text-muted">Go to field</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {moreMissingCount > 0 && (
              <p className="mt-2.5 text-[13px] text-muted tabular-nums">
                and {moreMissingCount} more
              </p>
            )}
          </div>
        ) : (
          <div>
            <div className="space-y-4">
              {usedFabrics.map(({ key, data }) => {
                const displayTitle = fabricHeading(key, data.label, data.name);
                const showMainSaving =
                  key === 'main' &&
                  result.mode !== 'excel_compat' &&
                  typeof result.main_saving_cm === 'number' &&
                  result.main_saving_cm > 0.005;

                return (
                  <div key={key}>
                    {(usedFabrics.length > 1 || unusedAddedFabrics.length > 0 || Boolean(line.fabricNames[key]?.trim())) && (
                      <p className="text-[13px] font-medium text-muted">{displayTitle}</p>
                    )}
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <p className="font-heading-section text-ink tabular-nums">
                        {formatMetres(data.final_m)} m
                      </p>
                      <span className="text-[15px] text-muted tabular-nums">
                        ({formatCm(data.final_cm)} cm, {formatAreaCm2(data.width_in)} in)
                      </span>
                    </div>
                    {showMainSaving && (
                      <p className="mt-1 text-[13px] text-gold-text tabular-nums">
                        Moving parts to other fabrics saves {formatMetres((result.main_saving_cm ?? 0) / 100)} m of main fabric.
                      </p>
                    )}
                  </div>
                );
              })}

              {unusedAddedFabrics.map(({ key, label }) => (
                <div key={key} className="flex items-baseline justify-between gap-2 text-[13px] text-muted">
                  <span>{fabricHeading(key, label)}</span>
                  <span>Not used yet</span>
                </div>
              ))}
            </div>

            {result.warnings.length > 0 && (
              <ul className="mt-4 space-y-2">
                {result.warnings.map((w) => (
                  <li
                    key={w.field}
                    className="rounded-[6px] bg-gold-tint px-3 py-2 text-[13px] font-medium text-gold-text"
                  >
                    {w.message}
                  </li>
                ))}
              </ul>
            )}

            {/* How this was calculated disclosure */}
            <div className="mt-5 border-t border-line pt-4">
              <button
                type="button"
                aria-expanded={breakdownOpen}
                onClick={() => setBreakdownOpen((v) => !v)}
                className="flex min-h-[44px] w-full items-center justify-between text-left text-[14px] font-medium text-ink transition-colors duration-150 hover:text-gold-text cursor-pointer"
              >
                <span>How this was calculated</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-muted transition-transform duration-150',
                    breakdownOpen && 'rotate-180'
                  )}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </button>

              {breakdownOpen && (
                <div className="mt-3 space-y-5">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[13px] tabular-nums">
                      <thead>
                        <tr className="border-b border-line text-muted">
                          <th className="py-2 pr-3 font-medium">Part</th>
                          <th className="py-2 pr-3 text-right font-medium">Area (cm²)</th>
                          <th className="py-2 text-right font-medium">Fabric</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {partBreakdownRows.map((row) => (
                          <tr key={row.key}>
                            <td className="py-2 pr-3 text-ink">{row.label}</td>
                            <td className="py-2 pr-3 text-right text-ink">
                              {formatAreaCm2(row.area)}
                            </td>
                            <td className="py-2 text-right text-muted">
                              {row.fabricLabel}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {usedFabrics.map(({ key, data }) => (
                    <div key={key} className="overflow-x-auto border-t border-line pt-3">
                      <p className="mb-2 text-[13px] font-semibold text-ink">
                        {fabricHeading(key, data.label, data.name)}
                      </p>
                      <table className="w-full text-left text-[13px] tabular-nums">
                        <tbody className="divide-y divide-line">
                          <tr>
                            <td className="py-1.5 text-muted">Ready consumption</td>
                            <td className="py-1.5 text-right text-ink">
                              {formatCm(data.steps.ready_cm ?? 0)} cm
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1.5 text-muted">With allowance buffer</td>
                            <td className="py-1.5 text-right text-ink">
                              {formatCm(data.steps.buffered_cm ?? 0)} cm
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1.5 text-muted">With shrinkage</td>
                            <td className="py-1.5 text-right text-ink">
                              {formatCm(data.steps.shrunk_cm ?? 0)} cm
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1.5 font-semibold text-ink">Final consumption</td>
                            <td className="py-1.5 text-right font-semibold text-ink">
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

      {/* Order section (Quantity + Rate per used fabric) */}
      <div className="mt-5 border-t border-ink/20 pt-5">
        <div className="flex items-center justify-between gap-4">
          <label htmlFor={`order-qty-${line.id}`} className="text-[14px] font-medium text-ink">
            Order quantity
          </label>
          <div className="flex h-11 items-center overflow-hidden rounded-[6px] border-[1.5px] border-ink/45 bg-cream-warm focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold">
            <input
              id={`order-qty-${line.id}`}
              type="text"
              inputMode="numeric"
              value={line.quantityRaw}
              onChange={(e) => onChangeQuantity(e.target.value)}
              className="h-full w-24 bg-transparent px-3 text-right text-[15px] font-semibold text-ink tabular-nums focus:outline-none"
            />
            <span className="flex h-full items-center border-l border-ink/30 bg-placeholder px-3 text-[13px] font-semibold text-ink">
              pcs
            </span>
          </div>
        </div>

        {(usedFabrics.length > 0 ? usedFabrics : [{ key: 'main', data: null }]).map(({ key, data }) => {
          const orderFab = result?.order?.fabrics[key];
          const fabLabel = data
            ? fabricHeading(key, data.label, data.name)
            : 'Main fabric';
          return (
            <div key={key} className="mt-3 flex items-center justify-between gap-4">
              <label htmlFor={`order-rate-${line.id}-${key}`} className="text-[14px] font-medium text-ink">
                {data && (usedFabrics.length > 1 || Boolean(line.fabricNames[key]?.trim()))
                  ? `${fabLabel} rate`
                  : 'Fabric rate'}
              </label>
              <div className="flex h-11 items-center overflow-hidden rounded-[6px] border-[1.5px] border-ink/45 bg-cream-warm focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold">
                <span className="flex h-full items-center border-r border-ink/30 bg-placeholder px-3 text-[13px] font-semibold text-ink">
                  ₹
                </span>
                <input
                  id={`order-rate-${line.id}-${key}`}
                  type="text"
                  inputMode="decimal"
                  value={line.ratesRaw[key] ?? ''}
                  placeholder="0"
                  onChange={(e) => onChangeRate(key, e.target.value)}
                  className="h-full w-20 bg-transparent px-2.5 text-right text-[15px] font-semibold text-ink tabular-nums placeholder:text-muted/85 focus:outline-none"
                />
                <span className="flex h-full items-center border-l border-ink/30 bg-placeholder px-2.5 text-[13px] font-semibold text-ink">
                  /m
                </span>
              </div>
              {orderFab && (
                <span className="sr-only">
                  {orderFab.total_m_str} metres, cost {orderFab.cost_str}
                </span>
              )}
            </div>
          );
        })}

        {result?.status === 'ok' && result.order && (
          <dl className="mt-5 divide-y divide-line border-y border-line text-[14px] tabular-nums">
            {Object.entries(result.order.fabrics).map(([fKey, fOrder]) => (
              <div key={fKey} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-muted">
                  {Object.keys(result.order?.fabrics ?? {}).length > 1
                    ? `${fabricHeading(fKey, fOrder.label, fOrder.name)} (${formatMetres(fOrder.total_m)} m)`
                    : 'Total metres'}
                </dt>
                <dd className="font-semibold text-ink">
                  {Object.keys(result.order?.fabrics ?? {}).length > 1
                    ? formatMoneyINR(fOrder.cost, true)
                    : `${formatMetres(fOrder.total_m)} m`}
                </dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="font-medium text-ink">Estimated line cost</dt>
              <dd className="text-[18px] font-semibold text-ink">
                {formatMoneyINR(result.order.line_total, false)}
              </dd>
            </div>
          </dl>
        )}
      </div>

      {/* Primary / Secondary actions */}
      <div className="mt-6 space-y-2.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button type="button" variant="secondary" onClick={onAddGarment}>
            Add garment
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!allLinesValid}
            onClick={onReviewDownload}
          >
            Review and download
          </Button>
        </div>

        {!allLinesValid && (
          <p className="text-[13px] text-muted tabular-nums">
            Complete all measurements {invalidLinesCount > 1 ? `on ${invalidLinesCount} garment lines` : ''} to review and download.
          </p>
        )}
      </div>
    </div>
  );
}
