export type ScreenState = 'title' | 'playing' | 'cleared' | 'gameover';

export type WaveStatus = 'oscillating' | 'settling' | 'settled';

export interface PidGains {
  p: number;
  i: number;
  d: number;
}

export interface SlickZone {
  startX: number;
  endX: number;
}

export interface TrackConfig {
  id: number;
  code: string;
  name: string;
  subtitle: string;
  hint: string;
  forwardSpeed: number;
  tolerancePx: number;
  requiredLockSec: number;
  initialGains: PidGains;
  /** Constant or spatially varying lateral disturbance acceleration (px/s^2) */
  disturbanceAt: (x: number) => number;
  /** Target centerline Y offset in track-local pixels (0 = center) */
  targetYAt: (x: number) => number;
  /** Floor traction multiplier (1.0 = normal rubber grip, < 0.5 = slick ice) */
  frictionAt: (x: number) => number;
  /** Returns visible slick zones overlapping [minX, maxX] for rendering */
  getSlickZones: (minX: number, maxX: number) => SlickZone[];
  /** Visual wind indicator strength (-1..+1) */
  hasWind: boolean;
  hasSlick: boolean;
}

export interface OscSample {
  t: number;
  error: number;
  status: WaveStatus;
  onSlick: boolean;
}

export interface PathPoint {
  x: number;
  y: number;
  targetY: number;
  status: WaveStatus;
}

export interface SimMetrics {
  x: number;
  y: number;
  vy: number;
  angle: number;
  targetY: number;
  error: number;
  uP: number;
  uI: number;
  uD: number;
  uTotal: number;
  friction: number;
  onSlick: boolean;
  disturbance: number;
  status: WaveStatus;
  oscEnergy: number;
  peakOvershootPct: number;
  lockSec: number;
  lockProgress: number; // 0..1
  elapsedSec: number;
  passed: boolean;
}

export interface TrackRecord {
  passed: boolean;
  bestGrade: 'S' | 'A' | 'B' | null;
  bestTimeSec: number | null;
  bestOvershootPct: number | null;
  savedGains: PidGains | null;
}

export interface SaveData {
  schemaVersion: number;
  unlockedTrack: number;
  currentTrack: number;
  records: Record<number, TrackRecord>;
  totalScore: number;
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    score: number;
    lives: number;
    trackIndex: number;
    trackName: string;
    fineMode: boolean;
    gains: PidGains;
    error: number;
    status: WaveStatus;
    lockProgress: number;
    passed: boolean;
    player: { x: number; y: number; vy: number; angle: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  selectTrack(index: number): void;
  resetTrack(): void;
  setGains(partial: Partial<PidGains>): void;
  toggleFine(force?: boolean): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
