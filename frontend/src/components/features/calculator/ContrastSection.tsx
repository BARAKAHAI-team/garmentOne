'use client';

import * as React from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatAreaCm2 } from '@/lib/calculator/format';
import { isComponentVisible } from '@/lib/calculator/visibility';
import type {
  CalculateResponse,
  CalculationMessage,
  EstimateLineDraft,
  PublicFabricDef,
  PublicFieldDef,
  PublicGarmentDefinition,
} from '@/lib/calculator/types';
import { FieldRenderer } from './FieldRenderer';

const SHORT_FABRIC_LABELS: Record<string, string> = {
  main: 'Main fabric',
  contrast_1: 'Contrast 1',
  contrast_2: 'Contrast 2',
  bias: 'Bias',
};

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
  warningMap,
  showAllErrors,
  isCompactMobile,
  fieldRefs,
  onChangeField,
  onBlurField,
  onAddFabric,
  onRemoveFabric,
  onChangeFabricName,
  onChangeAssignment,
  onChangeGroupAssignment,
}: ContrastSectionProps) {
  const [addMenuOpen, setAddMenuOpen] = React.useState(false);
  const [openMargins, setOpenMargins] = React.useState<Record<string, boolean>>({});
  const [confirmRemoveKey, setConfirmRemoveKey] = React.useState<string | null>(null);
  const menuRef = React.useRef<HTMLDivElement | null>(null);
  const rowRefs = React.useRef<Record<string, Array<HTMLButtonElement | null>>>({});

  React.useEffect(() => {
    if (!addMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      setAddMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAddMenuOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [addMenuOpen]);

  const fieldByKey = React.useMemo(() => {
    const map = new Map<string, PublicFieldDef>();
    for (const f of definition.fields) map.set(f.key, f);
    return map;
  }, [definition.fields]);

  const addedSet = React.useMemo(() => new Set(line.addedFabrics), [line.addedFabrics]);

  const extraFabricDefs = React.useMemo(
    () => definition.fabrics.filter((f) => f.key !== 'main'),
    [definition.fabrics]
  );

  const availableToAdd = React.useMemo(
    () => extraFabricDefs.filter((f) => !addedSet.has(f.key)),
    [extraFabricDefs, addedSet]
  );

  const activeFabrics = React.useMemo(
    () => definition.fabrics.filter((f) => f.key === 'main' || addedSet.has(f.key)),
    [definition.fabrics, addedSet]
  );

  const visibleGroups = React.useMemo(() => {
    const defGroups = definition.groups ?? {};
    const groupEntries =
      Object.keys(defGroups).length > 0
        ? Object.entries(defGroups)
        : [['all', 'Assignable parts']];
    const hasDefGroups = Object.keys(defGroups).length > 0;

    const out: Array<{
      groupKey: string;
      groupLabel: string;
      rows: Array<{ pieceKey: string; pieceLabel: string }>;
    }> = [];

    for (const [groupKey, groupLabel] of groupEntries) {
      const comps = definition.components.filter(
        (c) =>
          c.assignable &&
          (!hasDefGroups || c.group === groupKey) &&
          isComponentVisible(c, numericScope)
      );
      const rows: Array<{ pieceKey: string; pieceLabel: string }> = [];
      for (const c of comps) {
        for (const p of c.pieces) {
          rows.push({
            pieceKey: `${c.key}.${p.key}`,
            pieceLabel: p.label,
          });
        }
      }
      if (rows.length > 0) {
        out.push({ groupKey, groupLabel, rows });
      }
    }
    return out;
  }, [definition.groups, definition.components, numericScope]);

  const visiblePieceKeysSet = React.useMemo(() => {
    const s = new Set<string>();
    for (const g of visibleGroups) {
      for (const r of g.rows) s.add(r.pieceKey);
    }
    return s;
  }, [visibleGroups]);

  const assignedCountByFabric = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const pk of visiblePieceKeysSet) {
      const target = line.assignments[pk] ?? 'main';
      if (target !== 'main' && addedSet.has(target)) {
        counts.set(target, (counts.get(target) ?? 0) + 1);
      }
    }
    return counts;
  }, [visiblePieceKeysSet, line.assignments, addedSet]);

  const pieceAreaByKey = React.useMemo(() => {
    const map = new Map<string, number>();
    if (result?.status === 'ok') {
      for (const comp of result.components) {
        if (comp.visible === false) continue;
        for (const p of comp.pieces) {
          map.set(`${comp.key}.${p.key}`, p.area_cm2);
        }
      }
    }
    return map;
  }, [result]);

  const alwaysMainLabels = React.useMemo(() => {
    const labels = definition.components
      .filter((c) => !c.assignable && isComponentVisible(c, numericScope))
      .map((c, idx) => (idx === 0 ? c.label : c.label.toLowerCase()));
    return labels.join(', ');
  }, [definition.components, numericScope]);

  const fabricHeaderText = (fb: PublicFabricDef): string => {
    const typed = (line.fabricNames[fb.key] ?? '').trim();
    return typed || getShortFabricLabel(fb);
  };

  const handleRadioKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    pieceKey: string,
    colIdx: number
  ) => {
    const totalCols = activeFabrics.length;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (colIdx + 1) % totalCols;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (colIdx - 1 + totalCols) % totalCols;
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      onChangeAssignment(pieceKey, activeFabrics[colIdx].key);
      return;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const targetFabric = activeFabrics[nextIdx];
      onChangeAssignment(pieceKey, targetFabric.key);
      rowRefs.current[pieceKey]?.[nextIdx]?.focus();
    }
  };

  const getFieldMessage = (
    fieldKey: string,
    map: Map<string, string>,
    forceTouched = false
  ): string | undefined => {
    if (map === errorMap && !showAllErrors && !forceTouched && !line.touched[fieldKey]) {
      return undefined;
    }
    return map.get(fieldKey);
  };

  return (
    <div id="calc-contrast-section" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-muted">
          Cut some parts from a different fabric. Anything you don&apos;t move stays in the main fabric.
        </p>

        {availableToAdd.length > 0 && (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={addMenuOpen}
              onClick={() => setAddMenuOpen((v) => !v)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border-[1.5px] border-ink/45 bg-cream-warm px-3.5 text-[14px] font-medium text-ink transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Add fabric</span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-muted transition-transform duration-150',
                  addMenuOpen && 'rotate-180'
                )}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>

            {addMenuOpen && (
              <div
                role="menu"
                aria-label="Add contrast or bias fabric"
                className="absolute right-0 top-full z-20 mt-1.5 min-w-[200px] rounded-[6px] border border-line bg-paper py-1 shadow-[var(--shadow-floating)]"
              >
                {availableToAdd.map((fb) => (
                  <button
                    key={fb.key}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onAddFabric(fb.key);
                      setAddMenuOpen(false);
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2 text-left text-[14px] font-medium text-ink transition-colors duration-150 hover:bg-cream cursor-pointer"
                  >
                    <span>{fb.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Compact added fabrics table (Main fabric optional name + added extra fabrics) */}
      <div className="divide-y divide-line rounded-[6px] border border-line bg-cream/40">
        {activeFabrics.map((fb) => {
          const isMain = fb.key === 'main';
          const widthField = fieldByKey.get(fb.width_field);
          const printField = fieldByKey.get(fb.print_margin_field);
          const embField = fieldByKey.get(fb.embroidery_margin_field);
          const assignedCount = assignedCountByFabric.get(fb.key) ?? 0;
          const marginsExpanded = Boolean(openMargins[fb.key]);
          const confirmingThis = confirmRemoveKey === fb.key;
          const widthError =
            !isMain && widthField
              ? getFieldMessage(widthField.key, errorMap, assignedCount > 0)
              : undefined;
          const widthWarning = !isMain && widthField ? warningMap.get(widthField.key) : undefined;

          return (
            <div key={fb.key} className="p-3.5 sm:p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="min-w-[140px]">
                  <p className="text-[14px] font-semibold text-ink">{fb.label}</p>
                  {!isMain && assignedCount === 0 && (
                    <p className="mt-0.5 text-[12px] text-muted">No parts assigned yet</p>
                  )}
                </div>

                <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
                  {/* Optional fabric name */}
                  <div className={isMain ? 'sm:col-span-12' : 'sm:col-span-7'}>
                    <label
                      htmlFor={`fabric-name-${line.id}-${fb.key}`}
                      className="mb-1 block text-[12px] font-medium text-muted"
                    >
                      Name (optional)
                    </label>
                    <input
                      id={`fabric-name-${line.id}-${fb.key}`}
                      type="text"
                      maxLength={60}
                      value={line.fabricNames[fb.key] ?? ''}
                      placeholder={
                        isMain
                          ? 'for example, Cotton poplin'
                          : 'for example, Checks 44 inch'
                      }
                      onChange={(e) => onChangeFabricName(fb.key, e.target.value)}
                      className="h-11 w-full rounded-[6px] border-[1.5px] border-ink/45 bg-cream-warm px-3 text-[14px] text-ink placeholder:text-muted/80 focus:border-ink focus:outline-2 focus:outline-offset-2 focus:outline-gold"
                    />
                  </div>

                  {/* Extra fabric width (inch, required, prefilled 56) */}
                  {!isMain && widthField && (
                    <div className="sm:col-span-5">
                      <label
                        htmlFor={`calc-field-${widthField.key}`}
                        className="mb-1 block text-[12px] font-medium text-muted"
                      >
                        Width
                      </label>
                      <div
                        className={cn(
                          'flex h-11 items-center overflow-hidden rounded-[6px] border-[1.5px] bg-cream-warm transition-colors duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold',
                          widthError
                            ? 'border-error'
                            : 'border-ink/45 focus-within:border-ink'
                        )}
                      >
                        <input
                          ref={(el) => {
                            fieldRefs.current[widthField.key] = el;
                          }}
                          id={`calc-field-${widthField.key}`}
                          type="text"
                          inputMode="decimal"
                          value={line.rawInputs[widthField.key] ?? ''}
                          aria-invalid={Boolean(widthError)}
                          onChange={(e) => onChangeField(widthField.key, e.target.value)}
                          onBlur={() => onBlurField(widthField.key)}
                          className="h-full min-w-0 flex-1 bg-transparent px-3 text-right text-[14px] font-medium text-ink tabular-nums focus:outline-none"
                        />
                        <span className="flex h-full items-center border-l border-ink/25 bg-placeholder px-2.5 text-[12px] font-semibold text-ink">
                          {widthField.unit ?? 'inch'}
                        </span>
                      </div>
                      {widthError && (
                        <p className="mt-1 text-[12px] text-error">{widthError}</p>
                      )}
                      {!widthError && widthWarning && assignedCount > 0 && (
                        <p className="mt-1 text-[12px] text-gold-text">{widthWarning}</p>
                      )}
                    </div>
                  )}
                </div>

                {!isMain && (
                  <div className="flex items-center justify-end md:pt-5">
                    {!confirmingThis && (
                      <button
                        type="button"
                        onClick={() => {
                          if (assignedCount === 0) {
                            onRemoveFabric(fb.key);
                          } else {
                            setConfirmRemoveKey(fb.key);
                          }
                        }}
                        className="min-h-[44px] px-2 text-[13px] font-medium text-muted underline-offset-4 hover:text-error hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Inline remove confirmation when parts are assigned */}
              {!isMain && confirmingThis && (
                <div
                  role="alertdialog"
                  aria-label={`Remove ${fb.label}`}
                  className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-line bg-paper px-3.5 py-2.5 text-[13px]"
                >
                  <span className="text-ink">
                    Move its {assignedCount} {assignedCount === 1 ? 'part' : 'parts'} back to main?
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmRemoveKey(null);
                        onRemoveFabric(fb.key);
                      }}
                      className="min-h-[36px] rounded-[4px] bg-ink px-3 text-[13px] font-medium text-paper hover:bg-ink/90 cursor-pointer"
                    >
                      Move back
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveKey(null)}
                      className="min-h-[36px] px-2 text-[13px] font-medium text-muted hover:text-ink cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Extra fabric print / embroidery margin disclosure */}
              {!isMain && (printField || embField) && (
                <div className="mt-2 border-t border-line/70 pt-2">
                  <button
                    type="button"
                    aria-expanded={marginsExpanded}
                    onClick={() =>
                      setOpenMargins((prev) => ({ ...prev, [fb.key]: !prev[fb.key] }))
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 text-[13px] font-medium text-gold-text underline-offset-4 hover:text-ink hover:underline cursor-pointer"
                  >
                    <span>Print or embroidery margin</span>
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 transition-transform duration-150',
                        marginsExpanded && 'rotate-180'
                      )}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </button>

                  {marginsExpanded && (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {[printField, embField]
                        .filter((f): f is PublicFieldDef => Boolean(f))
                        .map((mf) => (
                          <FieldRenderer
                            key={mf.key}
                            field={mf}
                            rawValue={line.rawInputs[mf.key] ?? ''}
                            error={getFieldMessage(mf.key, errorMap)}
                            warning={warningMap.get(mf.key)}
                            inputRef={(el) => {
                              fieldRefs.current[mf.key] = el;
                            }}
                            onChange={onChangeField}
                            onBlur={onBlurField}
                          />
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Part assignment UI: accessible radio matrix on desktop (>=768px), native selects on mobile (<768px) */}
      {isCompactMobile ? (
        <div className="space-y-4">
          {visibleGroups.map((group) => (
            <div key={group.groupKey} className="rounded-[6px] border border-line bg-paper">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-cream/60 px-3.5 py-2.5">
                <span className="text-[13px] font-semibold text-ink">{group.groupLabel}</span>
                {activeFabrics.length > 1 && (
                  <label className="inline-flex items-center gap-2 text-[12px] text-muted">
                    <span className="sr-only">Set all {group.groupLabel} to</span>
                    <select
                      aria-label={`Set all ${group.groupLabel} to`}
                      defaultValue=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        onChangeGroupAssignment(
                          group.rows.map((r) => r.pieceKey),
                          e.target.value
                        );
                        e.target.value = '';
                      }}
                      className="h-9 rounded-[5px] border border-ink/35 bg-paper px-2 text-[12px] font-medium text-ink focus:border-ink focus:outline-2 focus:outline-gold"
                    >
                      <option value="">Set all to…</option>
                      {activeFabrics.map((fb) => (
                        <option key={fb.key} value={fb.key}>
                          {fabricHeaderText(fb)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div className="divide-y divide-line">
                {group.rows.map((row) => {
                  const selectedFabric = addedSet.has(line.assignments[row.pieceKey] ?? '')
                    ? line.assignments[row.pieceKey]
                    : 'main';
                  const areaVal = pieceAreaByKey.get(row.pieceKey);
                  return (
                    <div
                      key={row.pieceKey}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-[14px] text-ink">{row.pieceLabel}</p>
                        {areaVal !== undefined && (
                          <p className="text-[12px] text-muted tabular-nums">
                            {formatAreaCm2(areaVal)} cm²
                          </p>
                        )}
                      </div>
                      <select
                        aria-label={`Cut ${row.pieceLabel} from`}
                        value={selectedFabric}
                        onChange={(e) => onChangeAssignment(row.pieceKey, e.target.value)}
                        className="h-11 min-w-[140px] rounded-[6px] border-[1.5px] border-ink/45 bg-cream-warm px-2.5 text-[14px] text-ink focus:border-ink focus:outline-2 focus:outline-gold"
                      >
                        {activeFabrics.map((fb) => (
                          <option key={fb.key} value={fb.key}>
                            {fabricHeaderText(fb)}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[6px] border border-line">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-line bg-cream/70 text-[13px] text-muted">
                <th scope="col" className="px-3.5 py-2.5 font-medium">
                  Part
                </th>
                {activeFabrics.map((fb) => {
                  const headerLabel = fabricHeaderText(fb);
                  return (
                    <th
                      key={fb.key}
                      scope="col"
                      title={headerLabel}
                      className="max-w-[130px] truncate px-2 py-2.5 text-center font-medium"
                    >
                      {headerLabel}
                    </th>
                  );
                })}
                <th scope="col" className="px-3.5 py-2.5 text-right font-medium">
                  Area (cm²)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visibleGroups.map((group) => (
                <React.Fragment key={group.groupKey}>
                  <tr className="bg-cream/40">
                    <td
                      colSpan={activeFabrics.length + 2}
                      className="px-3.5 py-2"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[13px] font-semibold text-ink">
                          {group.groupLabel}
                        </span>
                        {activeFabrics.length > 1 && (
                          <select
                            aria-label={`Set all ${group.groupLabel} to`}
                            defaultValue=""
                            onChange={(e) => {
                              if (!e.target.value) return;
                              onChangeGroupAssignment(
                                group.rows.map((r) => r.pieceKey),
                                e.target.value
                              );
                              e.target.value = '';
                            }}
                            className="h-8 rounded-[5px] border border-ink/35 bg-paper px-2 text-[12px] font-medium text-ink focus:border-ink focus:outline-2 focus:outline-gold"
                          >
                            <option value="">Set all to…</option>
                            {activeFabrics.map((fb) => (
                              <option key={fb.key} value={fb.key}>
                                {fabricHeaderText(fb)}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </td>
                  </tr>
                  {group.rows.map((row) => {
                    const selectedFabric = addedSet.has(line.assignments[row.pieceKey] ?? '')
                      ? line.assignments[row.pieceKey]
                      : 'main';
                    const areaVal = pieceAreaByKey.get(row.pieceKey);
                    return (
                      <tr
                        key={row.pieceKey}
                        role="radiogroup"
                        aria-label={row.pieceLabel}
                        className="hover:bg-cream/30"
                      >
                        <th scope="row" className="px-3.5 py-1.5 font-normal text-ink">
                          {row.pieceLabel}
                        </th>
                        {activeFabrics.map((fb, colIdx) => {
                          const selected = selectedFabric === fb.key;
                          const colLabel = fabricHeaderText(fb);
                          return (
                            <td key={fb.key} className="p-0 text-center">
                              <button
                                ref={(el) => {
                                  if (!rowRefs.current[row.pieceKey]) {
                                    rowRefs.current[row.pieceKey] = [];
                                  }
                                  rowRefs.current[row.pieceKey][colIdx] = el;
                                }}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                aria-label={`${row.pieceLabel}: ${colLabel}`}
                                tabIndex={selected ? 0 : -1}
                                onClick={() => onChangeAssignment(row.pieceKey, fb.key)}
                                onKeyDown={(e) => handleRadioKeyDown(e, row.pieceKey, colIdx)}
                                className="inline-flex min-h-[44px] min-w-[44px] w-full items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold cursor-pointer"
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] transition-colors duration-150',
                                    selected
                                      ? 'border-ink bg-ink text-paper'
                                      : 'border-ink/45 bg-paper'
                                  )}
                                >
                                  {selected && (
                                    <span className="h-2 w-2 rounded-full bg-gold" />
                                  )}
                                </span>
                              </button>
                            </td>
                          );
                        })}
                        <td className="px-3.5 py-1.5 text-right text-[13px] text-muted tabular-nums">
                          {areaVal !== undefined ? formatAreaCm2(areaVal) : ''}
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {alwaysMainLabels && (
        <p className="text-[13px] text-muted">
          Always cut from main fabric: {alwaysMainLabels}.
        </p>
      )}
    </div>
  );
}

export type { CalculationMessage };
