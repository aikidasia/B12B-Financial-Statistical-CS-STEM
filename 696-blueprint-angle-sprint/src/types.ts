export type GameScreen = 'title' | 'playing' | 'gameover';

export type PuzzleCategory =
  | 'special_right'
  | 'pythagorean'
  | 'parallel_lines'
  | 'circle_theorems'
  | 'coord_circle';

export interface Point2D {
  x: number;
  y: number;
}

export interface TargetNode {
  id: string;
  /** Normalized diagram coordinates in [-1, 1] x [-1, 1] */
  x: number;
  y: number;
  /** Short prompt shown in the target callout / dock header */
  prompt: string;
  /** Exact correct answer string */
  answer: string;
  /** 4 answer choices (includes answer) */
  choices: string[];
  /** Theorem tag flashed when solved (e.g. "30-60-90 RATIO") */
  theorem: string;
  /** Optional prerequisite node ID that must be solved before this node unlocks */
  requires?: string;
  /** Solved state (mutated at runtime) */
  solved: boolean;
  /** Animation progress [0..1] after being solved */
  solveAnim: number;
  /** Animation progress [0..1] after being unlocked */
  unlockAnim: number;
}

// --- Diagram Geometry Definitions (normalized space: center (0,0), fit inside [-0.88, 0.88]) ---

export interface RightTriangleDiagram {
  kind: 'right_triangle';
  /** Vertices A (right angle), B (base right), C (top) */
  A: Point2D;
  B: Point2D;
  C: Point2D;
  /** Optional second shared-leg triangle vertex D (forms right triangle with A-C or B-C) */
  D?: Point2D;
  secondRightAt?: 'A' | 'C' | 'B';
  /** Known side labels placed along segments */
  sideLabels: Array<{
    from: Point2D;
    to: Point2D;
    text: string;
    offset?: number;
    nodeId?: string; // if tied to a TargetNode, shows "?" until solved
  }>;
  /** Known angle arcs */
  angleArcs: Array<{
    vertex: Point2D;
    p1: Point2D;
    p2: Point2D;
    label: string;
    isRight?: boolean;
    nodeId?: string;
  }>;
  /** Equal tick marks on congruent sides */
  ticks?: Array<{ from: Point2D; to: Point2D; count: number }>;
}

export interface ParallelLinesDiagram {
  kind: 'parallel_lines';
  /** Two parallel lines y = yTop, y = yBot from x = -0.82 to +0.82 */
  yTop: number;
  yBot: number;
  /** Transversal passes through top intersection and bottom intersection */
  topInt: Point2D;
  botInt: Point2D;
  /** Angle indicators at intersections (using start/end radians) */
  angles: Array<{
    center: Point2D;
    startRad: number;
    endRad: number;
    label: string;
    color?: 'cyan' | 'amber' | 'white';
    nodeId?: string;
  }>;
}

export interface CircleTheoremDiagram {
  kind: 'circle_theorem';
  center: Point2D;
  radius: number;
  /** Points on the circle by angle in radians */
  points: Record<string, number>;
  /** Chords or radii to draw */
  segments: Array<{
    from: 'O' | string;
    to: 'O' | string;
    dashed?: boolean;
    label?: string;
    nodeId?: string;
  }>;
  /** Highlighted arc or sector */
  sector?: {
    startRad: number;
    endRad: number;
    label?: string;
    nodeId?: string;
  };
  /** Angle arcs inside circle */
  angleArcs: Array<{
    vertex: 'O' | string;
    p1: 'O' | string;
    p2: 'O' | string;
    label: string;
    isRight?: boolean;
    nodeId?: string;
  }>;
  /** Optional subtitle badge inside diagram (e.g. "r = 6") */
  givenBadge?: string;
}

export interface CoordCircleDiagram {
  kind: 'coord_circle';
  /** Mathematical center (h, k) and radius r in grid units */
  h: number;
  k: number;
  r: number;
  /** Grid range [-gridMax, gridMax] */
  gridMax: number;
  /** Equation displayed at top of diagram */
  equation: string;
  /** Node IDs for center & radius so renderer highlights them when solved */
  centerNodeId: string;
  radiusNodeId: string;
}

export type DiagramData =
  | RightTriangleDiagram
  | ParallelLinesDiagram
  | CircleTheoremDiagram
  | CoordCircleDiagram;

export interface Puzzle {
  id: string;
  category: PuzzleCategory;
  categoryLabel: string;
  title: string;
  diagram: DiagramData;
  nodes: TargetNode[];
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'diamond' | 'square' | 'line';
  rotation: number;
  vRot: number;
}

export interface ChainBeam {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  progress: number;
  duration: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface SavedRecords {
  schemaVersion: number;
  bestScore: number;
  bestCombo: number;
  totalSolved: number;
}

export interface GameStateSnapshot {
  screen: GameScreen;
  score: number;
  combo: number;
  maxCombo: number;
  timeLeft: number;
  solvedCount: number;
  correctClicks: number;
  wrongClicks: number;
  accuracy: number;
  activePuzzleId: string | null;
  activeCategory: PuzzleCategory | null;
  activeNodeId: string | null;
  bestScore: number;
  muted: boolean;
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  start(): void;
  restart(): void;
  answerChoice(index: number): boolean;
  solveActiveCorrectly(): boolean;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
