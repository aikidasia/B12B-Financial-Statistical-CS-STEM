export type StrategyId = 'minimum' | 'snowball' | 'avalanche' | 'custom';

export interface CreditCard {
  id: string;
  name: string;
  tag: string;
  accent: string;
  initialBalance: number;
  balance: number;
  limit: number;
  initialApr: number;
  apr: number;
  lastInterest: number;
  lastPayment: number;
  totalInterestPaid: number;
  totalPrincipalPaid: number;
  hiked: boolean;
  paidOffMonth: number | null;
}

export interface AprHikeEvent {
  month: number;
  cardId: string;
  cardName: string;
  oldApr: number;
  newApr: number;
  deltaApr: number;
  extraMonthlyInterest: number;
  active: boolean;
}

export interface HistoryPoint {
  month: number;
  totalBalance: number;
  cumulativeInterest: number;
  creditScore: number;
  utilization: number;
}

export interface PayoffProjection {
  monthsRemaining: number;
  isDebtTrap: boolean;
  projectedExtraInterest: number;
}

export interface SimState {
  screen: 'title' | 'playing' | 'gameover';
  month: number;
  running: boolean;
  speed: 1 | 3 | 6;
  strategy: StrategyId;
  extraBudget: number;
  cards: CreditCard[];
  creditScore: number;
  prevCreditScore: number;
  utilization: number;
  totalLimit: number;
  totalInitialDebt: number;
  totalBalance: number;
  totalInterestPaid: number;
  totalPrincipalPaid: number;
  monthlyInterestBurn: number;
  monthlyTotalPayment: number;
  onTimeStreak: number;
  history: HistoryPoint[];
  projection: PayoffProjection;
  activeHike: AprHikeEvent | null;
  hikesTriggered: number;
  minBaselineInterest: number;
  score: number;
  lives: number;
  advisorGrade: string;
  lastEventMessage: string;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    score: number;
    lives: number;
    player: {
      month: number;
      strategy: StrategyId;
      extraBudget: number;
      creditScore: number;
      utilization: number;
      totalBalance: number;
      totalInterestPaid: number;
      cardsPaid: number;
    };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  start(): void;
  reset(): void;
  stepMonth(): void;
  setStrategy(strategy: StrategyId): void;
  setExtraBudget(amount: number): void;
  payFullStatement(): void;
  triggerHike(): boolean;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
