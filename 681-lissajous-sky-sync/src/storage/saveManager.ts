import { loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import { SaveData } from '../types';

const SAVE_KEY = 'lissajous_sky_sync_save_v1';
const HIGH_SCORE_KEY = 'high_score';

export const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  highScore: 0,
  unlockedLevel: 0,
  levelBestScores: {},
  levelStars: {},
  muted: false,
};

export async function loadPlayerSave(): Promise<SaveData> {
  const raw = await loadState<Partial<SaveData> | null>(SAVE_KEY, null);
  const rawHigh = await loadState<number>(HIGH_SCORE_KEY, 0);
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_SAVE,
      highScore: Number.isFinite(rawHigh) ? Math.max(0, rawHigh) : 0,
      levelBestScores: {},
      levelStars: {},
    };
  }

  const bestHigh = Math.max(
    Number.isFinite(raw.highScore) ? (raw.highScore as number) : 0,
    Number.isFinite(rawHigh) ? rawHigh : 0,
  );

  return {
    schemaVersion: 1,
    highScore: bestHigh,
    unlockedLevel: Number.isFinite(raw.unlockedLevel)
      ? Math.max(0, Math.floor(raw.unlockedLevel as number))
      : 0,
    levelBestScores:
      raw.levelBestScores && typeof raw.levelBestScores === 'object'
        ? { ...raw.levelBestScores }
        : {},
    levelStars:
      raw.levelStars && typeof raw.levelStars === 'object'
        ? { ...raw.levelStars }
        : {},
    muted: Boolean(raw.muted),
  };
}

export async function persistPlayerSave(data: SaveData): Promise<void> {
  await Promise.all([
    saveState(SAVE_KEY, data),
    saveState(HIGH_SCORE_KEY, data.highScore),
  ]);
}

export function bindAutoSave(getSnapshot: () => SaveData): () => void {
  return registerAutoSave(() => {
    const snap = getSnapshot();
    return {
      [SAVE_KEY]: snap,
      [HIGH_SCORE_KEY]: snap.highScore,
    };
  }, { intervalMs: 12000 });
}
