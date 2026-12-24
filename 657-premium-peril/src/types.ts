export type TierId = 'bronze' | 'silver' | 'gold';
export type RiskLevel = 'low' | 'moderate' | 'high';
export type GamePhase =
  | 'title'
  | 'planning'
  | 'simulating'
  | 'micro_event'
  | 'year_summary'
  | 'gameover';

export interface InsuranceTier {
  id: TierId;
  name: string;
  tagline: string;
  annualPremium: number;
  monthlyPremium: number;
  deductible: number;
  copay: number;
  coinsuranceRate: number; // e.g., 0.30 for 30%
  oopMax: number;
  shieldFrame: number; // 0=bronze, 1=silver, 2=gold
  colorHex: string;
  colorInt: number;
}

export interface MicroEvent {
  id: string;
  title: string;
  description: string;
  cost: number;
  month: number; // 1..12
  tokenFrame: number; // 0..3 in event_tokens_4x1
}

export interface YearScenario {
  year: 1 | 2 | 3;
  name: string;
  subtitle: string;
  outlookHint: string;
  trueRisk: RiskLevel;
  routineVisits: number;
  routineBilled: number;
  majorEventTitle: string;
  majorEventMonth: number;
  majorClaimBilled: number;
  majorTokenFrame: number;
  microEvent: MicroEvent;
}

export interface YearBreakdown {
  year: 1 | 2 | 3;
  tierId: TierId;
  forecast: RiskLevel;
  forecastCorrect: boolean;
  annualPremium: number;
  savingsDeposited: number;
  discretionaryBuffer: number;
  interestEarned: number;
  totalBilled: number;
  copaysPaid: number;
  deductiblePaid: number;
  coinsurancePaid: number;
  oopCappedAtMax: boolean;
  totalInsurerPaid: number;
  playerInsuranceOop: number;
  microEventCost: number;
  microEventPaidFromSavings: boolean;
  debtInterestPaid: number;
  totalAnnualCost: number; // Premium + OOP + Micro-event + Debt interest
  endingSavings: number;
  endingDebt: number;
  strainDelta: number;
  coverageGapTriggered: boolean;
}

export interface CounterfactualRow {
  label: string;
  isPlayer: boolean;
  totalPremiums: number;
  totalOop: number;
  totalCost: number;
  endingSavings: number;
  peakDebt: number;
}

export interface GameStateSnapshot {
  screen: 'title' | 'playing' | 'gameover';
  phase: GamePhase;
  year: 1 | 2 | 3;
  selectedTier: TierId;
  maxAllowedTier: TierId;
  allocPct: number;
  forecast: RiskLevel;
  savings: number;
  debt: number;
  strain: number; // 0..100
  score: number;
  lives: number;
  player: {
    tier: TierId;
    savings: number;
    debt: number;
    strain: number;
  };
  history: YearBreakdown[];
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  selectTier(tier: TierId): void;
  setAllocation(pct: number): void;
  setForecast(risk: RiskLevel): void;
  simulateYear(): void;
  resolveMicroEvent(useSavings: boolean): void;
  nextYear(): void;
  restart(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
