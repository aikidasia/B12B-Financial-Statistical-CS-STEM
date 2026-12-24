export type ScenarioId = 'cone' | 'ripple' | 'ladder';

export type ScreenState = 'title' | 'playing' | 'gameover';

export interface EquationOption {
  id: string;
  label: string;
  isCorrect: boolean;
}

export interface ScenarioMetrics {
  /** Primary tracked geometric variable (h for cone, r for ripple, x for ladder) */
  primaryVal: number;
  primaryLabel: string;
  primaryUnit: string;
  /** Secondary tracked geometric variable (r for cone, A for ripple, y for ladder) */
  secondaryVal: number;
  secondaryLabel: string;
  secondaryUnit: string;
  /** Total volume / area / length readout */
  extraVal: number;
  extraLabel: string;
  extraUnit: string;
  /** Controlled input derivative (dV/dt, dr/dt, dx/dt) */
  inputRate: number;
  inputRateLabel: string;
  inputRateUnit: string;
  /** Linked output derivative (dh/dt, dA/dt, dy/dt) */
  outputRate: number;
  outputRateLabel: string;
  outputRateUnit: string;
  /** Normalized fill/progress 0..1 */
  progress: number;
}

export interface ScenarioDefinition {
  id: ScenarioId;
  name: string;
  shortName: string;
  constantsLabel: string;
  inputLabel: string;
  inputUnit: string;
  outputLabel: string;
  outputUnit: string;
  minInputRate: number;
  maxInputRate: number;
  defaultInputRate: number;
  inputStep: number;
  maxOutputGauge: number;
  step1Options: EquationOption[];
  step2Options: EquationOption[];
  formatSnapshot: (m: ScenarioMetrics) => string;
  formatHint: (m: ScenarioMetrics) => string;
}

export interface PredictionResult {
  predicted: number;
  actual: number;
  percentError: number;
  tier: 'exact' | 'close' | 'miss';
  pointsAwarded: number;
  formulaSummary: string;
}

export interface GameStateSnapshot {
  screen: ScreenState;
  scenario: ScenarioId;
  paused: boolean;
  score: number;
  streak: number;
  lives: number;
  predictionsCorrect: number;
  clogsCleared: number;
  flowRate: number;
  pressure: number;
  clogActive: boolean;
  clogSeverity: number;
  metrics: ScenarioMetrics;
  step1Solved: boolean;
  step2Solved: boolean;
  player: {
    x: number;
    y: number;
    flowRate: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  start(): void;
  restart(): void;
  selectScenario(id: ScenarioId): void;
  setFlowRate(rate: number): void;
  triggerClog(): void;
  purgeClog(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
