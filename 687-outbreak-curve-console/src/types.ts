export type ScreenMode = 'title' | 'playing' | 'gameover';

export type InterventionId = 'vaccination' | 'ventilation' | 'testing' | 'masking';

export interface InterventionTier {
  level: number;
  label: string;
  costPerWeek: number; // in $k
  socialStrain: number; // 0..40 contribution
  betaMultiplier: number; // < 1 reduces transmission
  gammaMultiplier: number; // > 1 speeds recovery/isolation
  vaxPctPerWeek: number; // % of total N shifted S -> R per week
  summary: string;
}

export interface InterventionConfig {
  id: InterventionId;
  name: string;
  accentClass: string;
  tiers: InterventionTier[];
}

export interface EventShock {
  id: string;
  name: string;
  shortLabel: string;
  startWeek: number;
  durationWeeks: number;
  betaMultiplier: number; // e.g., 1.28 during school reopening
  importedCases?: number; // one-time cases added on start
  description: string;
}

export interface SimPoint {
  week: number; // 0..26
  S: number;
  I: number;
  R: number;
  icu: number;
  rt: number;
}

export interface ForecastPoint {
  week: number;
  I: number;
  icu: number;
}

export interface EndReport {
  outcome: 'contained' | 'survived' | 'collapsed';
  grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
  score: number;
  title: string;
  summary: string;
  peakIcu: number;
  overloadWeeks: number;
  finalPanic: number;
  totalInfectedPct: number;
  finalImmunePct: number;
  finalBudget: number;
}

export interface SimSnapshot {
  screen: ScreenMode;
  week: number;
  totalWeeks: number;
  population: number;
  S: number;
  I: number;
  R: number;
  icu: number;
  icuCapacity: number;
  rt: number;
  r0Effective: number;
  betaEff: number;
  gammaEff: number;
  herdThresholdPct: number;
  budget: number; // $k
  weeklyStipend: number; // $k (reduced when rolling restrictions active)
  weeklySpend: number; // $k
  rollingRestrictions: boolean;
  panic: number; // 0..100
  socialStrain: number; // 0..100
  peakIcu: number;
  overloadWeeks: number;
  cumulativeInfected: number;
  interventions: Record<InterventionId, number>;
  activeShocks: EventShock[];
  upcomingShock: EventShock | null;
  history: SimPoint[];
  forecast: ForecastPoint[];
  paused: boolean;
  speed: 1 | 2 | 4;
  score: number;
  endReport: EndReport | null;
}

export interface GameHandle {
  state: {
    screen: ScreenMode;
    score: number;
    lives: number;
    week: number;
    rt: number;
    icu: number;
    budget: number;
    panic: number;
    paused: boolean;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  stepWeek(): void;
  setIntervention(id: InterventionId, level: number): void;
  start(): void;
  reset(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
