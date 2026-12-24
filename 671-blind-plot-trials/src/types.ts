export type SunlightZone = 'sunny' | 'shaded';
export type SoilType = 'loam' | 'sandy';
export type AssignmentType = 'none' | 'bio' | 'control' | 'placebo';
export type BlockId = 'none' | 'A' | 'B' | 'C';

export type GameScreen = 'title' | 'playing' | 'festival';
export type LevelPhase = 'diagnose' | 'setup' | 'running' | 'results';

export type ToolMode = 'bio' | 'control' | 'placebo' | 'blockA' | 'blockB' | 'blockC';

export interface PlotState {
  id: number;
  row: number;
  col: number;
  sunlight: SunlightZone;
  soil: SoilType;
  assignment: AssignmentType;
  block: BlockId;
  blindCode: string;
  growth: number;        // 0..1
  yieldKg: number;       // simulated crop yield
  frozen: boolean;
  frostExposure: number; // 0..1
  harvested: boolean;
  mutantName: string;
}

export interface DiagnosticChoice {
  id: string;
  text: string;
  correct: boolean;
  feedback: string;
}

export interface FrostWaveDef {
  startTime: number; // seconds into trial
  duration: number;  // seconds active
  targetRow: number; // row index 0..2
}

export interface LevelConfig {
  index: number;
  shortTitle: string;
  title: string;
  conceptTag: string;
  rows: number;
  cols: number;
  hasDiagnoseStep: boolean;
  naiveClaim: string;
  diagnosePrompt: string;
  choices: DiagnosticChoice[];
  requiresPlacebo: boolean;
  requiresBlinding: boolean;
  requiresBlocking: boolean;
  minReplicatesPerGroup: number;
  hasFrost: boolean;
  trialDuration: number; // seconds
  frostWaves: FrostWaveDef[];
  setupHint: string;
  plotLayout: Array<{
    row: number;
    col: number;
    sunlight: SunlightZone;
    soil: SoilType;
    initialAssignment: AssignmentType;
  }>;
}

export interface HeaterState {
  row: number;
  activeRemaining: number;   // seconds
  cooldownRemaining: number; // seconds
}

export interface TrialResult {
  valid: boolean;
  bioMean: number;
  controlMean: number;
  diffKg: number;
  pValue: number;
  frozenCount: number;
  verdictTitle: string;
  verdictReason: string;
  checks: {
    randomizedOrBalanced: boolean;
    placeboUsed: boolean;
    blinded: boolean;
    blocksHomogeneous: boolean;
    replicated: boolean;
    frostSurvived: boolean;
  };
}

export interface GameSnapshot {
  screen: GameScreen;
  levelIndex: number;
  phase: LevelPhase;
  score: number;
  lives: number;
  harvestedCount: number;
  totalFestivalPlants: number;
  blindEnabled: boolean;
  trialProgress: number;
  player: {
    activeTool: ToolMode;
    levelCleared: number;
  };
}

export interface GameHandle {
  state: GameSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  selectDiagnostic(choiceId: string): void;
  randomizePlots(): void;
  toggleBlind(): void;
  autoBlock(): void;
  runTrial(): void;
  activateHeater(row: number): void;
  nextLevel(): void;
  enterFestival(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
