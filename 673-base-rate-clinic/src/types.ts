export type ScreenState = 'title' | 'playing' | 'gameover';

export type CasePhase =
  | 'tree'        // Step 1: Populate natural-frequency branches
  | 'posterior'   // Step 2: Compute P(Sick | Positive)
  | 'confirm'     // Step 3: Ready to run 2nd confirmatory test
  | 'confirmed';  // Step 4: Confirmatory test completed, certainty jump shown

export type HighlightGroup =
  | 'all'
  | 'sick'
  | 'healthy'
  | 'tp'
  | 'fn'
  | 'fp'
  | 'tn'
  | 'positives';

export type TreeField = 'sick' | 'healthy' | 'tp' | 'fn' | 'fp' | 'tn';

export interface TreeValues {
  sick: number;
  healthy: number;
  tp: number;
  fn: number;
  fp: number;
  tn: number;
}

export interface CaseDefinition {
  id: string;
  code: string;
  departmentId: string;
  title: string;
  conditionName: string;
  clinicalNote: string;
  population: 1000;
  prevalenceLabel: string;
  prevalencePct: number;       // e.g. 0.2 for 0.2%
  sensitivityPct: number;      // e.g. 100 for 100%
  specificityPct: number;      // e.g. 99 for 99%
  expected: TreeValues;        // Exact integer natural frequencies on 1,000 people
  posteriorPct: number;        // Exact P(Sick | +) in percent (1 decimal)
  confirmTestName: string;
  confirmSensitivityPct: number;
  confirmSpecificityPct: number;
  confirmPosteriorPct: number; // Posterior after 2nd independent test
  outbreakSeconds: number | null; // Non-null for Emergency Outbreak timed cases
}

export interface DepartmentDefinition {
  id: string;
  name: string;
  badge: string;
  description: string;
  starsRequired: number;
  accentColor: string;
  isOutbreak?: boolean;
}

export interface SaveData {
  schemaVersion: number;
  totalStars: number;
  bestScore: number;
  caseStars: Record<string, number>;
  lastCaseId: string;
}

export interface GameStateSnapshot {
  screen: ScreenState;
  phase: CasePhase;
  score: number;
  lives: number;
  totalStars: number;
  caseId: string;
  departmentId: string;
  timeRemaining: number | null;
  player: {
    caseIndex: number;
    mistakes: number;
    hintsUsed: number;
    highlight: HighlightGroup;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  loadCase(caseId: string): void;
  autoFillTree(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
