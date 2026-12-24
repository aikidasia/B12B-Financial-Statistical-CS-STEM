export type ParamKey = 'ax' | 'wx' | 'phix' | 'cx' | 'ay' | 'wy' | 'phiy' | 'cy';

export interface ParametricParams {
  ax: number;
  wx: number;
  phix: number;
  cx: number;
  ay: number;
  wy: number;
  phiy: number;
  cy: number;
}

export interface WindGust {
  startT: number;
  endT: number;
  dx: number;
  dy: number;
  label: string;
}

export interface Checkpoint {
  id: string;
  x: number;
  y: number;
  radius: number;
  targetDrone: 'A' | 'B' | 'ANY';
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  hint: string;
  duration: number;
  collisionRadius: number;
  droneA: ParametricParams;
  droneBInitial: ParametricParams;
  editableA: ParamKey[];
  editableB: ParamKey[];
  checkpoints: Checkpoint[];
  windGusts: WindGust[];
  minSafeCrossings: number;
  parScore: number;
}

export interface SamplePoint {
  t: number;
  x: number;
  y: number;
}

export interface CrossingPoint {
  id: string;
  x: number;
  y: number;
  tA: number;
  tB: number;
  deltaT: number;
  isCollision: boolean;
}

export interface CollisionEvent {
  t: number;
  x: number;
  y: number;
  dist: number;
}

export interface CheckpointResult {
  hit: boolean;
  hitT: number | null;
  hitBy: 'A' | 'B' | null;
}

export interface SimulationAnalysis {
  samplesA: SamplePoint[];
  samplesB: SamplePoint[];
  crossings: CrossingPoint[];
  collisions: CollisionEvent[];
  checkpointHits: Record<string, CheckpointResult>;
  checkpointsHitCount: number;
  checkpointsTotal: number;
  safeCrossingsCount: number;
  totalSeparationSec: number;
  multiplier: number;
  projectedScore: number;
  isReadyToPass: boolean;
}

export interface SaveData {
  schemaVersion: number;
  highScore: number;
  unlockedLevel: number;
  levelBestScores: Record<number, number>;
  levelStars: Record<number, number>;
  muted: boolean;
}

export type GameScreen = 'title' | 'playing' | 'gameover';

export interface GameHandle {
  state: {
    screen: GameScreen;
    mode: 'scrub' | 'show' | 'result';
    score: number;
    highScore: number;
    lives: number;
    levelIndex: number;
    levelName: string;
    t: number;
    duration: number;
    isPlaying: boolean;
    checkpointsHit: number;
    checkpointsTotal: number;
    safeCrossings: number;
    collisions: number;
    multiplier: number;
    player: { x: number; y: number };
    droneA: { x: number; y: number };
    droneB: { x: number; y: number };
    [key: string]: unknown;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  setLevel(index: number): void;
  setTime(t: number): void;
  launchShow(): void;
  setParam(drone: 'A' | 'B', key: ParamKey, value: number): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
