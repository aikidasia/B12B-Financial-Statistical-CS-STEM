export type GameScreen = 'title' | 'playing' | 'gameover';
export type SimMode = 'build' | 'sim' | 'collapse' | 'victory';
export type ToolMode = 'road' | 'strut' | 'erase';
export type MemberType = 'road' | 'strut';
export type TruckSpriteKey = 'truck_light' | 'truck_medium' | 'truck_heavy';

export interface Node2D {
  id: number;
  x: number; // meters, 0 = left cliff abutment edge
  y: number; // meters, 0 = road deck level, positive = UP, negative = DOWN
  anchor: boolean;
  label?: string;
}

export interface Member {
  id: number;
  a: number; // node id
  b: number; // node id
  type: MemberType;
  broken?: boolean;
}

export interface MemberForceResult {
  memberId: number;
  axialForce: number; // kN, positive = Tension, negative = Compression
  stressRatio: number; // |axialForce| / capacity (1.0 = 100% yield)
  capacity: number; // kN
  angleRad: number; // angle from node a to node b
  length: number;
}

export interface JointForceComponent {
  memberId: number;
  otherNodeId: number;
  angleDeg: number;
  cosTheta: number;
  sinTheta: number;
  axialForce: number; // kN (+ tension, - compression)
  fx: number; // kN
  fy: number; // kN
  stressRatio: number;
}

export interface JointEquilibriumInfo {
  nodeId: number;
  isAnchor: boolean;
  components: JointForceComponent[];
  extFx: number;
  extFy: number;
  reactFx: number;
  reactFy: number;
  sumFx: number;
  sumFy: number;
}

export interface TrussSolution {
  displacements: Map<number, { ux: number; uy: number }>;
  memberForces: Map<number, MemberForceResult>;
  jointInfo: Map<number, JointEquilibriumInfo>;
  maxStressRatio: number;
  mostStressedMemberId: number | null;
  reactions: Map<number, { rx: number; ry: number }>;
}

export interface TruckSpec {
  name: string;
  spriteKey: TruckSpriteKey;
  massTons: number; // metric tons (1 ton ~ 9.81 kN)
  widthMeters: number;
  heightMeters: number;
  axleOffsets: number[]; // relative to truck center X (meters)
  axleWeights: number[]; // fraction of total weight per axle (sums to 1)
  speedMps: number; // meters per second
}

export interface GhostMember {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  type: MemberType;
}

export interface LevelConfig {
  id: number;
  code: string;
  name: string;
  subtitle: string;
  spanMeters: number; // distance from left abutment (x=0) to right abutment (x=spanMeters)
  waterY: number; // negative meters below road deck
  budget: number; // USD
  truck: TruckSpec;
  anchors: Array<{ x: number; y: number; label?: string }>;
  pierX?: number; // optional central rock pier X coordinate
  pierTopY?: number;
  ghostGuide: GhostMember[];
}

export interface CollapseNode {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  anchor: boolean;
  splashed: boolean;
}

export interface DebrisBeam {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  length: number;
  type: MemberType;
  stressRatio: number;
  isTension: boolean;
  splashed: boolean;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface SplashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
}

export interface TruckState {
  x: number; // world X of truck center
  y: number; // world Y of wheel contact line
  vx: number;
  vy: number;
  angle: number; // radians, positive = CCW (nose up)
  omega: number;
  wheelSpin: number;
  falling: boolean;
  splashed: boolean;
}

export interface LevelProgress {
  cleared: boolean;
  bestCost: number;
  bestPeakStress: number;
  stars: number;
}

export interface SaveData {
  schemaVersion: number;
  unlockedLevel: number;
  currentLevelIndex: number;
  levels: Record<number, LevelProgress>;
}

export interface GameHandle {
  state: {
    screen: GameScreen;
    mode: SimMode;
    levelIndex: number;
    levelName: string;
    score: number;
    lives: number;
    cost: number;
    budget: number;
    peakStress: number;
    nodeCount: number;
    memberCount: number;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  loadGhostBridge(): void;
  runTest(): void;
  stopTest(): void;
  selectLevel(idx: number): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
