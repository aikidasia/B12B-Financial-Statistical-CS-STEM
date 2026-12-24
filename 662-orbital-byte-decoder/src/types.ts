export type ScreenState = 'title' | 'playing' | 'gameover';

export type MissionMode = 'SENSOR' | 'HEX_ASCII' | 'RGB_BADGE';

export type StepFlavor = 'decimal' | 'hex' | 'ascii_hex' | 'ascii_char' | 'rgb_r' | 'rgb_g' | 'rgb_b';

export interface DecodeStep {
  flavor: StepFlavor;
  targetByte: number; // 0..255
  promptLabel: string;
  targetDisplay: string;
  hintFormula: string;
  /** For ASCII missions: the decoded character contributed to the message */
  asciiChar?: string;
  /** For RGB missions: the full 6-digit target hex color & pixel pattern index */
  rgbColorHex?: string;
  rgbChannel?: 'R' | 'G' | 'B';
  rgbPixelIndices?: number[];
}

export interface Mission {
  id: number;
  code: string;
  title: string;
  mode: MissionMode;
  brief: string;
  badgeName?: string;
  /** 25-cell 5x5 pixel mask (0 = off, 1 = color A, 2 = color B, 3 = color C) */
  badgeMask?: number[];
  steps: DecodeStep[];
}

export interface LogEntry {
  id: number;
  timestamp: string;
  tag: string;
  binary: string;
  hex: string;
  decoded: string;
  tone: 'success' | 'info' | 'warn';
}

export interface SaveData {
  highScore: number;
  bestMission: number;
  totalDecoded: number;
}

export interface GameStateSnapshot {
  screen: ScreenState;
  score: number;
  highScore: number;
  lives: number; // mapped from power % (0..100) for standard contract compatibility
  power: number; // 0..100
  streak: number;
  bestStreak: number;
  missionIndex: number;
  missionCode: string;
  missionMode: MissionMode;
  stepIndex: number;
  totalSteps: number;
  currentByte: number;
  targetByte: number;
  decodedCount: number;
  muted: boolean;
  cheatSheetOpen: boolean;
  player: {
    x: number;
    y: number;
    power: number;
    currentByte: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  setBits(byteValue: number): void;
  submit(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
