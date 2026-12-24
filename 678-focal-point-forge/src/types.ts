export type ConicKind = 'ellipse' | 'parabola' | 'hyperbola';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ConicParams {
  kind: ConicKind;
  h: number;      // Center X (ellipse/hyperbola) or Vertex X (parabola)
  k: number;      // Center Y (ellipse/hyperbola) or Vertex Y (parabola)
  a: number;      // Semi-major (ellipse) or transverse semi-axis (hyperbola)
  b: number;      // Semi-minor (ellipse) or conjugate semi-axis (hyperbola)
  p: number;      // Focal distance (parabola, > 0)
  angle: number;  // Orientation in degrees [-180, 180]
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  kind: ConicKind;
  goalText: string;
  hintText: string;
  transmitter: Vec2;       // Signal source or probe launcher
  receiver: Vec2;          // Target focal point / beacon
  gravityAnchor?: Vec2;    // Hyperbola near-focus gravity well (F1 target)
  incomingAngleDeg?: number; // Parabola incoming parallel ray direction (angle rays travel FROM, i.e., dish should face this angle)
  initialParams: ConicParams;
  solutionParams: ConicParams;
  driftRate: number;       // Units per second foci drift apart
  driftDelay: number;      // Seconds after level start before drift begins
  tolerance: number;       // World units tolerance for exact convergence
}

export interface RayPath {
  points: Vec2[];
  hitTarget: boolean;
  minDistToTarget: number;
  bouncePoint?: Vec2;
  isProbe?: boolean;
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

export interface ResonanceRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface GameStateSnapshot {
  screen: 'title' | 'playing' | 'level_clear' | 'gameover';
  score: number;
  bestScore: number;
  lives: number;
  levelIndex: number;
  levelId: number;
  conicKind: ConicKind;
  alignmentPct: number;
  attempts: number;
  firstTryCount: number;
  drifting: boolean;
  resonanceActive: boolean;
  player: {
    x: number;
    y: number;
    h: number;
    k: number;
    a: number;
    b: number;
    p: number;
    angle: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  launch(): void;
  selectLevel(index: number): void;
  setParams(partial: Partial<ConicParams>): void;
  snapToSolution(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
