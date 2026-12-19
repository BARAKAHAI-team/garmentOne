import type { EstimateLineDraft, EstimateMeta } from './types';

export const DRAFT_STORAGE_KEY = 'go.calc.draft.v1';
export const DRAFT_SCHEMA_VERSION = 2;

export interface CalculatorDraftSnapshot {
  schemaVersion: number;
  updatedAt: string;
  activeLineId: string;
  lines: EstimateLineDraft[];
  meta: EstimateMeta;
}

type LegacyDraftLine = Omit<EstimateLineDraft, 'addedFabrics' | 'fabricNames'> & {
  addedFabrics?: string[];
  fabricNames?: Record<string, string>;
};

export function migrateDraftLine(rawLine: LegacyDraftLine): EstimateLineDraft {
  const cleanAssignments: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawLine.assignments ?? {})) {
    if (typeof v === 'string' && v.trim()) {
      cleanAssignments[k] = v.trim();
    }
  }

  let addedFabrics: string[] = [];
  if (Array.isArray(rawLine.addedFabrics)) {
    addedFabrics = rawLine.addedFabrics.filter(
      (fk): fk is string => typeof fk === 'string' && fk !== 'main'
    );
  } else {
    const derived = new Set<string>();
    for (const target of Object.values(cleanAssignments)) {
      if (target && target !== 'main') derived.add(target);
    }
    addedFabrics = Array.from(derived);
  }

  const fabricNames: Record<string, string> = {};
  if (rawLine.fabricNames && typeof rawLine.fabricNames === 'object') {
    for (const [k, v] of Object.entries(rawLine.fabricNames)) {
      if (typeof v === 'string') fabricNames[k] = v.slice(0, 60);
    }
  }

  return {
    id: rawLine.id,
    garmentSlug: rawLine.garmentSlug,
    garmentName: rawLine.garmentName,
    version: rawLine.version,
    label: rawLine.label,
    rawInputs: { ...(rawLine.rawInputs ?? {}) },
    assignments: cleanAssignments,
    addedFabrics,
    fabricNames,
    contrastEnabled: Boolean(rawLine.contrastEnabled || addedFabrics.length > 0),
    quantityRaw: rawLine.quantityRaw ?? '1',
    ratesRaw: { main: '', ...(rawLine.ratesRaw ?? {}) },
    touched: { ...(rawLine.touched ?? {}) },
  };
}

export function migrateDraftSnapshot(raw: unknown): CalculatorDraftSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<Omit<CalculatorDraftSnapshot, 'lines'>> & {
    lines?: LegacyDraftLine[];
  };
  if (
    typeof parsed.schemaVersion !== 'number' ||
    parsed.schemaVersion < 1 ||
    parsed.schemaVersion > DRAFT_SCHEMA_VERSION
  ) {
    return null;
  }
  if (!Array.isArray(parsed.lines) || parsed.lines.length === 0) return null;

  const lines = parsed.lines.map(migrateDraftLine);
  return {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    activeLineId:
      typeof parsed.activeLineId === 'string' && lines.some((l) => l.id === parsed.activeLineId)
        ? parsed.activeLineId
        : lines[0].id,
    lines,
    meta: parsed.meta ?? {},
  };
}

export function loadCalculatorDraft(): CalculatorDraftSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return migrateDraftSnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveCalculatorDraft(
  snapshot: Omit<CalculatorDraftSnapshot, 'schemaVersion' | 'updatedAt'>
): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CalculatorDraftSnapshot = {
      ...snapshot,
      schemaVersion: DRAFT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCalculatorDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}
