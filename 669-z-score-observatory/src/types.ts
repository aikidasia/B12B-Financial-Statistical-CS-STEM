export type GameScreen = 'title' | 'playing' | 'gameover';

export type CasePhase = 'standardize' | 'shade' | 'rank' | 'case_complete';

export type ScaleDirection = 'higher' | 'lower';

export interface Contender {
  id: string;
  name: string;
  scaleLabel: string;
  unit: string;
  rawScore: number;
  mean: number;
  sd: number;
  color: string;
  accentGlow: string;
}

export interface EmpiricalRuleTask {
  prompt: string;
  shortHint: string;
  /** Indices (0..7) of the 8 sigma bands that must be shaded */
  targetBands: number[];
  targetPercentLabel: string;
}

export interface BenchmarkCase {
  id: string;
  code: string;
  title: string;
  category: string;
  briefing: string;
  direction: ScaleDirection;
  contenders: Contender[];
  empiricalTask: EmpiricalRuleTask;
}

export interface ContenderProgress {
  contenderId: string;
  targetZ: number;
  currentZ: number;
  locked: boolean;
  isOutlier: boolean;
  percentile: number;
  attempts: number;
}

export interface SaveData {
  bestScore: number;
  bestAccuracy: number;
  shiftsCompleted: number;
}

export interface GameStateSnapshot {
  screen: GameScreen;
  score: number;
  lives: number;
  streak: number;
  accuracy: number;
  caseIndex: number;
  totalCases: number;
  phase: CasePhase;
  player: {
    selectedContenderIndex: number;
    activeZ: number;
    shadedBands: number[];
    rankedOrder: string[];
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
