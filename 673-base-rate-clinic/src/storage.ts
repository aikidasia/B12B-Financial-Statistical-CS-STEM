import { loadState, saveState, registerAutoSave } from '@pillowfort/web-kit/platform';
import { CASES } from './cases';
import type { SaveData } from './types';

const SAVE_KEY = 'base_rate_clinic_progress_v1';

export const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  totalStars: 0,
  bestScore: 0,
  caseStars: {},
  lastCaseId: 'gen-1',
};

export async function loadClinicSave(): Promise<SaveData> {
  const raw = await loadState<Partial<SaveData> | null>(SAVE_KEY, null);
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SAVE, caseStars: {} };
  }

  const validCaseIds = new Set(CASES.map((c) => c.id));
  const cleanCaseStars: Record<string, number> = {};
  if (raw.caseStars && typeof raw.caseStars === 'object') {
    for (const [k, v] of Object.entries(raw.caseStars)) {
      if (validCaseIds.has(k) && typeof v === 'number' && Number.isFinite(v)) {
        cleanCaseStars[k] = Math.max(0, Math.min(3, Math.round(v)));
      }
    }
  }

  const computedStars = Object.values(cleanCaseStars).reduce((acc, n) => acc + n, 0);
  const lastCaseId = typeof raw.lastCaseId === 'string' && validCaseIds.has(raw.lastCaseId)
    ? raw.lastCaseId
    : DEFAULT_SAVE.lastCaseId;

  return {
    schemaVersion: 1,
    totalStars: computedStars,
    bestScore: typeof raw.bestScore === 'number' && Number.isFinite(raw.bestScore)
      ? Math.max(0, Math.round(raw.bestScore))
      : 0,
    caseStars: cleanCaseStars,
    lastCaseId,
  };
}

export async function persistClinicSave(data: SaveData): Promise<void> {
  try {
    await saveState(SAVE_KEY, data);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function attachClinicAutoSave(getSnapshot: () => SaveData): () => void {
  return registerAutoSave(
    () => ({ [SAVE_KEY]: getSnapshot() }),
    { intervalMs: 12000 },
  );
}
