export type GateType = 'AND' | 'OR' | 'NOT' | 'XOR' | 'NAND';

export type PinKind = 'board_in' | 'board_out' | 'gate_in' | 'gate_out';

export interface PinRef {
  kind: PinKind;
  /** For board_in / board_out: index in level.inputs / level.outputs. For gate_in / gate_out: gate.id */
  nodeId: string;
  /** For gate_in: 0 or 1 (NOT has only 0). Otherwise 0. */
  pinIndex: number;
}

export interface PlacedGate {
  id: string;
  type: GateType;
  col: number;
  row: number;
}

export interface Wire {
  id: string;
  /** Always normalized so from is an output (board_in or gate_out) and to is an input (gate_in or board_out) */
  from: PinRef;
  to: PinRef;
}

export interface SignalSpec {
  id: string;
  shortLabel: string;
  name: string;
  icon: 'droplet' | 'rain' | 'temp' | 'humid' | 'sensor' | 'frost' | 'sun' | 'override' | 'pressure' | 'lock' | 'sprinkler' | 'vent' | 'alarm' | 'heater' | 'valve';
}

export interface LevelDef {
  id: number;
  title: string;
  subtitle: string;
  specFormula: string;
  hint: string;
  inputs: SignalSpec[];
  outputs: SignalSpec[];
  allowedGates: GateType[];
  evaluateExpected: (inputBits: number[]) => number[];
  parTimeSec: number;
  parWireUnits: number;
  gridCols: number;
  gridRows: number;
}

export interface TruthRowResult {
  inputs: number[];
  expected: number[];
  actual: number[];
  passed: boolean;
}

export interface WireValidationResult {
  ok: boolean;
  reason?: 'short_circuit' | 'input_to_input' | 'self_loop' | 'feedback_loop' | 'duplicate';
  message?: string;
  normalizedFrom?: PinRef;
  normalizedTo?: PinRef;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatingToast {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface LevelProgress {
  completed: boolean;
  bestStars: number;
  bestTimeSec: number | null;
  bestWireUnits: number | null;
}

export interface SaveData {
  schemaVersion: number;
  unlockedLevel: number;
  totalScore: number;
  levels: Record<number, LevelProgress>;
}

export type ToolMode = 'select' | 'erase' | GateType;

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    score: number;
    lives: number;
    level: number;
    levelTitle: string;
    gateCount: number;
    wireCount: number;
    wireLength: number;
    elapsedSec: number;
    verifying: boolean;
    passingRows: number;
    totalRows: number;
    muted: boolean;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  loadLevel(levelIndex: number): void;
  verify(): void;
  startGame(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
