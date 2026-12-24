export interface Mat2 {
  a: number;
  b: number;
  c: number;
  d: number;
}

export type GameScreen = 'title' | 'playing' | 'gameover';
export type GameMode = 'challenges' | 'sandbox';
export type EditMode = 'single' | 'compose';
export type ComposeOrder = 'AB' | 'BA';
export type ActiveSlot = 'A' | 'B';

export interface ChallengeDef {
  id: number;
  title: string;
  description: string;
  hint: string;
  target: Mat2;
  editMode: EditMode;
  initialM?: Mat2;
  initialA?: Mat2;
  initialB?: Mat2;
  initialOrder?: ComposeOrder;
  tolerance: number;
  points: number;
}

export interface SaveData {
  schemaVersion: number;
  completedIds: number[];
  score: number;
  currentChallengeIdx: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface GameHandle {
  state: {
    screen: GameScreen;
    mode: GameMode;
    editMode: EditMode;
    composeOrder: ComposeOrder;
    score: number;
    lives: number;
    challengeIndex: number;
    completedCount: number;
    matchAccuracy: number;
    determinant: number;
    matrix: Mat2;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  setMatrix(m: Mat2): void;
  swapOrder(): void;
  startBench(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
