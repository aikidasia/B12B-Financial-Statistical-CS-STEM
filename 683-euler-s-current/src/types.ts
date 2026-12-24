export type ScreenState = 'title' | 'playing' | 'gameover';

export type LevelPhase = 'match' | 'deploy' | 'navigate' | 'scanning' | 'cleared';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Plume {
  x: number;
  y: number;
  radius: number;
  /** Signed distortion added to dy/dx at the center of the plume */
  distortion: number;
  label?: string;
}

export interface EquationChoice {
  id: string;
  label: string;
  hint: string;
}

export interface LevelDef {
  id: number;
  code: string;
  title: string;
  subtitle: string;
  category: 'slope-field' | 'logistic' | 'plume-hazard';
  equationDisplay: string;
  /** If true, player must match the differential equation before deploying buoy */
  requireMatch: boolean;
  equationChoices: EquationChoice[];
  correctChoiceId: string;
  /** Coordinate domain */
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  /** Optional carrying capacity K for logistic growth levels */
  carryingCapacity?: number;
  /** Valid initial condition anchors (first is primary recommended) */
  anchors: Vec2[];
  /** Target x-coordinate to reach */
  targetX: number;
  /** Maximum allowed |y_euler - y_exact| at targetX to pass */
  tolerance: number;
  /** Error level above which Sensor Reboot warning activates */
  criticalError: number;
  /** Default step size h when entering this level */
  defaultH: number;
  /** Toxic pollution plumes */
  plumes: Plume[];
  /** Brief educational note displayed after clearing */
  insight: string;
  /** True differential equation dy/dx = f(x, y) */
  dydx: (x: number, y: number) => number;
  /** Exact analytical solution y(x) passing through (x0, y0) */
  exactY: (x: number, x0: number, y0: number) => number;
}

export interface BuoyPoint {
  x: number;
  y: number;
  exactY: number;
  slope: number;
  driftError: number;
  inPlume: boolean;
}

export interface SaveData {
  schemaVersion: number;
  highScore: number;
  clearedLevels: number[];
  lastLevelIndex: number;
}

export interface PublicGameState {
  screen: ScreenState;
  score: number;
  lives: number;
  level: number;
  phase: LevelPhase;
  h: number;
  driftError: number;
  maxDriftError: number;
  buoyPlaced: boolean;
  autoRunning: boolean;
  reboots: number;
  player: { x: number; y: number };
}

export interface GameHandle {
  state: PublicGameState;
  sim: (seconds: number) => void;
  pause: () => void;
  resume: () => void;
  selectLevel?: (index: number) => void;
  setStepSize?: (h: number) => void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
