import { loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import { BLUEPRINTS, CHALLENGES } from '../data/challenges';
import type { SaveData } from '../types';

const SAVE_KEY = 'torque_tackle_save_v1';

export const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  completedIds: [],
  unlockedBlueprints: [],
  currentChallengeIndex: 0,
  score: 0,
};

export async function loadWorkshopSave(): Promise<SaveData> {
  const raw = await loadState<Partial<SaveData>>(SAVE_KEY, DEFAULT_SAVE);
  const validChallengeIds = new Set(CHALLENGES.map((c) => c.id));
  const completedIds = Array.isArray(raw?.completedIds)
    ? Array.from(new Set(raw.completedIds.filter((id) => typeof id === 'string' && validChallengeIds.has(id))))
    : [];

  const unlockedBlueprints = BLUEPRINTS.filter((bp) => completedIds.length >= bp.unlockCount).map((bp) => bp.id);

  const idx = Number.isFinite(raw?.currentChallengeIndex)
    ? Math.max(0, Math.min(CHALLENGES.length - 1, Math.floor(raw.currentChallengeIndex as number)))
    : 0;

  const score = Number.isFinite(raw?.score) ? Math.max(0, Math.floor(raw.score as number)) : completedIds.length * 100;

  return {
    schemaVersion: 1,
    completedIds,
    unlockedBlueprints,
    currentChallengeIndex: idx,
    score,
  };
}

export async function saveWorkshopProgress(data: SaveData): Promise<void> {
  await saveState(SAVE_KEY, data);
}

export function bindWorkshopAutoSave(getSnapshot: () => SaveData): () => void {
  return registerAutoSave(() => ({ [SAVE_KEY]: getSnapshot() }), { intervalMs: 12000 });
}
