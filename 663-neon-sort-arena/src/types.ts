export type AlgoId = 'bubble' | 'insertion' | 'merge' | 'quick';

export type GameScreen = 'title' | 'playing' | 'gameover';
export type GameMode = 'title' | 'manual' | 'race';
export type DataPattern = 'random' | 'reversed' | 'nearly';

export interface AlgoMeta {
  id: AlgoId;
  name: string;
  shortName: string;
  complexity: string;
  colorHex: string;
  colorInt: number;
  tagline: string;
}

export const ALGO_META: Record<AlgoId, AlgoMeta> = {
  bubble: {
    id: 'bubble',
    name: 'Bubble Sort',
    shortName: 'BUBBLE',
    complexity: 'O(n²)',
    colorHex: '#ff4d8d',
    colorInt: 0xff4d8d,
    tagline: 'Compare & swap adjacent crates',
  },
  insertion: {
    id: 'insertion',
    name: 'Insertion Sort',
    shortName: 'INSERT',
    complexity: 'O(n²)',
    colorHex: '#ffaa2b',
    colorInt: 0xffaa2b,
    tagline: 'Insert each crate into sorted prefix',
  },
  merge: {
    id: 'merge',
    name: 'Merge Sort',
    shortName: 'MERGE',
    complexity: 'O(n log n)',
    colorHex: '#00e5ff',
    colorInt: 0x00e5ff,
    tagline: 'Divide at midpoint gate & merge',
  },
  quick: {
    id: 'quick',
    name: 'Quick Sort',
    shortName: 'QUICK',
    complexity: 'O(n log n)',
    colorHex: '#a855f7',
    colorInt: 0xa855f7,
    tagline: 'Pick pivot & partition left / right',
  },
};

export const ALL_ALGOS: AlgoId[] = ['bubble', 'insertion', 'merge', 'quick'];

export interface RaceLaneSnapshot {
  algo: AlgoId;
  values: number[];
  comparisons: number;
  swaps: number;
  activeA: number;
  activeB: number;
  swapA: number;
  swapB: number;
  pivotIndex: number;
  rangeStart: number;
  rangeEnd: number;
  sortedCount: number;
  done: boolean;
  finishOrder: number; // 0 if not done, 1..4 when finished
  finishTimeSec: number;
}

export type ManualPhase =
  | 'bubble_compare'
  | 'insertion_place'
  | 'merge_split'
  | 'merge_pick'
  | 'quick_pivot'
  | 'quick_partition'
  | 'complete';

export interface ManualPrompt {
  phase: ManualPhase;
  headline: string;
  hint: string;
  primaryLabel?: string;
  secondaryLabel?: string;
}

export interface ManualSnapshot {
  algo: AlgoId;
  n: number;
  values: number[];
  phase: ManualPhase;
  comparisons: number;
  swaps: number;
  mistakes: number;
  stepsDone: number;
  streak: number;
  turboCharges: number;
  progress: number; // 0..1
  prompt: ManualPrompt;
  // Highlighting & interactive zones for renderer
  activeIndices: number[];
  sortedIndices: number[];
  rangeStart: number;
  rangeEnd: number;
  midIndex: number; // for merge_split & merge_pick
  heldValue: number | null; // for insertion_place
  heldIndex: number; // for insertion_place
  validInsertSlots: number[]; // for insertion_place (0..i)
  pivotIndex: number; // for quick_partition
  pivotValue: number | null;
  scanIndex: number; // for quick_partition
  mergeLeftArr: number[];
  mergeRightArr: number[];
  mergeLeftPtr: number;
  mergeRightPtr: number;
  mergeOutArr: number[];
  partLeftArr: number[];
  partRightArr: number[];
}

export interface ResultSummary {
  mode: 'manual' | 'race';
  grade: string;
  score: number;
  overtimeBonus: number;
  elapsedSec: number;
  headline: string;
  insight: string;
  n: number;
  algo?: AlgoId;
  lanes?: RaceLaneSnapshot[];
  comparisons?: number;
  swaps?: number;
  mistakes?: number;
}

export interface SaveData {
  schemaVersion: number;
  highScore: number;
  masteredAlgos: AlgoId[];
  racesCompleted: number;
  bestGrade: string;
}

export const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  highScore: 0,
  masteredAlgos: [],
  racesCompleted: 0,
  bestGrade: '-',
};

export interface GameStateSnapshot {
  screen: GameScreen;
  mode: GameMode;
  score: number;
  highScore: number;
  lives: number;
  rushMeter: number; // 0..100
  overtime: boolean;
  multiplier: number;
  elapsedSec: number;
  turboCharges: number;
  raceN: 16 | 128;
  raceAlgos: AlgoId[];
  raceRunning: boolean;
  racePaused: boolean;
  raceSpeed: number;
  racePattern: DataPattern;
  manualAlgo: AlgoId;
  manualN: number;
  player: { x: number; y: number };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startManual(algo?: AlgoId, n?: number): void;
  startRace(algos?: AlgoId[], n?: 16 | 128): void;
  returnToTitle(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
