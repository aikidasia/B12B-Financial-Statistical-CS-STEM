export type GameScreen = 'title' | 'playing' | 'gameover';
export type GameMode = 'puzzle' | 'explorer';
export type PuzzlePhase = 'predicting' | 'pouring' | 'result';

export interface TaxTierConfig {
  id: string;
  label: string;
  shortLabel: string;
  rate: number; // 0.0 to 0.32
  capacity: number; // dollar width of this tier (Infinity or cap for top visual scale)
  visualCap: number; // dollar amount that fills tank to 100% visually
  color: string;
  colorLight: string;
  colorGlow: string;
  isDeduction?: boolean;
}

export interface TierFillState {
  tier: TaxTierConfig;
  capacity: number; // effective capacity (includes bonus deduction on tier 0)
  dollarsInTier: number;
  fillRatio: number; // 0..1
  taxPaid: number;
  takeHomeKept: number;
  overflowOut: number;
  isActive: boolean;
}

export interface TaxBreakdown {
  grossIncome: number;
  standardDeduction: number;
  bonusDeduction: number;
  totalDeduction: number;
  taxableIncome: number;
  totalTax: number;
  takeHomePay: number;
  marginalRate: number;
  effectiveRate: number;
  activeTierIndex: number;
  tiers: TierFillState[];
}

export interface SurpriseBonusConfig {
  amount: number;
  title: string;
  triggerDelaySec: number;
  adjustWindowSec: number;
}

export interface RaisePuzzle {
  id: number;
  title: string;
  character: string;
  oldGross: number;
  newGross: number;
  prompt: string;
  mythNote: string;
  surpriseBonus?: SurpriseBonusConfig;
}

export interface PuzzleOutcome {
  puzzleId: number;
  predictedTakeHome: number;
  actualTakeHome: number;
  diff: number;
  stars: number; // 0..3
  solved: boolean;
  pointsEarned: number;
  usedHelper: boolean;
}

export interface RippleWave {
  progress: number; // 0..1 across tiers
  active: boolean;
  intensity: number;
  color: string;
}

export interface BubbleParticle {
  tierIndex: number;
  xNorm: number; // 0.1..0.9 inside tank
  yNorm: number; // 0 (bottom) to fillRatio
  radius: number;
  speed: number;
  wobblePhase: number;
}

export interface FlowDroplet {
  tierIndex: number;
  kind: 'takehome' | 'tax' | 'overflow' | 'inlet';
  t: number; // 0..1 along pipe
  speed: number;
  radius: number;
}

export interface FloatingCallout {
  text: string;
  xNorm: number;
  yNorm: number;
  color: string;
  age: number;
  maxAge: number;
}

export interface SavedProgress {
  bestScore: number;
  puzzlesSolved: number;
  muted: boolean;
}

export interface GameStateSnapshot {
  screen: GameScreen;
  mode: GameMode;
  phase: PuzzlePhase;
  score: number;
  lives: number;
  puzzleIndex: number;
  totalPuzzles: number;
  grossIncome: number;
  displayedGross: number;
  predictedTakeHome: number;
  actualTakeHome: number;
  marginalRate: number;
  effectiveRate: number;
  deductionHelperUnlocked: boolean;
  deductionHelperActive: boolean;
  surpriseBonusDropped: boolean;
  player: {
    x: number;
    y: number;
    stars: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startPuzzles(): void;
  startExplorer(): void;
  setGross(amount: number): void;
  setPrediction(amount: number): void;
  triggerPour(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
