'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';
import {
  buildNumericScope,
  parseDecimalInput,
} from '@/lib/calculator/format';
import type {
  CalculateResponse,
  CalculationMessage,
  EstimateLineDraft,
  PublicFieldDef,
  PublicGarmentDefinition,
} from '@/lib/calculator/types';
import { ContrastSection } from './ContrastSection';

const EXCEL_ENTRY_ORDER: string[] = [
  'hps_length',
  'half_chest',
  'sleeve_length',
  'half_bicep',
  'cuff_height',
  'back_yoke',
  'pocket_qty',
  'pocket_length',
  'pocket_width',
  'flap_qty',
  'flap_height',
  'collar_length',
  'collar_width',
  'collar_band_width',
  'front_placket',
  'sleeve_placket_length',
  'sleeve_placket_width',
  'sleeve_inner_placket_width',
  'pleat_depth',
  'gusset_length',
  'gusset_width',
  'pocket_patch_height',
  'neck_piping',
  'main_print_margin',
  'main_embroidery_margin',
];

const BIAS_DEST_KEYS = new Set(['bias_to_main', 'bias_to_c1', 'bias_to_c2']);
const REMOVED_TOGGLE_KEYS = new Set([
  'has_back_pleat',
  'has_side_gusset',
  'has_pocket_patch',
  'has_neck_piping',
]);

const AUTO_ENABLE_PARENT: Record<string, string> = {
  pocket_length: 'pocket_qty',
  flap_height: 'flap_qty',
};

interface GarmentFormProps {
  definition: PublicGarmentDefinition;
  line: EstimateLineDraft;
  result: CalculateResponse | null;
  contrastFeatureEnabled: boolean;
  errors: CalculationMessage[];
  warnings: CalculationMessage[];
  showAllErrors: boolean;
  openSections: string[];
  isMobile: boolean;
  isMatrixMobile: boolean;
  onOpenSectionsChange: (next: string[]) => void;
  fieldRefs: React.MutableRefObject<Record<string, HTMLElement | null>>;
  onChangeField: (key: string, raw: string) => void;
  onBlurField: (key: string) => void;
  onApplySample: () => void;
  onOpenContrastSection: () => void;
  onAddFabric: (fabricKey: string) => void;
  onRemoveFabric: (fabricKey: string) => void;
  onChangeFabricName: (fabricKey: string, name: string) => void;
  onChangeAssignment: (pieceKey: string, fabricKey: string) => void;
  onChangeGroupAssignment: (pieceKeys: string[], fabricKey: string) => void;
}

function unitLabel(field: PublicFieldDef): string {
  if (field.type === 'toggle') return '0 / 1';
  if (field.type === 'integer') return 'QTY';
  if (!field.unit) return '';
  if (field.unit === 'inch' || field.unit === 'in') return 'INCH';
  return field.unit.toUpperCase();
}

export function GarmentForm({
  definition,
  line,
  result,
  contrastFeatureEnabled,
  errors,
  warnings,
  showAllErrors,
  isMatrixMobile,
  fieldRefs,
  onChangeField,
  onBlurField,
  onApplySample,
  onAddFabric,
  onRemoveFabric,
  onChangeFabricName,
  onChangeAssignment,
  onChangeGroupAssignment,
}: GarmentFormProps) {
  const [confirmSample, setConfirmSample] = React.useState(false);

  const numericScope = React.useMemo(
    () => buildNumericScope(definition.fields, line.rawInputs),
    [definition.fields, line.rawInputs]
  );

  const errorMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const e of errors) {
      if (!map.has(e.field)) map.set(e.field, e.message);
    }
    return map;
  }, [errors]);

  const warningMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const w of warnings) {
      if (!map.has(w.field)) map.set(w.field, w.message);
    }
    return map;
  }, [warnings]);

  const mainFabricDef = React.useMemo(
    () => definition.fabrics.find((f) => f.key === 'main'),
    [definition.fabrics]
  );

  const mainHeaderKeys = React.useMemo(() => {
    const set = new Set<string>();
    if (mainFabricDef) {
      set.add(mainFabricDef.width_field);
    }
    for (const f of definition.fields) {
      if (f.section === 'fabric' && (f.key.includes('shrinkage') || f.unit === '%')) {
        set.add(f.key);
      }
    }
    return set;
  }, [definition.fields, mainFabricDef]);

  const mainHeaderFields = React.useMemo(
    () => definition.fields.filter((f) => mainHeaderKeys.has(f.key)),
    [definition.fields, mainHeaderKeys]
  );

  const mainWidthFields = React.useMemo(
    () => mainHeaderFields.filter((f) => !f.key.includes('shrinkage') && f.unit !== '%'),
    [mainHeaderFields]
  );

  const shrinkageFields = React.useMemo(
    () => mainHeaderFields.filter((f) => f.key.includes('shrinkage') || f.unit === '%'),
    [mainHeaderFields]
  );

  const orderedMainHeaderFields = React.useMemo(
    () => [...mainWidthFields, ...shrinkageFields],
    [mainWidthFields, shrinkageFields]
  );

  // Show every single ENTRY sheet field (matching CONSUMPTION FORMAT.xlsx) without hiding optional rows
  const sheetRows = React.useMemo(() => {
    const orderIndex = new Map<string, number>();
    EXCEL_ENTRY_ORDER.forEach((k, idx) => orderIndex.set(k, idx));

    const rows = definition.fields.filter(
      (f) =>
        !f.visible_when_fabric_used &&
        !mainHeaderKeys.has(f.key) &&
        !BIAS_DEST_KEYS.has(f.key) &&
        !REMOVED_TOGGLE_KEYS.has(f.key)
    );
    return rows.sort((a, b) => {
      const ia = orderIndex.get(a.key) ?? 999;
      const ib = orderIndex.get(b.key) ?? 999;
      return ia - ib;
    });
  }, [definition.fields, mainHeaderKeys]);

  const handleEntryFieldChange = (fieldKey: string, raw: string) => {
    onChangeField(fieldKey, raw);
    const parentKey = AUTO_ENABLE_PARENT[fieldKey];
    if (!parentKey) return;

    const numeric = parseDecimalInput(raw);
    if (numeric !== null && numeric > 0) {
      const currentParent = parseDecimalInput(line.rawInputs[parentKey]) ?? 0;
      if (currentParent <= 0) {
        onChangeField(parentKey, '1');
      }
      return;
    }

    // Left blank or 0 -> disable pocket/flap qty multiplier
    onChangeField(parentKey, '0');
  };

  const navigableKeys = React.useMemo(
    () => [...orderedMainHeaderFields.map((f) => f.key), ...sheetRows.map((f) => f.key)],
    [orderedMainHeaderFields, sheetRows]
  );

  const moveFocus = (currentKey: string, delta: number) => {
    const idx = navigableKeys.indexOf(currentKey);
    if (idx === -1) return;
    const next = navigableKeys[idx + delta];
    if (next) {
      fieldRefs.current[next]?.focus();
    }
  };

  const hasUserEntries = React.useMemo(() => {
    return definition.fields.some((f) => {
      if (f.default !== undefined) return false;
      return parseDecimalInput(line.rawInputs[f.key]) !== null;
    });
  }, [definition.fields, line.rawInputs]);

  const handleSampleClick = () => {
    if (hasUserEntries && !confirmSample) {
      setConfirmSample(true);
      return;
    }
    setConfirmSample(false);
    onApplySample();
  };

  const getFieldError = (key: string) =>
    showAllErrors || line.touched[key] ? errorMap.get(key) : undefined;

  return (
    <div className="overflow-hidden rounded-[8px] border border-ink/35 bg-paper">
      {/* Spreadsheet title bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/25 bg-cream px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-block rounded-[4px] border border-ink/25 bg-paper px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.05em] text-ink">
            ENTRY
          </span>
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-ink">
            {definition.name} — Fabric Consumption Sheet
          </h2>
        </div>

        {definition.presets.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {confirmSample ? (
              <div className="flex items-center gap-2 rounded-[4px] border border-line bg-paper px-2.5 py-1 text-[12px]">
                <span className="text-ink">Replace entered values?</span>
                <button
                  type="button"
                  onClick={handleSampleClick}
                  className="font-semibold text-gold-text underline underline-offset-4 hover:text-ink cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSample(false)}
                  className="text-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSampleClick}
                className="rounded-[4px] border border-ink/25 bg-paper px-3 py-1 text-[12px] font-semibold text-ink transition-colors hover:bg-cream cursor-pointer"
              >
                Use sample values
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main fabric top Excel header strip (Width + merged Shrinkage) */}
      <div className="overflow-x-auto border-b border-ink/25">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-line bg-cream text-[11px] font-bold uppercase tracking-[0.04em] text-ink">
              <th
                rowSpan={shrinkageFields.length > 0 ? 2 : 1}
                className="w-10 border-r border-line px-2 py-1.5 text-center align-middle"
              >
                #
              </th>
              <th
                rowSpan={shrinkageFields.length > 0 ? 2 : 1}
                className="border-r border-line px-3 py-1.5 align-middle"
              >
                MAIN FABRIC
              </th>
              {mainWidthFields.map((f) => (
                <th
                  key={f.key}
                  rowSpan={shrinkageFields.length > 0 ? 2 : 1}
                  className="border-r border-line px-3 py-1.5 text-center align-middle last:border-r-0"
                >
                  {f.label} {f.unit ? `(${unitLabel(f)})` : ''}
                </th>
              ))}
              {shrinkageFields.length > 0 && (
                <th
                  colSpan={shrinkageFields.length}
                  className="px-3 py-1 text-center"
                >
                  SHRINKAGE
                </th>
              )}
            </tr>
            {shrinkageFields.length > 0 && (
              <tr className="border-b border-line bg-cream text-[10px] font-bold uppercase tracking-[0.04em] text-muted">
                {shrinkageFields.map((f) => {
                  const lowerLabel = f.label.toLowerCase();
                  const lowerKey = f.key.toLowerCase();
                  const shortName =
                    lowerLabel.includes('length') || lowerKey.includes('length')
                      ? 'LENGTH %'
                      : lowerLabel.includes('width') || lowerKey.includes('width')
                        ? 'WIDTH %'
                        : `${f.label} %`;
                  return (
                    <th
                      key={f.key}
                      className="border-r border-line px-3 py-1 text-center last:border-r-0"
                    >
                      {shortName}
                    </th>
                  );
                })}
              </tr>
            )}
          </thead>
          <tbody>
            <tr className="bg-paper">
              <td className="border-r border-line bg-cream/60 px-2 py-1.5 text-center text-[11px] text-muted tabular-nums">
                0
              </td>
              <td className="border-r border-line px-3 py-1.5 text-[12px] font-semibold uppercase text-muted">
                Fabric settings
              </td>
              {orderedMainHeaderFields.map((f) => {
                const err = getFieldError(f.key);
                return (
                  <td key={f.key} className="border-r border-line p-0 last:border-r-0">
                    <input
                      ref={(el) => {
                        fieldRefs.current[f.key] = el;
                      }}
                      id={`calc-field-${f.key}`}
                      type="text"
                      inputMode="decimal"
                      value={line.rawInputs[f.key] ?? ''}
                      aria-label={f.label}
                      aria-invalid={Boolean(err)}
                      onChange={(e) => onChangeField(f.key, e.target.value)}
                      onBlur={() => onBlurField(f.key)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'ArrowDown') {
                          e.preventDefault();
                          moveFocus(f.key, 1);
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          moveFocus(f.key, -1);
                        }
                      }}
                      placeholder="0"
                      className={cn(
                        'h-9 w-full bg-paper px-3 text-center text-[13px] font-semibold text-ink tabular-nums focus:bg-cream/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ink',
                        err && 'bg-error/10 text-error'
                      )}
                    />
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Main Excel entry grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-line bg-cream text-[11px] font-bold uppercase tracking-[0.04em] text-muted">
              <th className="w-10 border-r border-line px-2 py-1.5 text-center">#</th>
              <th className="border-r border-line px-3 py-1.5">Measurement / Option</th>
              <th className="w-32 border-r border-line px-3 py-1.5 text-right sm:w-40">Value</th>
              <th className="w-16 px-2 py-1.5 text-center">Unit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sheetRows.map((field, idx) => {
              const err = getFieldError(field.key);
              const warn = warningMap.get(field.key);
              const isToggle = field.type === 'toggle';
              const checked = Boolean(parseDecimalInput(line.rawInputs[field.key]) ?? field.default ?? 0);

              return (
                <tr key={field.key} className="hover:bg-cream/40">
                  <td className="border-r border-line bg-cream/60 px-2 py-1 text-center text-[11px] text-muted tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border-r border-line px-3 py-1">
                    <label
                      htmlFor={`calc-field-${field.key}`}
                      className="block cursor-pointer text-[13px] font-medium text-ink"
                    >
                      {field.label}
                    </label>
                    {err && (
                      <p role="alert" className="text-[11px] font-medium text-error">
                        {err}
                      </p>
                    )}
                    {!err && warn && (
                      <p className="text-[11px] text-muted">{warn}</p>
                    )}
                  </td>
                  <td className="border-r border-line p-0">
                    {isToggle ? (
                      <button
                        ref={(el) => {
                          fieldRefs.current[field.key] = el;
                        }}
                        id={`calc-field-${field.key}`}
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        onClick={() => {
                          onChangeField(field.key, checked ? '0' : '1');
                          onBlurField(field.key);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            moveFocus(field.key, 1);
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            moveFocus(field.key, -1);
                          }
                        }}
                        className={cn(
                          'flex h-8 w-full items-center justify-end gap-2 px-3 text-[12px] font-semibold tabular-nums cursor-pointer focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ink',
                          checked ? 'bg-cream text-ink' : 'bg-paper text-muted'
                        )}
                      >
                        <span>{checked ? '1 (Yes)' : '0 (No)'}</span>
                      </button>
                    ) : (
                      <input
                        ref={(el) => {
                          fieldRefs.current[field.key] = el;
                        }}
                        id={`calc-field-${field.key}`}
                        type="text"
                        inputMode={field.type === 'integer' ? 'numeric' : 'decimal'}
                        value={line.rawInputs[field.key] ?? ''}
                        aria-invalid={Boolean(err)}
                        onChange={(e) => handleEntryFieldChange(field.key, e.target.value)}
                        onBlur={() => onBlurField(field.key)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === 'ArrowDown') {
                            e.preventDefault();
                            moveFocus(field.key, 1);
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            moveFocus(field.key, -1);
                          }
                        }}
                        placeholder="0"
                        className={cn(
                          'h-8 w-full bg-paper px-3 text-right text-[13px] font-medium text-ink tabular-nums placeholder:text-muted/50 focus:bg-cream/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ink',
                          err && 'bg-error/10 text-error'
                        )}
                      />
                    )}
                  </td>
                  <td className="bg-cream/40 px-2 py-1 text-center text-[11px] font-medium text-muted">
                    {unitLabel(field)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Contrast 1, Contrast 2 & Bias Excel block (added by default) */}
      {contrastFeatureEnabled && (
        <div className="border-t border-ink/30">
          <ContrastSection
            definition={definition}
            line={line}
            result={result}
            numericScope={numericScope}
            errorMap={errorMap}
            warningMap={warningMap}
            showAllErrors={showAllErrors}
            isCompactMobile={isMatrixMobile}
            fieldRefs={fieldRefs}
            onChangeField={onChangeField}
            onBlurField={onBlurField}
            onAddFabric={onAddFabric}
            onRemoveFabric={onRemoveFabric}
            onChangeFabricName={onChangeFabricName}
            onChangeAssignment={onChangeAssignment}
            onChangeGroupAssignment={onChangeGroupAssignment}
          />
        </div>
      )}
    </div>
  );
}
