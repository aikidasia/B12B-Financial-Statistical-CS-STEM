export type ScreenState = 'title' | 'playing' | 'gameover';
export type GameMode = 'challenge' | 'sandbox';
export type VisualStyle = 'squares' | 'snowflake';

export type ConvergenceStatus = 'converges' | 'overflow' | 'diverges';

export interface SeriesParams {
  a1: number;
  r: number;
  n: number;
}

export interface TermInfo {
  index: number; // 1-based n
  value: number; // a_n = a1 * r^(n-1)
  partialSum: number; // S_n
}

export interface TileRect {
  index: number; // 1-based n
  x: number; // normalized [0..1+] inside 1x1 frame
  y: number;
  w: number;
  h: number;
  value: number;
  partialSum: number;
  isNegative: boolean;
  overflowed: boolean;
  color: string;
  accent: string;
}

export interface SnowflakeLayer {
  index: number;
  radius: number; // normalized radius relative to 1x1 frame half-size
  value: number;
  partialSum: number;
  isNegative: boolean;
  overflowed: boolean;
  petals: number;
  rotation: number;
  color: string;
  accent: string;
}

export interface Challenge {
  id: number;
  title: string;
  prompt: string;
  sigmaHint?: string;
  targetLimit: number; // exact S_infinity target <= 1.0
  tolerance: number;
  lockedA1?: number;
  lockedR?: number;
  requireA1?: number;
  requireR?: number;
  startA1: number;
  startR: number;
  preferredStyle?: VisualStyle;
  indexBase?: 0 | 1; // display n=1 or k=0 in sigma hint
}

export interface ExplosionShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  vAngle: number;
  sides: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface SaveData {
  highScore: number;
  bestStreak: number;
  challengesCleared: number;
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    mode: GameMode;
    visualStyle: VisualStyle;
    score: number;
    highScore: number;
    streak: number;
    lives: number;
    challengeIndex: number;
    a1: number;
    r: number;
    n: number;
    partialSum: number;
    limitSum: number | null;
    status: ConvergenceStatus;
    exploded: boolean;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startChallenge(): void;
  startSandbox(): void;
  setParams(a1: number, r: number, n?: number): void;
  triggerVerify(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
