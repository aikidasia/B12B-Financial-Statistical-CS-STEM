export type ScreenState = 'title' | 'playing' | 'case_summary' | 'gameover';

export type CasePhase =
  | 'outlier_lab'
  | 'fit_line'
  | 'data_drought'
  | 'diagnose_residual'
  | 'extrapolation_check';

export type CaseCategory = 'CLIMATE' | 'SPORTS';

export type ResidualPattern = 'linear' | 'nonlinear';

export interface DataPoint {
  id: number;
  x: number;
  y: number;
  isOutlier?: boolean;
  label?: string;
}

export interface DataDroughtConfig {
  x: number;
  trueY: number;
  prompt: string;
}

export interface ExtrapolationConfig {
  queryX: number;
  predictedLabel: string;
  question: string;
  isReckless: boolean; // true = reckless extrapolation, false = safe interpolation
  explanation: string;
}

export interface CaseDefinition {
  id: string;
  number: number;
  title: string;
  category: CaseCategory;
  subtitle: string;
  xLabel: string;
  xUnit: string;
  yLabel: string;
  yUnit: string;
  xRange: [number, number];
  yRange: [number, number];
  points: DataPoint[];
  initialLine: { yLeft: number; yRight: number };
  residualPattern: ResidualPattern;
  residualExplanation: string;
  hasOutlierLab?: boolean;
  outlierHint?: string;
  dataDrought?: DataDroughtConfig;
  extrapolation?: ExtrapolationConfig;
}

export interface OLSResult {
  slope: number;
  intercept: number;
  r: number;
  r2: number;
  minSSR: number;
  sst: number;
  meanX: number;
  meanY: number;
}

export interface LineEval {
  ssr: number;
  residuals: { x: number; y: number; yHat: number; r: number; isOutlier?: boolean }[];
  fitPct: number; // 0..100
  isOptimal: boolean;
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  xNorm: number; // 0..1 inside plot
  yNorm: number; // 0..1 inside plot
  color: string;
  age: number;
  duration: number;
}

export interface PulseWave {
  active: boolean;
  progress: number; // 0..1
  originXNorm: number;
  originYNorm: number;
  color: string;
}

export interface GameStateSnapshot {
  screen: ScreenState;
  score: number;
  highScore: number;
  lives: number;
  caseIndex: number;
  totalCases: number;
  caseTitle: string;
  phase: CasePhase;
  timeRemaining: number;
  streak: number;
  multiplier: number;
  rank: string;
  fitPct: number;
  isOptimal: boolean;
  r: number;
  ssr: number;
  minSSR: number;
  slope: number;
  intercept: number;
  outlierActive: boolean;
  outlierQuarantined: boolean;
  showSquares: boolean;
  muted: boolean;
  player: {
    yLeft: number;
    yRight: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  snapOptimal(): void;
  startGame(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
