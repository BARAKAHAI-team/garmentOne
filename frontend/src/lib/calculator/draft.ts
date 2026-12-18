import type { EstimateLineDraft, EstimateMeta } from './types';

export const DRAFT_STORAGE_KEY = 'go.calc.draft.v1';
export const DRAFT_SCHEMA_VERSION = 1;

export interface CalculatorDraftSnapshot {
  schemaVersion: number;
  savedAt: string;
  activeLineId: string;
  lines: EstimateLineDraft[];
  meta: EstimateMeta;
}

export function loadCalculatorDraft(): CalculatorDraftSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CalculatorDraftSnapshot;
    if (
      !parsed ||
      parsed.schemaVersion !== DRAFT_SCHEMA_VERSION ||
      !Array.isArray(parsed.lines) ||
      parsed.lines.length === 0
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveCalculatorDraft(snapshot: Omit<CalculatorDraftSnapshot, 'schemaVersion' | 'savedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CalculatorDraftSnapshot = {
      schemaVersion: DRAFT_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      ...snapshot,
    };
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota/private-mode storage failures
  }
}

export function clearCalculatorDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
