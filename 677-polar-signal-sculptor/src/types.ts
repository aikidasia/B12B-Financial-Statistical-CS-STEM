export type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type CurveMode = 'cardioid' | 'rose';

export interface CurveParams {
  mode: CurveMode;
  a: number;        // Cardioid base radius or Rose amplitude
  b: number;        // Cardioid cosine amplitude
  n: number;        // Rose frequency integer (2..6)
  theta0Deg: number; // Rotation offset in degrees (0..360)
}

export interface TargetSignal {
  id: number;
  r: number;           // Polar radius in [0.7, 4.6]
  thetaRad: number;    // Polar angle in [0, 2*PI)
  lockProgress: number; // 0..100
  signalHealth: number; // 0..100 (decays when outside lobe)
  locked: boolean;     // Currently inside sculpted lobe
  pingFlash: number;   // 0..1 visual flash when sweep arm passes
  age: number;
  driftSpeed: number;  // Optional gentle angular drift in later sectors
  isPriority: boolean; // Amber high-value beacon
}

export interface NoiseSquall {
  id: number;
  r: number;           // Center polar radius
  thetaRad: number;    // Center polar angle
  radius: number;      // Disc radius in polar units
  angularVel: number;  // rad/s
  radialBase: number;
  radialAmp: number;
  radialFreq: number;
  phase: number;
  overlapping: boolean;
  blockedTime: number; // Seconds spent cleanly blocked inside active zone
  shieldPulse: number; // 0..1 visual shimmer when cleanly blocked
}

export interface FloatingText {
  x: number; // Polar world x (-5..5)
  y: number; // Polar world y (-5..5)
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface UpgradeState {
  amplifier: number; // 1..4 (lock speed & slower decay)
  shield: number;    // 1..4 (less squall drain & higher block bonus)
  optics: number;    // 1..3 (expanded slider range & higher rose n)
}

export type UpgradeKey = 'amplifier' | 'shield' | 'optics' | 'repair';

export interface PointerTelemetry {
  active: boolean;
  r: number;
  thetaDeg: number;
  x: number;
  y: number;
}

export interface PersistedRecords {
  highScore: number;
  bestSector: number;
  totalLocked: number;
}

export interface GameSnapshot {
  screen: ScreenState;
  score: number;
  highScore: number;
  lives: number; // Mirrors Math.ceil(stability / 20) for compatibility
  stability: number; // 0..100
  data: number;
  sector: number;
  sectorLocked: number;
  sectorQuota: number;
  totalLocked: number;
  activeLocks: number;
  overlappingSqualls: number;
  blockedSqualls: number;
  sweepAngleRad: number;
  curve: CurveParams;
  upgrades: UpgradeState;
  player: {
    mode: CurveMode;
    a: number;
    b: number;
    n: number;
    theta0Deg: number;
  };
}

export interface GameHandle {
  state: GameSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  setCurveParams(partial: Partial<CurveParams>): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
