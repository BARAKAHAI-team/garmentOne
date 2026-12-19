'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/Accordion';
import { cn } from '@/lib/cn';
import {
  buildNumericScope,
  parseDecimalInput,
} from '@/lib/calculator/format';
import {
  getEffectiveAssignments,
  getUsedFabrics,
  isFieldVisible,
} from '@/lib/calculator/visibility';
import type {
  CalculateResponse,
  CalculationMessage,
  EstimateLineDraft,
  PublicFieldDef,
  PublicGarmentDefinition,
} from '@/lib/calculator/types';
import { ContrastSection } from './ContrastSection';
import { FieldRenderer } from './FieldRenderer';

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

export function GarmentForm({
  definition,
  line,
  result,
  contrastFeatureEnabled,
  errors,
  warnings,
  showAllErrors,
  openSections,
  isMobile,
  isMatrixMobile,
  onOpenSectionsChange,
  fieldRefs,
  onChangeField,
  onBlurField,
  onApplySample,
  onOpenContrastSection,
  onAddFabric,
  onRemoveFabric,
  onChangeFabricName,
  onChangeAssignment,
  onChangeGroupAssignment,
}: GarmentFormProps) {
  const [marginsOpen, setMarginsOpen] = React.useState(false);
  const [confirmSample, setConfirmSample] = React.useState(false);

  const numericScope = React.useMemo(
    () => buildNumericScope(definition.fields, line.rawInputs),
    [definition.fields, line.rawInputs]
  );

  const usedFabrics = React.useMemo(
    () =>
      getUsedFabrics(
        definition,
        getEffectiveAssignments(definition, line.assignments, line.addedFabrics, numericScope),
        numericScope
      ),
    [definition, line.assignments, line.addedFabrics, numericScope]
  );

  const movedPartsCount = React.useMemo(
    () =>
      Object.keys(
        getEffectiveAssignments(definition, line.assignments, line.addedFabrics, numericScope)
      ).length,
    [definition, line.assignments, line.addedFabrics, numericScope]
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

  const marginKeys = React.useMemo(() => {
    const s = new Set<string>();
    for (const fb of definition.fabrics) {
      s.add(fb.print_margin_field);
      s.add(fb.embroidery_margin_field);
    }
    return s;
  }, [definition.fabrics]);

  const visibleFieldsOrdered = React.useMemo(() => {
    const list: PublicFieldDef[] = [];
    for (const sec of definition.sections) {
      for (const f of definition.fields) {
        if (f.section !== sec.key) continue;
        if (!isFieldVisible(f, numericScope, usedFabrics)) continue;
        if (marginKeys.has(f.key) && !marginsOpen) continue;
        list.push(f);
      }
    }
    return list;
  }, [definition.sections, definition.fields, numericScope, usedFabrics, marginKeys, marginsOpen]);

  const handleEnterNext = (currentKey: string) => {
    const idx = visibleFieldsOrdered.findIndex((f) => f.key === currentKey);
    if (idx === -1) return;
    const next = visibleFieldsOrdered[idx + 1];
    if (next) {
      fieldRefs.current[next.key]?.focus();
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

  const contrastStatusText =
    movedPartsCount > 0
      ? `${movedPartsCount} ${movedPartsCount === 1 ? 'part' : 'parts'} moved`
      : 'Optional';

  const sectionStatus = (sectionKey: string): string => {
    const secFields = definition.fields.filter(
      (f) =>
        f.section === sectionKey &&
        !f.visible_when_fabric_used &&
        isFieldVisible(f, numericScope, usedFabrics)
    );
    const reqFields = secFields.filter((f) => f.required && f.default === undefined);
    if (reqFields.length === 0) return 'Optional';

    let missing = 0;
    for (const f of reqFields) {
      const val = parseDecimalInput(line.rawInputs[f.key]);
      if (val === null || val <= 0) missing += 1;
    }
    return missing === 0 ? 'Done' : `${missing} left`;
  };

  const renderSectionContent = (secKey: string) => {
    const allInSec = definition.fields.filter(
      (f) =>
        f.section === secKey &&
        !f.visible_when_fabric_used &&
        isFieldVisible(f, numericScope, usedFabrics)
    );
    const regularFields = allInSec.filter((f) => !marginKeys.has(f.key));
    const marginFields = allInSec.filter((f) => marginKeys.has(f.key));

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {regularFields.map((field) => {
            const visibleError =
              showAllErrors || line.touched[field.key] ? errorMap.get(field.key) : undefined;
            const spanFull = field.type === 'toggle' || field.type === 'integer';
            return (
              <div key={field.key} className={spanFull ? 'sm:col-span-2 border-t border-line/60 pt-2 first:border-t-0 first:pt-0' : ''}>
                <FieldRenderer
                  field={field}
                  rawValue={line.rawInputs[field.key] ?? ''}
                  error={visibleError}
                  warning={warningMap.get(field.key)}
                  inputRef={(el) => {
                    fieldRefs.current[field.key] = el;
                  }}
                  onChange={onChangeField}
                  onBlur={onBlurField}
                  onEnterNext={handleEnterNext}
                />
              </div>
            );
          })}
        </div>

        {secKey === 'fabric' && contrastFeatureEnabled && (
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenContrastSection}
              className="min-h-[36px] text-[14px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink cursor-pointer"
            >
              Cut some parts from another fabric
            </button>
          </div>
        )}

        {secKey === 'fabric' && marginFields.length > 0 && (
          <div className="border-t border-line pt-3">
            <button
              type="button"
              aria-expanded={marginsOpen}
              onClick={() => setMarginsOpen((v) => !v)}
              className="inline-flex min-h-[44px] items-center gap-2 text-[14px] font-medium text-gold-text underline-offset-4 hover:text-ink hover:underline cursor-pointer"
            >
              <span>Add a print or embroidery margin</span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 transition-transform duration-150',
                  marginsOpen && 'rotate-180'
                )}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>

            {marginsOpen && (
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {marginFields.map((field) => (
                  <FieldRenderer
                    key={field.key}
                    field={field}
                    rawValue={line.rawInputs[field.key] ?? ''}
                    error={
                      showAllErrors || line.touched[field.key] ? errorMap.get(field.key) : undefined
                    }
                    warning={warningMap.get(field.key)}
                    inputRef={(el) => {
                      fieldRefs.current[field.key] = el;
                    }}
                    onChange={onChangeField}
                    onBlur={onBlurField}
                    onEnterNext={handleEnterNext}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="rounded-[10px] border-[1.5px] border-ink/35 bg-paper">
      {/* Header toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/20 px-5 py-4">
        <div>
          <h2 className="font-heading-line text-ink">{line.label}</h2>
          <p className="text-[13px] text-muted tabular-nums">
            {definition.name} v{definition.version}
          </p>
        </div>

        {definition.presets.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {confirmSample ? (
              <div className="flex items-center gap-2 rounded-[6px] border border-line bg-cream px-3 py-1.5 text-[13px]">
                <span className="text-ink">Replace entered measurements?</span>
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
                className="min-h-[44px] px-2 text-[14px] font-medium text-gold-text underline underline-offset-4 transition-colors duration-150 hover:text-ink cursor-pointer"
              >
                Use sample values
              </button>
            )}
          </div>
        )}
      </div>

      {/* Sections rendered strictly from the garment definition */}
      <div className="px-5">
        {isMobile ? (
          <Accordion
            type="single"
            collapsible
            value={openSections[0] ?? ''}
            onValueChange={(val) => onOpenSectionsChange(val ? [val] : [])}
          >
            {definition.sections.map((sec) => {
              const status = sectionStatus(sec.key);
              return (
                <AccordionItem key={sec.key} value={sec.key}>
                  <AccordionTrigger>
                    <span className="flex w-full items-center justify-between pr-3">
                      <span className="font-semibold">{sec.label}</span>
                      <span
                        className={cn(
                          'text-[13px] font-medium tabular-nums',
                          status === 'Done'
                            ? 'text-ink'
                            : status === 'Optional'
                              ? 'text-muted'
                              : 'text-gold-text'
                        )}
                      >
                        {status}
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>{renderSectionContent(sec.key)}</AccordionContent>
                </AccordionItem>
              );
            })}
            {contrastFeatureEnabled && (
              <AccordionItem value="contrast">
                <AccordionTrigger>
                  <span className="flex w-full items-center justify-between pr-3">
                    <span className="font-semibold">Contrast and bias fabrics</span>
                    <span
                      className={cn(
                        'text-[13px] font-medium tabular-nums',
                        movedPartsCount > 0 ? 'text-ink' : 'text-muted'
                      )}
                    >
                      {contrastStatusText}
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent>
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
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        ) : (
          <Accordion
            type="multiple"
            value={openSections}
            onValueChange={onOpenSectionsChange}
          >
            {definition.sections.map((sec) => {
              const status = sectionStatus(sec.key);
              return (
                <AccordionItem key={sec.key} value={sec.key}>
                  <AccordionTrigger>
                    <span className="flex w-full items-center justify-between pr-3">
                      <span className="font-semibold">{sec.label}</span>
                      <span
                        className={cn(
                          'text-[13px] font-medium tabular-nums',
                          status === 'Done'
                            ? 'text-ink'
                            : status === 'Optional'
                              ? 'text-muted'
                              : 'text-gold-text'
                        )}
                      >
                        {status}
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>{renderSectionContent(sec.key)}</AccordionContent>
                </AccordionItem>
              );
            })}
            {contrastFeatureEnabled && (
              <AccordionItem value="contrast">
                <AccordionTrigger>
                  <span className="flex w-full items-center justify-between pr-3">
                    <span className="font-semibold">Contrast and bias fabrics</span>
                    <span
                      className={cn(
                        'text-[13px] font-medium tabular-nums',
                        movedPartsCount > 0 ? 'text-ink' : 'text-muted'
                      )}
                    >
                      {contrastStatusText}
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent>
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
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        )}
      </div>
    </div>
  );
}
