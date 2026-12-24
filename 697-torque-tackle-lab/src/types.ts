export type Discipline = 'pulley' | 'lever' | 'gears' | 'hydraulic';

export type LeverClass = 1 | 2 | 3;
export type GearDirection = 'CW' | 'CCW';

export interface PulleyConfig {
  targetWeightLbs: number;
  maxEffortLbs: number;
  initialStrands: number;
  initialEffortLbs: number;
}

export interface LeverConfig {
  targetWeightLbs: number;
  maxEffortLbs: number;
  requiredClass: LeverClass;
  requiredMinMA?: number;
  requiredMaxMA?: number;
  initialFulcrum: number; // notch 1..9
  initialLoad: number;    // notch 1..9
  initialEffort: number;  // notch 1..9
  initialEffortLbs: number;
}

export interface GearConfig {
  inputTeeth: number;
  inputRpm: number;
  inputDir: GearDirection;
  targetRpm: number;
  targetDir: GearDirection;
  availableTeeth: number[];
  driverPeg: { col: number; row: number };
  outputPeg: { col: number; row: number };
  presetGears?: Array<{ col: number; row: number; teeth: number }>;
}

export interface HydraulicConfig {
  targetWeightLbs: number;
  maxEffortLbs: number;
  maxSafePsi: number;
  initialA1: number;
  initialA2: number;
  initialF1: number;
}

export interface ChallengeDef {
  id: string;
  index: number;
  discipline: Discipline;
  title: string;
  goalSummary: string;
  tip: string;
  formulaLabel: string;
  pulley?: PulleyConfig;
  lever?: LeverConfig;
  gears?: GearConfig;
  hydraulic?: HydraulicConfig;
}

export interface BlueprintDef {
  id: string;
  title: string;
  year: string;
  discipline: Discipline;
  unlockCount: number;
  specs: string;
  formula: string;
  description: string;
}

export interface TelemetryData {
  label1: string;
  val1: string;
  tone1?: 'normal' | 'good' | 'warn';
  label2: string;
  val2: string;
  tone2?: 'normal' | 'good' | 'warn';
  label3: string;
  val3: string;
  tone3?: 'normal' | 'good' | 'warn';
  formula: string;
}

export interface SaveData {
  schemaVersion: number;
  completedIds: string[];
  unlockedBlueprints: string[];
  currentChallengeIndex: number;
  score: number;
}

export interface RigTestResult {
  passed: boolean;
  jammed?: boolean;
  headline: string;
  detail: string;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    score: number;
    lives: number;
    challengeId: string;
    challengeIndex: number;
    discipline: Discipline;
    completedCount: number;
    unlockedBlueprints: number;
    jammed: boolean;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  selectChallenge(index: number): void;
  testRig(): void;
  resetRig(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
