export type Direction = 'E' | 'S' | 'W' | 'N';

export type TileKind = 'floor' | 'pad' | 'hazard' | 'wall' | 'void';

export type FlowNodeType = 'start' | 'process' | 'decision' | 'end';

export interface PatchOption {
  id: string;
  label: string;
  /** Semantic value used by the interpreter (e.g. '<', '<=', '>', '0', '1', '2', 'turnLeft', 'turnRight', etc.) */
  value: string;
}

export interface FlowNode {
  id: string;
  type: FlowNodeType;
  /** Center X in flowchart SVG coordinates (0..520) */
  x: number;
  /** Center Y in flowchart SVG coordinates (0..420) */
  y: number;
  /** Display label template; `{patch}` is replaced by the active patch label when patchable */
  label: string;
  /** Optional subtitle/action tag */
  sublabel?: string;
  /** Interpreter operation descriptor */
  op:
    | { kind: 'start' }
    | { kind: 'init'; vars: Record<string, number> }
    | { kind: 'compare'; leftVar: string; rightVarOrNum: string | number; defaultOp: string }
    | { kind: 'move'; steps?: number }
    | { kind: 'turn'; defaultAction: 'turnLeft' | 'turnRight' | 'straight' }
    | { kind: 'loadCargo'; varName: string; delta: number }
    | { kind: 'pickupCrate'; varName: string }
    | { kind: 'increment'; varName: string; defaultDelta: number }
    | { kind: 'noop' }
    | { kind: 'end' };
  /** If defined, clicking this node cycles through patch options */
  patch?: {
    options: PatchOption[];
    initialIndex: number;
    correctValue: string;
    hint: string;
  };
}

export interface FlowEdge {
  from: string;
  to: string;
  branch?: 'true' | 'false';
  /** Optional custom polyline waypoints in SVG coordinates */
  points?: Array<[number, number]>;
  /** Label position override */
  labelPos?: [number, number];
  isLoopBack?: boolean;
}

export interface CrateDef {
  x: number;
  y: number;
}

export interface LevelDef {
  id: number;
  code: string;
  title: string;
  concept: string;
  briefing: string;
  gridCols: number;
  gridRows: number;
  tiles: TileKind[][];
  startPos: { x: number; y: number; dir: Direction };
  padPos: { x: number; y: number };
  crates?: CrateDef[];
  requiredCargo?: number;
  /** Max total loop iterations allowed before infinite-loop freeze */
  maxIterations: number;
  /** Which node ID is highlighted red if infinite loop triggers (falls back to current node) */
  loopHighlightNodeIds: string[];
  nodes: FlowNode[];
  edges: FlowEdge[];
  /** SVG viewBox dimensions for this flowchart */
  viewBox: { width: number; height: number };
  /** Variable keys to show in the Variable Watch table in order */
  watchVars: string[];
}

export type RunStatus =
  | 'ready'
  | 'running'
  | 'paused'
  | 'infinite_loop'
  | 'crashed'
  | 'short_stop'
  | 'missing_cargo'
  | 'victory';

export interface BotVisualState {
  x: number;
  y: number;
  dir: Direction;
  cargo: number;
  cratesCollected: string[];
}

export interface StepEvent {
  nodeId: string;
  previousNodeId: string | null;
  vars: Record<string, number>;
  changedVars: string[];
  iteration: number;
  stepCount: number;
  branchTaken?: 'true' | 'false';
  botAction?: 'move' | 'turn' | 'pickup' | 'load' | 'crash' | 'victory' | 'none';
  status: RunStatus;
  alertTitle?: string;
  alertMessage?: string;
  frozenNodeIds?: string[];
  bot: BotVisualState;
}

export interface GameProgressSave {
  schemaVersion: number;
  completedLevels: number[];
  currentLevelIndex: number;
  totalPatchesApplied: number;
}

export interface GameStateSnapshot {
  screen: 'title' | 'playing' | 'gameover';
  score: number;
  lives: number;
  levelId: number;
  levelTitle: string;
  status: RunStatus;
  currentNodeId: string;
  iteration: number;
  stepCount: number;
  vars: Record<string, number>;
  patches: Record<string, string>;
  completedLevels: number[];
  player: {
    x: number;
    y: number;
    dir: Direction;
    cargo: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  step(): void;
  run(): void;
  reset(): void;
  loadLevel(index: number): void;
  patchNode(nodeId: string, value?: string): void;
  startGame(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
