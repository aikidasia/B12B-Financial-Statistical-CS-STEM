export type GamePhase =
  | 'title'
  | 'dijkstra'
  | 'dijkstra_fly'
  | 'euler_check'
  | 'euler_trace'
  | 'level_complete'
  | 'signal_loss'
  | 'campaign_complete';

export interface NodeDef {
  id: string;
  label: string;
  name: string;
  /** Normalized map X in [0.12, 0.88] */
  x: number;
  /** Normalized map Y in [0.18, 0.82] */
  y: number;
  isHub?: boolean;
  isTarget?: boolean;
}

export interface EdgeDef {
  id: string;
  from: string;
  to: string;
  weight: number;
  /** If > 0, this edge is blocked by a crosswind costing this much battery to clear */
  crosswindCost?: number;
}

export interface LevelDef {
  id: number;
  name: string;
  subtitle: string;
  startBattery: number;
  nodes: NodeDef[];
  edges: EdgeDef[];
}

export interface FrontierEntry {
  nodeId: string;
  distance: number;
  parentNodeId: string;
  parentEdgeId: string;
}

export interface FrontierState {
  /** Tentative shortest distance to every currently reachable unsettled node */
  entries: Map<string, FrontierEntry>;
  /** Minimum tentative distance across all frontier nodes (Infinity if none) */
  minDistance: number;
  /** All frontier node IDs tied for minDistance */
  optimalFrontierIds: Set<string>;
}

export interface EulerAnalysis {
  degrees: Map<string, number>;
  oddNodeIds: string[];
  isPossible: boolean;
  isCircuit: boolean;
}

export interface ModalStat {
  label: string;
  value: string;
}

export interface GameStateSnapshot {
  screen: 'title' | 'playing' | 'gameover';
  phase: GamePhase;
  levelIndex: number;
  levelName: string;
  score: number;
  battery: number;
  lives: number;
  settledCount: number;
  totalNodes: number;
  crossedCount: number;
  totalEdges: number;
  oddDegreeCount: number;
  player: {
    x: number;
    y: number;
    nodeId: string;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  startLevel(index: number): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
