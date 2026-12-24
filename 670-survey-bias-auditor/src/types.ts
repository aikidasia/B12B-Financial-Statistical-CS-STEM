export type SamplingMethod = 'simple_random' | 'stratified' | 'convenience' | 'voluntary';

export type AuditVerdict = 'approve' | 'switch_random' | 'switch_stratified';

export type ScreenState = 'title' | 'playing' | 'headline' | 'gameover';

export interface StratumDef {
  id: 'A' | 'B' | 'C';
  name: string;
  colorHex: string;
  colorInt: number;
  /** Exact number of dots out of 120 in this stratum */
  count: number;
  /** True support probability (0..1) inside this stratum */
  supportRate: number;
}

export interface PopulationDot {
  index: number;
  col: number;
  row: number;
  stratumId: 'A' | 'B' | 'C';
  colorInt: number;
  supports: boolean;
  /** True if located in the spatial convenience hotspot */
  inHotspot: boolean;
  /** Weight for voluntary call-in / online opt-in self-selection */
  vocalWeight: number;
}

export interface DrawResult {
  method: SamplingMethod;
  label: string;
  selectedIndices: number[];
  sampleSize: number;
  sampleSupportPct: number;
  trueSupportPct: number;
  errorPct: number; // sample - true
  absErrorPct: number;
  stratumCounts: Record<'A' | 'B' | 'C', number>;
}

export interface PhraseOption {
  text: string;
  tone: 'biased' | 'slanted' | 'neutral';
  biasTag: string;
}

export interface QuestionSegment {
  /** Static text or editable loaded phrase */
  kind: 'static' | 'editable';
  text?: string;
  id?: string;
  reason?: string;
  options?: PhraseOption[];
}

export interface SurveyCase {
  id: number;
  title: string;
  agency: string;
  editionLabel: string;
  timeLimitSec: number;
  proposedMethod: SamplingMethod;
  proposedLabel: string;
  proposedDetail: string;
  /** True if proposed sampling method is unbiased (e.g. Stratified or Simple Random) */
  proposedIsValid: boolean;
  /** Preferred unbiased method for bonus precision */
  preferredMethod: 'simple_random' | 'stratified';
  strata: [StratumDef, StratumDef, StratumDef];
  /** Hotspot rectangle in grid coords (col0..col1, row0..row1) for convenience sampling */
  hotspotRect: { col0: number; row0: number; col1: number; row1: number; label: string };
  questionSegments: QuestionSegment[];
  balancedHeadline: string;
  balancedDeck: string;
  skewedHeadline: string;
  skewedDeck: string;
  retractionReasonSampling: string;
  retractionReasonQuestion: string;
}

export interface CaseOutcome {
  caseId: number;
  title: string;
  passed: boolean;
  samplingCorrect: boolean;
  questionNeutral: boolean;
  timedOut: boolean;
  scoreEarned: number;
  reputationDelta: number;
  headline: string;
  deck: string;
  diagnostic: string;
}

export interface GameStateSnapshot {
  screen: ScreenState;
  score: number;
  lives: number;
  reputation: number;
  probation: boolean;
  caseIndex: number;
  totalCases: number;
  timeRemaining: number;
  neutralityPct: number;
  selectedVerdict: AuditVerdict | null;
  drawsRun: number;
  casesPassed: number;
  player: {
    role: string;
    reputation: number;
    probation: boolean;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
