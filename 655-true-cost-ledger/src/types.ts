export type ScenarioId = 'sedan' | 'suv' | 'home';
export type ChartMode = 'bars' | 'wave';
export type AuditPhase = 'configuring' | 'auditing' | 'event' | 'stamped' | 'summary';

export interface MaintenanceEvent {
  id: string;
  title: string;
  description: string;
  cost: number;
  triggerProgress: number; // 0.35 - 0.65 along payoff timeline
}

export interface OfferPreset {
  id: 'trap' | 'balanced' | 'smart';
  label: string;
  downPct: number;
  apr: number;
  termMonths: number;
  extraMonthly: number;
}

export interface LoanScenario {
  id: ScenarioId;
  shortLabel: string;
  title: string;
  category: 'AUTO LOAN' | 'MORTGAGE';
  imagePath: string;
  assetPrice: number;
  liquidCash: number;
  monthlyBudgetCap: number;
  recommendedBuffer: number;
  minDownPct: number;
  maxDownPct: number;
  minApr: number;
  maxApr: number;
  termOptions: number[];
  trapTermMonths: number;
  trapApr: number;
  trapDownPct: number;
  maxExtraMonthly: number;
  extraStep: number;
  presets: OfferPreset[];
  events: MaintenanceEvent[];
}

export interface AmortizationBucket {
  index: number;
  label: string;
  startMonth: number;
  endMonth: number;
  principal: number;
  extraPrincipal: number;
  interest: number;
  endingBalance: number;
  cumulativeInterest: number;
  cumulativePrincipal: number;
}

export interface AmortizationResult {
  loanAmount: number;
  downPayment: number;
  remainingEmergencyFund: number;
  scheduledMonthly: number;
  totalMonthlyPayment: number;
  totalInterest: number;
  trueTotalCost: number;
  payoffMonths: number;
  originalTermMonths: number;
  monthsSaved: number;
  trapTotalInterest: number;
  interestSavedVsTrap: number;
  withinBudget: boolean;
  budgetDelta: number; // positive = under budget, negative = over budget
  buckets: AmortizationBucket[];
}

export interface LoanInputs {
  downPct: number;
  apr: number;
  termMonths: number;
  extraMonthly: number;
}

export interface CompletedDealRecord {
  scenarioId: ScenarioId;
  interestSaved: number;
  trueTotalCost: number;
  monthsSaved: number;
  grade: string;
  remainingFund: number;
  usedCreditPenalty: boolean;
}

export interface GameStateSnapshot {
  screen: 'title' | 'playing' | 'gameover';
  score: number;
  lives: number;
  activeScenario: ScenarioId;
  phase: AuditPhase;
  chartMode: ChartMode;
  dealsCompleted: number;
  withinBudget: boolean;
  totalInterest: number;
  trueTotalCost: number;
  emergencyFund: number;
  auditProgress: number;
  player: {
    scenarioId: ScenarioId;
    downPct: number;
    apr: number;
    termMonths: number;
    extraMonthly: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  selectScenario(id: ScenarioId): void;
  triggerAudit(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
