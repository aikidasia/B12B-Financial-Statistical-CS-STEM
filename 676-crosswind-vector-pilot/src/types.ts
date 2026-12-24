export type CraftType = 'plane' | 'ferry';

export type ScreenMode = 'title' | 'playing' | 'gameover';

export type FlightPhase = 'aiming' | 'flying' | 'landed' | 'failed' | 'victory';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ObstacleDef {
  /** Normalized world coords in 1280x720 radar space */
  x: number;
  y: number;
  radius: number;
}

export interface WindShearEvent {
  /** Flight time in seconds when warning begins */
  warnAt: number;
  /** Duration of amber/red warning telegraph before gust shifts */
  warnDuration: number;
  /** New wind vector in knots (math coords: +x right, +y up) */
  newWind: Vec2;
  /** Short tactical callout */
  callout: string;
}

export interface MissionDef {
  id: number;
  code: string;
  name: string;
  subtitle: string;
  craft: CraftType;
  /** Craft starting position in 1280x720 virtual radar space */
  start: Vec2;
  /** Target airstrip / dock center in 1280x720 virtual radar space */
  target: Vec2;
  /** Target runway/dock rotation in degrees (0 = horizontal) */
  targetAngleDeg: number;
  /** Initial wind or river current vector in knots (+x right, +y up) */
  wind: Vec2;
  /** Default initial heading vector in knots (+x right, +y up) */
  defaultHeading: Vec2;
  /** Fuel budget in seconds of flight */
  fuelSeconds: number;
  /** Max craft thrust speed in knots */
  maxThrust: number;
  /** Min craft thrust speed in knots */
  minThrust: number;
  /** Obstacles (mountain peaks / river rocks) */
  obstacles: ObstacleDef[];
  /** Optional mid-flight wind shear / current shift events */
  shears: WindShearEvent[];
  /** Hint shown on HUD during aiming */
  hint: string;
}

export interface TelemetrySnapshot {
  vx: number;
  vy: number;
  wx: number;
  wy: number;
  rx: number;
  ry: number;
  resultantSpeed: number;
  bearingDeg: number;
  dotProduct: number;
  /** Normalized dot product [-1, 1] for alignment bar */
  alignment: number;
  /** 'TAILWIND' | 'CROSSWIND' | 'HEADWIND' */
  windRelation: 'TAILWIND' | 'CROSSWIND' | 'HEADWIND';
  fuelRatio: number;
  shearWarning: boolean;
  shearCountdown: number;
  shearCallout: string;
}

export interface LandingResult {
  success: boolean;
  reason: string;
  grade: string;
  precisionPct: number;
  centerBonus: number;
  tailwindBonus: number;
  fuelBonus: number;
  totalMissionScore: number;
}

export interface SaveData {
  bestScore: number;
  highestSector: number;
}

export interface GameStateSnapshot {
  screen: ScreenMode;
  phase: FlightPhase;
  missionIndex: number;
  missionCount: number;
  score: number;
  bestScore: number;
  lives: number;
  player: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rx: number;
    ry: number;
    fuel: number;
    craft: CraftType;
  };
  wind: Vec2;
  shearWarning: boolean;
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  launchFlight(): void;
  retryMission(): void;
  nextMission(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
