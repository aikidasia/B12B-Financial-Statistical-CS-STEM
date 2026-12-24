export type SensorDomain = 'acoustics' | 'ph' | 'richter';
export type ChallengeKind = 'conversion' | 'log_rule' | 'ratio';
export type GameMode = 'shift' | 'endless';
export type ScreenState = 'title' | 'playing' | 'gameover';

export interface ScaleAnchor {
  step: number;
  label: string;
}

export interface Challenge {
  id: string;
  domain: SensorDomain;
  kind: ChallengeKind;
  badge: string;
  prompt: string;
  formula: string;
  /** True when the slider represents a 10^n intensity/energy ratio instead of the domain's native unit. */
  isRatioMode: boolean;
  minStep: number;
  maxStep: number;
  targetStep: number;
  explanation: string;
  /** Suggested starting position (usually 0, or a neutral value). */
  startStep: number;
}

export interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    mode: GameMode;
    score: number;
    lives: number;
    combo: number;
    multiplier: number;
    maxCombo: number;
    readingIndex: number;
    totalReadings: number;
    correctCount: number;
    attemptedCount: number;
    sliderValue: number;
    targetStep: number;
    domain: SensorDomain;
    surgeActive: boolean;
    drifting: boolean;
    player: { x: number; y: number; sliderStep: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  setSlider(step: number): void;
  lockIn(): void;
  stabilize(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
