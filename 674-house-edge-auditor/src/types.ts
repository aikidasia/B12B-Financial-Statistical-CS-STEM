export type CaseId = 'spinner' | 'raffle' | 'warranty';

export type Verdict = 'fair' | 'player' | 'house';

export type ScreenMode = 'title' | 'playing' | 'gameover';

export type SimSpeed = 1 | 10 | 100 | 500;

export interface OutcomeDef {
  id: string;
  label: string;
  grossPayout: number;
  netPayoff: number;
  probability: number;
  color: string;
  shortLabel: string;
}

export interface AuditCaseDef {
  id: CaseId;
  title: string;
  subtitle: string;
  badgeText: string;
  iconPath: string;
  costLabel: string;
  ticketCost: number;
  description: string;
  outcomes: OutcomeDef[];
  /** Optional Phase 2 outcomes triggered at shiftAtTrial (e.g. Rigged Spinner hidden weight) */
  shiftAtTrial?: number;
  shiftedOutcomes?: OutcomeDef[];
  shiftAlertTitle?: string;
  shiftAlertDetail?: string;
}

export interface CaseAuditState {
  caseId: CaseId;
  phase: 1 | 2;
  /** User-entered products per outcome id */
  rowInputs: Record<string, string>;
  /** User-entered total EV */
  evInput: string;
  /** User-selected verdict */
  selectedVerdict: Verdict | null;
  /** Whether Phase 1 EV calculation has been verified exact */
  phase1Verified: boolean;
  /** Whether Phase 2 EV calculation has been verified exact (for rigged spinner) */
  phase2Verified: boolean;
  /** Recorded predicted EV for phase 1 */
  predictedEvPhase1: number | null;
  /** Recorded predicted EV for phase 2 */
  predictedEvPhase2: number | null;
  /** Simulation state */
  trialsRun: number;
  maxTrials: number;
  totalNetProfit: number;
  phase2TrialsRun: number;
  phase2NetProfit: number;
  /** Running average profit per trial recorded for convergence curve */
  avgHistory: number[];
  /** Post-shift running average (from trial 501 onward) for clear Phase 2 convergence */
  phase2AvgHistory: number[];
  /** Counts per outcome id */
  outcomeCounts: Record<string, number>;
  /** Last drawn outcome */
  lastOutcomeId: string | null;
  lastNetDelta: number;
  /** Whether the hidden weight shift has triggered */
  weightShifted: boolean;
  /** Whether the alert banner is currently demanding recalculation */
  awaitingRecalc: boolean;
  /** Whether the full 1,000-trial audit is certified complete */
  auditPassed: boolean;
  /** Hint revealed */
  showHint: boolean;
}

export interface GameStateSnapshot {
  screen: ScreenMode;
  score: number;
  lives: number;
  activeCaseId: CaseId;
  completedCases: CaseId[];
  simRunning: boolean;
  simSpeed: SimSpeed;
  trialsRun: number;
  weightShifted: boolean;
  awaitingRecalc: boolean;
  phase1Verified: boolean;
  phase2Verified: boolean;
  muted: boolean;
  player: {
    rank: string;
    exactCalculations: number;
    auditsCertified: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  selectCase(id: CaseId): void;
  startAudit(): void;
  autoFillCurrent(): void;
  submitPrediction(): boolean;
  setSpeed(speed: SimSpeed): void;
  toggleSim(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
