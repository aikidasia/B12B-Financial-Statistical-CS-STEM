export type ScreenType = 'title' | 'playing' | 'gameover';

export type GamePhase =
  | 'title'
  | 'allocate'
  | 'simulating'
  | 'surprise'
  | 'month_summary'
  | 'victory'
  | 'overdraft';

export interface DeductionItem {
  label: string;
  amount: number;
  pctLabel: string;
}

export interface PaycheckData {
  grossPay: number;
  deductions: DeductionItem[];
  totalDeductions: number;
  netPay: number;
}

export interface CommitmentChoice {
  id: string;
  label: string;
  cost: number;
  note: string;
  isSaver?: boolean;
}

export interface CommitmentCategory {
  key: 'housing' | 'transit' | 'subscriptions';
  title: string;
  bucket: 'needs' | 'wants';
  choices: [CommitmentChoice, CommitmentChoice];
}

export interface CommitmentsState {
  housing: string;
  transit: string;
  subscriptions: string;
}

export interface Allocation {
  needs: number;
  wants: number;
  savings: number;
}

export interface SurpriseBill {
  id: string;
  month: number;
  day: number;
  title: string;
  description: string;
  baseCost: number;
  discountKey?: keyof CommitmentsState;
  discountChoiceId?: string;
  discountedCost?: number;
  discountNote?: string;
}

export interface LedgerEntry {
  id: string;
  day: number;
  label: string;
  amount: number;
  kind: 'income' | 'fixed' | 'variable' | 'savings' | 'surprise';
}

export interface MonthRecord {
  month: number;
  saved: number;
  surprisePaid: number;
  endedChecking: number;
  endedSavings: number;
}

export type SurpriseResolution = 'buffer' | 'wants_cut' | 'split' | 'overdraft';

export interface ActiveSurprise {
  bill: SurpriseBill;
  actualCost: number;
  discountApplied: boolean;
}

export interface GameStateSnapshot {
  screen: ScreenType;
  phase: GamePhase;
  score: number;
  lives: number;
  month: number;
  totalMonths: number;
  simDay: number;
  checking: number;
  savings: number;
  savingsGoal: number;
  overdraftCount: number;
  allocation: Allocation;
  commitments: CommitmentsState;
  fixedNeeds: number;
  minGroceries: number;
  minNeedsTotal: number;
  fixedWants: number;
  remainingToAllocate: number;
  ledger: LedgerEntry[];
  activeSurprise: ActiveSurprise | null;
  history: MonthRecord[];
  unlockedMilestones: number[];
  lastMonthSaved: number;
  overdraftShortfall: number;
  overdraftCause: string;
  player: {
    month: number;
    savings: number;
    checking: number;
    phase: GamePhase;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  snap503020(): void;
  runMonth(): void;
  resolveSurprise(method: SurpriseResolution): void;
  nextMonth(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
