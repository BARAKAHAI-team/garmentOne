'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';
import { isComponentVisible } from '@/lib/calculator/visibility';
import type {
  CalculateResponse,
  EstimateLineDraft,
  PublicFabricDef,
  PublicGarmentDefinition,
} from '@/lib/calculator/types';

const SHORT_FABRIC_LABELS: Record<string, string> = {
  main: 'Main',
  contrast_1: '1-Contrast',
  contrast_2: '2-Contrast',
  bias: 'Bias',
};

const EXCEL_PART_ORDER: string[] = [
  'collar.top',
  'collar.inner',
  'collar_band.top',
  'collar_band.inner',
  'cuff.top',
  'cuff.inner',
  'front_placket.top',
  'front_placket.inner',
  'sleeve_placket.top',
  'sleeve_placket.inner',
  'pocket.whole',
  'pocket_flap.whole',
  'pocket_patch.whole',
  'side_gusset.whole',
  'back_yoke.top',
  'back_yoke.inner',
  'neck_piping.whole',
];

export function getShortFabricLabel(fb: Pick<PublicFabricDef, 'key' | 'label'>): string {
  return SHORT_FABRIC_LABELS[fb.key] ?? fb.label;
}

interface ContrastSectionProps {
  definition: PublicGarmentDefinition;
  line: EstimateLineDraft;
  result: CalculateResponse | null;
  numericScope: Record<string, number>;
  errorMap: Map<string, string>;
  warningMap: Map<string, string>;
  showAllErrors: boolean;
  isCompactMobile: boolean;
  fieldRefs: React.MutableRefObject<Record<string, HTMLElement | null>>;
  onChangeField: (key: string, raw: string) => void;
  onBlurField: (key: string) => void;
  onAddFabric: (fabricKey: string) => void;
  onRemoveFabric: (fabricKey: string) => void;
  onChangeFabricName: (fabricKey: string, name: string) => void;
  onChangeAssignment: (pieceKey: string, fabricKey: string) => void;
  onChangeGroupAssignment: (pieceKeys: string[], fabricKey: string) => void;
}

export function ContrastSection({
  definition,
  line,
  result,
  numericScope,
  errorMap,
  showAllErrors,
  fieldRefs,
  onChangeField,
  onBlurField,
  onChangeAssignment,
}: ContrastSectionProps) {
  const extraFabricDefs = React.useMemo(
    () => definition.fabrics.filter((f) => f.key !== 'main'),
    [definition.fabrics]
  );

  const areaByPieceKey = React.useMemo(() => {
    const map = new Map<string, number>();
    if (!result || result.status !== 'ok') return map;
    for (const c of result.components) {
      for (const p of c.pieces) {
        map.set(`${c.key}.${p.key}`, p.area_cm2);
      }
    }
    return map;
  }, [result]);

  // Show all assignable parts from CONSUMPTION FORMAT.xlsx (including optional parts)
  const assignableParts = React.useMemo(() => {
    const orderIdx = new Map<string, number>();
    EXCEL_PART_ORDER.forEach((pk, i) => orderIdx.set(pk, i));

    const rows: Array<{ pieceKey: string; pieceLabel: string; active: boolean }> = [];
    for (const c of definition.components) {
      if (!c.assignable) continue;
      const active = isComponentVisible(c, numericScope);
      for (const p of c.pieces) {
        rows.push({
          pieceKey: `${c.key}.${p.key}`,
          pieceLabel: p.label,
          active,
        });
      }
    }
    return rows.sort((a, b) => (orderIdx.get(a.pieceKey) ?? 999) - (orderIdx.get(b.pieceKey) ?? 999));
  }, [definition.components, numericScope]);

  const getFieldError = (fieldKey: string): string | undefined => {
    if (!showAllErrors && !line.touched[fieldKey]) return undefined;
    return errorMap.get(fieldKey);
  };

  const setFieldRef = React.useCallback(
    (key: string) => (el: HTMLInputElement | null) => {
      const refs = fieldRefs;
      refs.current[key] = el;
    },
    [fieldRefs]
  );

  return (
    <div id="calc-contrast-section">
      {/* Contrast & Bias fabric widths + margins Excel table */}
      <div className="overflow-x-auto border-b border-ink/25">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-line bg-cream text-[11px] font-bold uppercase tracking-[0.04em] text-ink">
              <th className="border-r border-line px-3 py-1.5">Contrast &amp; Bias Fabrics</th>
              <th className="w-28 border-r border-line px-2 py-1.5 text-center">Width (inch)</th>
              <th className="w-32 border-r border-line px-2 py-1.5 text-center">Print Margin (cm)</th>
              <th className="w-36 px-2 py-1.5 text-center">Embroidery Margin (cm)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {extraFabricDefs.map((fb) => {
              const widthErr = getFieldError(fb.width_field);
              return (
                <tr key={fb.key} className="bg-paper">
                  <td className="border-r border-line px-3 py-1.5 font-semibold text-ink">
                    {getShortFabricLabel(fb)}
                    {widthErr && (
                      <p role="alert" className="text-[11px] font-medium text-error">
                        {widthErr}
                      </p>
                    )}
                  </td>
                  <td className="border-r border-line p-0">
                    <input
                      ref={setFieldRef(fb.width_field)}
                      id={`calc-field-${fb.width_field}`}
                      type="text"
                      inputMode="decimal"
                      value={line.rawInputs[fb.width_field] ?? ''}
                      aria-label={`${getShortFabricLabel(fb)} width`}
                      onChange={(e) => onChangeField(fb.width_field, e.target.value)}
                      onBlur={() => onBlurField(fb.width_field)}
                      placeholder="56"
                      className={cn(
                        'h-8 w-full bg-paper px-2 text-center text-[13px] font-medium text-ink tabular-nums focus:bg-cream/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ink',
                        widthErr && 'bg-error/10 text-error'
                      )}
                    />
                  </td>
                  <td className="border-r border-line p-0">
                    <input
                      ref={setFieldRef(fb.print_margin_field)}
                      id={`calc-field-${fb.print_margin_field}`}
                      type="text"
                      inputMode="decimal"
                      value={line.rawInputs[fb.print_margin_field] ?? ''}
                      aria-label={`${getShortFabricLabel(fb)} print margin`}
                      onChange={(e) => onChangeField(fb.print_margin_field, e.target.value)}
                      onBlur={() => onBlurField(fb.print_margin_field)}
                      placeholder="0"
                      className="h-8 w-full bg-paper px-2 text-center text-[13px] font-medium text-ink tabular-nums focus:bg-cream/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ink"
                    />
                  </td>
                  <td className="p-0">
                    <input
                      ref={setFieldRef(fb.embroidery_margin_field)}
                      id={`calc-field-${fb.embroidery_margin_field}`}
                      type="text"
                      inputMode="decimal"
                      value={line.rawInputs[fb.embroidery_margin_field] ?? ''}
                      aria-label={`${getShortFabricLabel(fb)} embroidery margin`}
                      onChange={(e) => onChangeField(fb.embroidery_margin_field, e.target.value)}
                      onBlur={() => onBlurField(fb.embroidery_margin_field)}
                      placeholder="0"
                      className="h-8 w-full bg-paper px-2 text-center text-[13px] font-medium text-ink tabular-nums focus:bg-cream/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ink"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bias destination flags (C104:C106) */}
      <div className="border-b border-ink/25 bg-cream/40 px-3 py-2.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-ink">
          Bias destination (routes internal bias consumption into selected fabric)
        </p>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(
            [
              { key: 'bias_to_main', label: 'Add Bias to Main (C104)' },
              { key: 'bias_to_c1', label: 'Add Bias to Contrast 1 (C105)' },
              { key: 'bias_to_c2', label: 'Add Bias to Contrast 2 (C106)' },
            ] as const
          ).map((flag) => {
            const active = Number(line.rawInputs[flag.key] ?? 0) > 0;
            return (
              <button
                key={flag.key}
                type="button"
                role="switch"
                aria-checked={active}
                onClick={() => {
                  onChangeField(flag.key, active ? '0' : '1');
                  onBlurField(flag.key);
                }}
                className={cn(
                  'flex min-h-[36px] items-center justify-between rounded-[6px] border px-3 text-[12px] font-semibold transition-colors cursor-pointer',
                  active
                    ? 'border-ink bg-ink text-paper'
                    : 'border-line bg-paper text-ink hover:border-ink'
                )}
              >
                <span>{flag.label}</span>
                <span className="ml-2 tabular-nums">{active ? '1' : '0'}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Excel 0/1 Part Assignment Grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-line bg-cream text-[11px] font-bold uppercase tracking-[0.04em] text-muted">
              <th className="w-10 border-r border-line px-2 py-1.5 text-center">#</th>
              <th className="border-r border-line px-3 py-1.5">Part</th>
              {definition.fabrics.map((fb) => (
                <th key={fb.key} className="w-24 border-r border-line px-2 py-1.5 text-center">
                  {getShortFabricLabel(fb)}
                </th>
              ))}
              <th className="w-20 px-2 py-1.5 text-right">Area cm²</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {assignableParts.map((row, idx) => {
              const assigned = line.assignments[row.pieceKey] ?? 'main';
              const area = areaByPieceKey.get(row.pieceKey);
              return (
                <tr key={row.pieceKey} className="hover:bg-cream/40">
                  <td className="border-r border-line bg-cream/60 px-2 py-1 text-center text-[11px] text-muted tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border-r border-line px-3 py-1 font-medium text-ink">
                    {row.pieceLabel}
                  </td>
                  {definition.fabrics.map((fb) => {
                    const selected = assigned === fb.key;
                    return (
                      <td key={fb.key} className="border-r border-line p-0">
                        <button
                          type="button"
                          onClick={() => onChangeAssignment(row.pieceKey, fb.key)}
                          aria-pressed={selected}
                          aria-label={`${row.pieceLabel} — ${getShortFabricLabel(fb)}`}
                          className={cn(
                            'flex h-8 w-full items-center justify-center text-[12px] tabular-nums transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ink',
                            selected
                              ? 'bg-cream font-bold text-ink ring-1 ring-inset ring-ink/30'
                              : 'bg-paper text-muted/45 hover:bg-cream/50 hover:text-ink'
                          )}
                        >
                          {selected ? '1' : '0'}
                        </button>
                      </td>
                    );
                  })}
                  <td className="bg-cream/30 px-2 py-1 text-right text-[12px] text-muted tabular-nums">
                    {area !== undefined ? area.toFixed(1) : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
