'use client';

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { useCalculation } from '@/hooks/useCalculation';
import {
  fetchCalculatorGarments,
  fetchGarmentDefinition,
} from '@/lib/calculator/api';
import {
  clearCalculatorDraft,
  loadCalculatorDraft,
  saveCalculatorDraft,
  type CalculatorDraftSnapshot,
} from '@/lib/calculator/draft';
import {
  buildInitialRawInputs,
  buildNumericScope,
  parseDecimalInput,
} from '@/lib/calculator/format';
import {
  getEffectiveAssignments,
  getUsedFabrics,
  isComponentVisible,
  isFieldVisible,
} from '@/lib/calculator/visibility';
import type {
  EstimateLineDraft,
  EstimateMeta,
  GarmentsListResponse,
  PublicGarmentDefinition,
} from '@/lib/calculator/types';
import { CalculatorOnboardingModal } from './CalculatorOnboarding';
import { GarmentForm } from './GarmentForm';
import { MobileStickyBar } from './MobileStickyBar';
import { ResultPanel } from './ResultPanel';
import { ReviewDownloadSheet } from './ReviewDownloadSheet';

interface CalculatorWorkspaceProps {
  initialList: GarmentsListResponse | null;
  initialDefaultDef: PublicGarmentDefinition | null;
  initialGarmentSlug?: string;
}

interface WorkspaceState {
  lines: EstimateLineDraft[];
  activeLineId: string;
  meta: EstimateMeta;
}

type Action =
  | { type: 'INIT_LINE'; line: EstimateLineDraft }
  | { type: 'CLEAR_LINES' }
  | { type: 'RESTORE_DRAFT'; draft: CalculatorDraftSnapshot }
  | { type: 'SELECT_LINE'; id: string }
  | { type: 'ADD_LINE'; line: EstimateLineDraft }
  | { type: 'RENAME_LINE'; id: string; label: string }
  | { type: 'DUPLICATE_LINE'; id: string; newId: string }
  | { type: 'REMOVE_LINE'; id: string }
  | { type: 'SET_FIELD'; lineId: string; key: string; raw: string }
  | { type: 'BLUR_FIELD'; lineId: string; key: string }
  | {
      type: 'APPLY_PRESET';
      lineId: string;
      rawInputs: Record<string, string>;
      addedFabrics?: string[];
      assignments?: Record<string, string>;
      ratesRaw?: Record<string, string>;
    }
  | {
      type: 'ADD_FABRIC';
      lineId: string;
      fabricKey: string;
      widthField: string;
      printField: string;
      embroideryField: string;
      mainWidthField: string;
      mainPrintField: string;
      mainEmbroideryField: string;
    }
  | { type: 'REMOVE_FABRIC'; lineId: string; fabricKey: string }
  | { type: 'SET_FABRIC_NAME'; lineId: string; fabricKey: string; name: string }
  | { type: 'SET_ASSIGNMENT'; lineId: string; pieceKey: string; fabricKey: string }
  | { type: 'SET_GROUP_ASSIGNMENT'; lineId: string; pieceKeys: string[]; fabricKey: string }
  | { type: 'SET_QUANTITY'; lineId: string; raw: string }
  | { type: 'SET_RATE'; lineId: string; fabricKey: string; raw: string }
  | { type: 'SET_META'; meta: EstimateMeta };

function createLineDraft(def: PublicGarmentDefinition): EstimateLineDraft {
  const rawInputs = buildInitialRawInputs(def.fields);
  const mainFab = def.fabrics.find((f) => f.key === 'main');
  const mainWidth = (mainFab && rawInputs[mainFab.width_field]) || '56';
  const mainPrint = (mainFab && rawInputs[mainFab.print_margin_field]) || '0';
  const mainEmb = (mainFab && rawInputs[mainFab.embroidery_margin_field]) || '0';

  const extraFabrics = def.fabrics.filter((f) => f.key !== 'main').map((f) => f.key);
  for (const fb of def.fabrics) {
    if (fb.key === 'main') continue;
    if (!rawInputs[fb.width_field]) rawInputs[fb.width_field] = mainWidth;
    if (!rawInputs[fb.print_margin_field]) rawInputs[fb.print_margin_field] = mainPrint;
    if (!rawInputs[fb.embroidery_margin_field]) rawInputs[fb.embroidery_margin_field] = mainEmb;
  }

  return {
    id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    garmentSlug: def.slug,
    garmentName: def.name,
    version: def.version,
    label: def.name,
    rawInputs,
    assignments: {},
    addedFabrics: extraFabrics,
    fabricNames: {},
    contrastEnabled: extraFabrics.length > 0,
    quantityRaw: '1',
    ratesRaw: { main: '' },
    touched: {},
  };
}

function reducer(state: WorkspaceState, action: Action): WorkspaceState {
  switch (action.type) {
    case 'INIT_LINE':
      return { lines: [action.line], activeLineId: action.line.id, meta: {} };
    case 'CLEAR_LINES':
      return { lines: [], activeLineId: '', meta: {} };
    case 'RESTORE_DRAFT':
      return {
        lines: action.draft.lines,
        activeLineId: action.draft.activeLineId,
        meta: action.draft.meta ?? {},
      };
    case 'SELECT_LINE':
      return { ...state, activeLineId: action.id };
    case 'ADD_LINE':
      return {
        ...state,
        lines: [...state.lines, action.line],
        activeLineId: action.line.id,
      };
    case 'RENAME_LINE':
      return {
        ...state,
        lines: state.lines.map((l) => (l.id === action.id ? { ...l, label: action.label } : l)),
      };
    case 'DUPLICATE_LINE': {
      const src = state.lines.find((l) => l.id === action.id);
      if (!src) return state;
      const copy: EstimateLineDraft = {
        ...structuredClone(src),
        id: action.newId,
        label: `${src.label} copy`,
      };
      return { ...state, lines: [...state.lines, copy], activeLineId: copy.id };
    }
    case 'REMOVE_LINE': {
      const next = state.lines.filter((l) => l.id !== action.id);
      const nextActive =
        state.activeLineId === action.id ? (next[0]?.id ?? '') : state.activeLineId;
      return { ...state, lines: next, activeLineId: nextActive };
    }
    case 'SET_FIELD':
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.id === action.lineId
            ? { ...l, rawInputs: { ...l.rawInputs, [action.key]: action.raw } }
            : l
        ),
      };
    case 'BLUR_FIELD':
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.id === action.lineId
            ? { ...l, touched: { ...l.touched, [action.key]: true } }
            : l
        ),
      };
    case 'APPLY_PRESET':
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.id === action.lineId
            ? {
                ...l,
                rawInputs: { ...l.rawInputs, ...action.rawInputs },
                addedFabrics: action.addedFabrics ?? l.addedFabrics,
                assignments: action.assignments ?? l.assignments,
                ratesRaw: action.ratesRaw ? { ...l.ratesRaw, ...action.ratesRaw } : l.ratesRaw,
                contrastEnabled: Boolean(
                  (action.addedFabrics && action.addedFabrics.length > 0) || l.contrastEnabled
                ),
                touched: {},
              }
            : l
        ),
      };
    case 'ADD_FABRIC':
      return {
        ...state,
        lines: state.lines.map((l) => {
          if (l.id !== action.lineId) return l;
          const addedFabrics = l.addedFabrics.includes(action.fabricKey)
            ? l.addedFabrics
            : [...l.addedFabrics, action.fabricKey];
          const wasCustomized =
            Boolean(l.touched[action.widthField]) ||
            Boolean(l.touched[action.printField]) ||
            Boolean(l.touched[action.embroideryField]);
          const nextRawInputs = !wasCustomized
            ? {
                ...l.rawInputs,
                [action.widthField]: l.rawInputs[action.mainWidthField] ?? '56',
                [action.printField]: l.rawInputs[action.mainPrintField] ?? '0',
                [action.embroideryField]: l.rawInputs[action.mainEmbroideryField] ?? '0',
              }
            : l.rawInputs;
          return {
            ...l,
            addedFabrics,
            contrastEnabled: true,
            rawInputs: nextRawInputs,
          };
        }),
      };
    case 'REMOVE_FABRIC':
      return {
        ...state,
        lines: state.lines.map((l) => {
          if (l.id !== action.lineId) return l;
          const addedFabrics = l.addedFabrics.filter((fk) => fk !== action.fabricKey);
          const nextAssignments: Record<string, string> = {};
          for (const [pk, fk] of Object.entries(l.assignments)) {
            if (fk !== action.fabricKey) nextAssignments[pk] = fk;
          }
          return {
            ...l,
            addedFabrics,
            assignments: nextAssignments,
            contrastEnabled: addedFabrics.length > 0,
          };
        }),
      };
    case 'SET_FABRIC_NAME':
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.id === action.lineId
            ? {
                ...l,
                fabricNames: {
                  ...l.fabricNames,
                  [action.fabricKey]: action.name.slice(0, 60),
                },
              }
            : l
        ),
      };
    case 'SET_ASSIGNMENT':
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.id === action.lineId
            ? {
                ...l,
                assignments: { ...l.assignments, [action.pieceKey]: action.fabricKey },
              }
            : l
        ),
      };
    case 'SET_GROUP_ASSIGNMENT':
      return {
        ...state,
        lines: state.lines.map((l) => {
          if (l.id !== action.lineId) return l;
          const nextAssignments = { ...l.assignments };
          for (const pk of action.pieceKeys) {
            nextAssignments[pk] = action.fabricKey;
          }
          return { ...l, assignments: nextAssignments };
        }),
      };
    case 'SET_QUANTITY':
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.id === action.lineId ? { ...l, quantityRaw: action.raw } : l
        ),
      };
    case 'SET_RATE':
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.id === action.lineId
            ? { ...l, ratesRaw: { ...l.ratesRaw, [action.fabricKey]: action.raw } }
            : l
        ),
      };
    case 'SET_META':
      return { ...state, meta: action.meta };
    default:
      return state;
  }
}

export function CalculatorWorkspace({
  initialList,
  initialDefaultDef,
  initialGarmentSlug,
}: CalculatorWorkspaceProps) {
  const [garmentsList, setGarmentsList] = React.useState<GarmentsListResponse | null>(initialList);
  const [definitionsBySlug, setDefinitionsBySlug] = React.useState<
    Record<string, PublicGarmentDefinition>
  >(() => (initialDefaultDef ? { [initialDefaultDef.slug]: initialDefaultDef } : {}));
  const [bootError, setBootError] = React.useState<string | null>(null);

  const [state, dispatch] = React.useReducer(reducer, null, () => {
    if (initialDefaultDef) {
      const first = createLineDraft(initialDefaultDef);
      return { lines: [first], activeLineId: first.id, meta: {} };
    }
    return { lines: [], activeLineId: '', meta: {} };
  });

  const [pendingDraft, setPendingDraft] = React.useState<CalculatorDraftSnapshot | null>(null);
  const [versionUpdatedNotice, setVersionUpdatedNotice] = React.useState(false);
  const [addMenuOpen, setAddMenuOpen] = React.useState(false);
  const [addingSlug, setAddingSlug] = React.useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = React.useState(false);
  const [onboardingModalOpen, setOnboardingModalOpen] = React.useState(
    () => !initialDefaultDef && !initialGarmentSlug
  );
  const [showAllErrors, setShowAllErrors] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(false);
  const [isMatrixMobile, setIsMatrixMobile] = React.useState(false);
  const railRef = React.useRef<HTMLDivElement | null>(null);
  const [openSections, setOpenSections] = React.useState<string[]>(() => {
    if (!initialDefaultDef) return ['body'];
    const firstIncomplete = initialDefaultDef.sections.find((sec) =>
      initialDefaultDef.fields.some((f) => f.section === sec.key && f.required && f.default === undefined)
    );
    return [firstIncomplete?.key ?? 'body'];
  });

  const fieldRefs = React.useRef<Record<string, HTMLElement | null>>({});

  // Track breakpoints cleanly so mobile/desktop layouts mount strictly once
  React.useEffect(() => {
    const mqLg = window.matchMedia('(max-width: 1023px)');
    const mqMd = window.matchMedia('(max-width: 767px)');
    const sync = () => {
      setIsMobile(mqLg.matches);
      setIsMatrixMobile(mqMd.matches);
    };
    sync();
    mqLg.addEventListener('change', sync);
    mqMd.addEventListener('change', sync);
    return () => {
      mqLg.removeEventListener('change', sync);
      mqMd.removeEventListener('change', sync);
    };
  }, []);

  // Load garments list (and preselected garment only when explicitly requested via URL param)
  React.useEffect(() => {
    let active = true;
    const ensureLoaded = async () => {
      try {
        const list = garmentsList ?? (await fetchCalculatorGarments());
        if (!active) return;
        setGarmentsList(list);

        if (!initialGarmentSlug) return;
        const preferredSlug = list.garments.some((g) => g.slug === initialGarmentSlug)
          ? initialGarmentSlug
          : undefined;
        if (!preferredSlug) return;

        let def = definitionsBySlug[preferredSlug];
        if (!def) {
          def = await fetchGarmentDefinition(preferredSlug);
          if (!active) return;
          setDefinitionsBySlug((prev) => ({ ...prev, [preferredSlug]: def }));
        }

        if (state.lines.length === 0) {
          const first = createLineDraft(def);
          dispatch({ type: 'INIT_LINE', line: first });
          const firstIncomplete = def.sections.find((sec) =>
            def.fields.some((f) => f.section === sec.key && f.required && f.default === undefined)
          );
          if (firstIncomplete) setOpenSections([firstIncomplete.key]);
        }
      } catch {
        if (active) setBootError('Could not connect to the calculator service.');
      }
    };
    void ensureLoaded();
    return () => {
      active = false;
    };
    // Run on mount / slug query change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialGarmentSlug]);

  // Check localStorage draft once on mount
  React.useEffect(() => {
    const saved = loadCalculatorDraft();
    if (!saved) return;
    const hasContent =
      saved.lines.length > 1 ||
      saved.lines.some(
        (l) =>
          l.addedFabrics.length > 0 ||
          Object.keys(l.assignments).length > 0 ||
          Object.values(l.rawInputs).some(
            (v) => v !== '' && v !== '0' && v !== '56' && v !== '5' && v !== '1'
          )
      );
    if (!hasContent) return;
    const t = window.setTimeout(() => setPendingDraft(saved), 0);
    return () => window.clearTimeout(t);
  }, []);

  // Autosave draft whenever lines or meta change
  React.useEffect(() => {
    if (state.lines.length === 0) return;
    const t = window.setTimeout(() => {
      saveCalculatorDraft({
        activeLineId: state.activeLineId,
        lines: state.lines,
        meta: state.meta,
      });
    }, 300);
    return () => window.clearTimeout(t);
  }, [state]);

  const activeLine =
    state.lines.find((l) => l.id === state.activeLineId) ?? state.lines[0] ?? null;
  const activeDef = activeLine ? (definitionsBySlug[activeLine.garmentSlug] ?? null) : null;

  // Ensure definition is fetched whenever switching to a line whose definition isn't loaded
  React.useEffect(() => {
    if (!activeLine || definitionsBySlug[activeLine.garmentSlug]) return;
    let active = true;
    fetchGarmentDefinition(activeLine.garmentSlug)
      .then((def) => {
        if (!active) return;
        setDefinitionsBySlug((prev) => ({ ...prev, [def.slug]: def }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeLine, definitionsBySlug]);

  const {
    result: activeResult,
    resultsByLine,
    isUpdating,
    errorMsg,
    retry,
  } = useCalculation(activeLine, activeDef);

  const appendGarmentLine = async (slug: string) => {
    setAddingSlug(slug);
    try {
      let def = definitionsBySlug[slug];
      if (!def) {
        def = await fetchGarmentDefinition(slug);
        setDefinitionsBySlug((prev) => ({ ...prev, [def.slug]: def }));
      }
      const nextLine = createLineDraft(def);
      dispatch({ type: 'INIT_LINE', line: nextLine });
      const firstIncomplete = def.sections.find((sec) =>
        def.fields.some((f) => f.section === sec.key && f.required && f.default === undefined)
      );
      setOpenSections([firstIncomplete?.key ?? 'body']);
      setShowAllErrors(false);
      setAddMenuOpen(false);
    } finally {
      setAddingSlug(null);
    }
  };

  const handleAddGarmentClick = () => {
    railRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setAddMenuOpen(true);
  };

  const handleRestoreDraft = async () => {
    if (!pendingDraft) return;
    // Check if published version changed since draft was saved
    const slugs = Array.from(new Set(pendingDraft.lines.map((l) => l.garmentSlug)));
    let versionChanged = false;
    const loadedDefs = { ...definitionsBySlug };

    for (const s of slugs) {
      try {
        const latest = await fetchGarmentDefinition(s);
        loadedDefs[s] = latest;
        if (pendingDraft.lines.some((l) => l.garmentSlug === s && l.version !== latest.version)) {
          versionChanged = true;
        }
      } catch {
        // ignore if fetch failed
      }
    }

    setDefinitionsBySlug(loadedDefs);
    dispatch({ type: 'RESTORE_DRAFT', draft: pendingDraft });
    setPendingDraft(null);
    if (versionChanged) setVersionUpdatedNotice(true);
  };

  const handleOpenContrastSection = () => {
    setOpenSections((prev) =>
      isMobile
        ? ['contrast']
        : prev.includes('contrast')
          ? prev
          : [...prev, 'contrast']
    );
    window.setTimeout(() => {
      document
        .getElementById('calc-contrast-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleJumpToField = (fieldKey: string) => {
    if (!activeDef) return;
    const field = activeDef.fields.find((f) => f.key === fieldKey);
    if (!field) return;

    const targetSection = field.visible_when_fabric_used ? 'contrast' : field.section;

    setOpenSections((prev) =>
      isMobile
        ? [targetSection]
        : prev.includes(targetSection)
          ? prev
          : [...prev, targetSection]
    );

    window.setTimeout(() => {
      const target = fieldRefs.current[fieldKey];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.focus();
      }
    }, 60);
  };

  const handleApplySample = () => {
    if (!activeLine || !activeDef) return;
    const preset = activeDef.presets[0];
    if (!preset) return;
    const fresh = buildInitialRawInputs(activeDef.fields, preset.values);
    const mainFab = activeDef.fabrics.find((f) => f.key === 'main');
    if (mainFab) {
      const mainWidth = fresh[mainFab.width_field] || '56';
      const mainPrint = fresh[mainFab.print_margin_field] || '0';
      const mainEmb = fresh[mainFab.embroidery_margin_field] || '0';
      for (const fb of activeDef.fabrics) {
        if (fb.key === 'main') continue;
        fresh[fb.width_field] = mainWidth;
        fresh[fb.print_margin_field] = mainPrint;
        fresh[fb.embroidery_margin_field] = mainEmb;
      }
    }
    const extraFabricKeys = garmentsList?.features.contrast
      ? activeDef.fabrics.filter((f) => f.key !== 'main').map((f) => f.key)
      : undefined;

    const sampleAssignments: Record<string, string> = {};
    if (extraFabricKeys && extraFabricKeys.length > 0) {
      const scope = buildNumericScope(activeDef.fields, fresh);
      const assignablePieces: string[] = [];
      for (const comp of activeDef.components) {
        if (!comp.assignable || !isComponentVisible(comp, scope)) continue;
        for (const p of comp.pieces) {
          assignablePieces.push(`${comp.key}.${p.key}`);
        }
      }
      const preferred: Record<string, string[]> = {
        contrast_1: ['collar.top', 'collar.inner'],
        contrast_2: ['cuff.top', 'cuff.inner'],
        bias: ['front_placket.top'],
      };
      const usedPieces = new Set<string>();
      for (const fk of extraFabricKeys) {
        const picks = (preferred[fk] ?? []).filter((pk) => assignablePieces.includes(pk));
        if (picks.length > 0) {
          for (const pk of picks) {
            sampleAssignments[pk] = fk;
            usedPieces.add(pk);
          }
        } else {
          const fallback = assignablePieces.find((pk) => !usedPieces.has(pk));
          if (fallback) {
            sampleAssignments[fallback] = fk;
            usedPieces.add(fallback);
          }
        }
      }
    }

    dispatch({
      type: 'APPLY_PRESET',
      lineId: activeLine.id,
      rawInputs: fresh,
      addedFabrics: extraFabricKeys,
      assignments: sampleAssignments,
      ratesRaw: {
        main: '140',
        contrast_1: '220',
        contrast_2: '240',
        bias: '180',
      },
    });
  };

  const allLinesValid = React.useMemo(() => {
    if (state.lines.length === 0) return false;
    return state.lines.every((l) => {
      const res = resultsByLine[l.id];
      if (res?.status === 'ok') return true;
      if (res?.status === 'invalid') return false;
      const def = definitionsBySlug[l.garmentSlug];
      if (!def) return false;
      const scope = buildNumericScope(def.fields, l.rawInputs);
      const effectiveAssignments = getEffectiveAssignments(
        def,
        l.assignments,
        l.addedFabrics,
        scope
      );
      const used = getUsedFabrics(def, effectiveAssignments, scope);
      return def.fields
        .filter(
          (f) =>
            f.required &&
            (f.default === undefined || Boolean(f.visible_when_fabric_used)) &&
            isFieldVisible(f, scope, used)
        )
        .every((f) => {
          const val = parseDecimalInput(l.rawInputs[f.key]);
          return val !== null && val > 0;
        });
    });
  }, [state.lines, resultsByLine, definitionsBySlug]);

  const invalidLinesCount = React.useMemo(() => {
    return state.lines.filter((l) => resultsByLine[l.id]?.status !== 'ok').length;
  }, [state.lines, resultsByLine]);

  if (bootError) {
    return (
      <div className="rounded-[10px] border border-error/40 bg-paper p-6">
        <p className="text-[16px] font-semibold text-error">{bootError}</p>
        <p className="mt-1 text-[14px] text-muted">
          Please reload this page to retry loading the calculator specification.
        </p>
      </div>
    );
  }

  return (
    <div className="pb-24 lg:pb-0">
      {/* Draft restore banner */}
      {pendingDraft && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-line bg-paper px-4 py-3">
          <p className="text-[14px] text-ink">Restore your last estimate?</p>
          <div className="flex items-center gap-3">
            <Button type="button" size="sm" variant="primary" onClick={handleRestoreDraft}>
              Restore
            </Button>
            <button
              type="button"
              onClick={() => {
                clearCalculatorDraft();
                setPendingDraft(null);
              }}
              className="min-h-[40px] px-2 text-[14px] text-muted hover:text-ink cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {versionUpdatedNotice && (
        <div className="mb-5 flex items-center justify-between gap-4 rounded-[6px] border border-line bg-gold-tint px-4 py-2.5 text-[14px] text-gold-text">
          <span>Formulas were updated since you last visited.</span>
          <button
            type="button"
            onClick={() => setVersionUpdatedNotice(false)}
            className="underline underline-offset-4 hover:text-ink cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {!activeLine ? (
        <div className="rounded-[10px] border border-line bg-paper p-8 md:p-10">
          <h2 className="font-heading-line text-ink">No garment selected</h2>
          <p className="mt-2 max-w-[52ch] text-[15px] leading-[1.6] text-muted">
            Choose Male or Female and pick a garment type to enter measurements and calculate fabric consumption.
          </p>
          <div className="mt-5">
            <Button
              type="button"
              variant="primary"
              onClick={() => setOnboardingModalOpen(true)}
            >
              Choose gender &amp; garment
            </Button>
          </div>
        </div>
      ) : !activeDef ? (
        <div className="rounded-[10px] border border-line bg-paper p-8 text-[15px] text-muted">
          Loading garment specification...
        </div>
      ) : (
        <>
          {/* Desktop two-column split: 7/12 form left, 5/12 sticky result right */}
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setOnboardingModalOpen(true)}
                  className="text-[13px] font-medium text-gold-text underline underline-offset-4 hover:text-ink cursor-pointer"
                >
                  Change gender / garment
                </button>
              </div>
              <GarmentForm
                definition={activeDef}
                line={activeLine}
                result={activeResult}
                contrastFeatureEnabled={Boolean(garmentsList?.features.contrast)}
                errors={activeResult?.status === 'invalid' ? activeResult.errors : []}
                warnings={activeResult?.warnings ?? []}
                showAllErrors={showAllErrors}
                openSections={openSections}
                isMobile={isMobile}
                isMatrixMobile={isMatrixMobile}
                onOpenSectionsChange={setOpenSections}
                fieldRefs={fieldRefs}
                onChangeField={(key, raw) =>
                  dispatch({ type: 'SET_FIELD', lineId: activeLine.id, key, raw })
                }
                onBlurField={(key) =>
                  dispatch({ type: 'BLUR_FIELD', lineId: activeLine.id, key })
                }
                onApplySample={handleApplySample}
                onOpenContrastSection={handleOpenContrastSection}
                onAddFabric={(fabricKey) => {
                  const fbDef = activeDef.fabrics.find((f) => f.key === fabricKey);
                  const mainDef = activeDef.fabrics.find((f) => f.key === 'main');
                  dispatch({
                    type: 'ADD_FABRIC',
                    lineId: activeLine.id,
                    fabricKey,
                    widthField: fbDef?.width_field ?? `${fabricKey}_width_in`,
                    printField: fbDef?.print_margin_field ?? `${fabricKey}_print_margin`,
                    embroideryField:
                      fbDef?.embroidery_margin_field ?? `${fabricKey}_embroidery_margin`,
                    mainWidthField: mainDef?.width_field ?? 'main_width_in',
                    mainPrintField: mainDef?.print_margin_field ?? 'main_print_margin',
                    mainEmbroideryField:
                      mainDef?.embroidery_margin_field ?? 'main_embroidery_margin',
                  });
                }}
                onRemoveFabric={(fabricKey) =>
                  dispatch({ type: 'REMOVE_FABRIC', lineId: activeLine.id, fabricKey })
                }
                onChangeFabricName={(fabricKey, name) =>
                  dispatch({
                    type: 'SET_FABRIC_NAME',
                    lineId: activeLine.id,
                    fabricKey,
                    name,
                  })
                }
                onChangeAssignment={(pieceKey, fabricKey) =>
                  dispatch({
                    type: 'SET_ASSIGNMENT',
                    lineId: activeLine.id,
                    pieceKey,
                    fabricKey,
                  })
                }
                onChangeGroupAssignment={(pieceKeys, fabricKey) =>
                  dispatch({
                    type: 'SET_GROUP_ASSIGNMENT',
                    lineId: activeLine.id,
                    pieceKeys,
                    fabricKey,
                  })
                }
              />
            </div>

            {!isMobile && (
              <div className="lg:sticky lg:top-[96px] lg:col-span-5">
                <ResultPanel
                  line={activeLine}
                  definition={activeDef}
                  result={activeResult}
                  isUpdating={isUpdating}
                  errorMsg={errorMsg}
                  allLinesValid={allLinesValid}
                  invalidLinesCount={invalidLinesCount}
                  onRetry={retry}
                  onJumpToField={handleJumpToField}
                  onChangeQuantity={(raw) =>
                    dispatch({ type: 'SET_QUANTITY', lineId: activeLine.id, raw })
                  }
                  onChangeRate={(fabricKey, raw) =>
                    dispatch({ type: 'SET_RATE', lineId: activeLine.id, fabricKey, raw })
                  }
                  onAddGarment={() => setOnboardingModalOpen(true)}
                  onReviewDownload={() => {
                    setShowAllErrors(true);
                    if (allLinesValid) setReviewOpen(true);
                  }}
                />
              </div>
            )}
          </div>

          {/* Mobile sticky bar + focus-trapped bottom details sheet (single ResultPanel instance across breakpoints) */}
          {isMobile && (
            <MobileStickyBar
              result={activeResult}
              garmentName={activeDef.name}
              isUpdating={isUpdating}
            >
              <ResultPanel
                line={activeLine}
                definition={activeDef}
                result={activeResult}
                isUpdating={isUpdating}
                errorMsg={errorMsg}
                allLinesValid={allLinesValid}
                invalidLinesCount={invalidLinesCount}
                onRetry={retry}
                onJumpToField={handleJumpToField}
                onChangeQuantity={(raw) =>
                  dispatch({ type: 'SET_QUANTITY', lineId: activeLine.id, raw })
                }
                onChangeRate={(fabricKey, raw) =>
                  dispatch({ type: 'SET_RATE', lineId: activeLine.id, fabricKey, raw })
                }
                onAddGarment={handleAddGarmentClick}
                onReviewDownload={() => {
                  setShowAllErrors(true);
                  if (allLinesValid) setReviewOpen(true);
                }}
              />
            </MobileStickyBar>
          )}
        </>
      )}

      <CalculatorOnboardingModal
        open={onboardingModalOpen}
        onOpenChange={setOnboardingModalOpen}
        availableGarments={garmentsList?.garments ?? []}
        onSelectGarment={(slug) => void appendGarmentLine(slug)}
      />

      {/* Review, save and download sheet */}
      <ReviewDownloadSheet
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        lines={state.lines}
        definitionsBySlug={definitionsBySlug}
        resultsByLine={resultsByLine}
        meta={state.meta}
        onChangeMeta={(meta) => dispatch({ type: 'SET_META', meta })}
        onSaved={() => {
          clearCalculatorDraft();
          setPendingDraft(null);
        }}
        onStartNew={() => {
          clearCalculatorDraft();
          dispatch({ type: 'CLEAR_LINES' });
          setShowAllErrors(false);
        }}
      />
    </div>
  );
}
