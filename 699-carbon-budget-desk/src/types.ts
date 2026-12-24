export type LeverId =
  | 'renewableSubsidies'
  | 'gridEfficiency'
  | 'reforestation'
  | 'transitElectrification'
  | 'methaneCapture';

export interface PolicyLevers {
  renewableSubsidies: number; // 0..100
  gridEfficiency: number; // 0..100
  reforestation: number; // 0..100
  transitElectrification: number; // 0..100
  methaneCapture: number; // 0..100
}

export interface LeverMeta {
  id: LeverId;
  label: string;
  shortLabel: string;
  unit: string;
  accent: string;
  summary: string;
  tradeoff: string;
}

export interface EnergyYearPoint {
  year: number;
  coal: number; // EJ/yr
  oil: number; // EJ/yr
  gas: number; // EJ/yr
  nuclearHydro: number; // EJ/yr
  renewables: number; // EJ/yr
  totalEnergy: number; // EJ/yr
  netEmissionsGt: number; // GtCO2/yr
  forestSinkGt: number; // GtCO2/yr (positive = drawdown)
  temperatureC: number; // °C above pre-industrial
  baselineTempC: number; // °C baseline reference
}

export type CrisisType = 'protest' | 'budget_cut' | 'wildfire';

export interface CrisisEvent {
  id: number;
  type: CrisisType;
  year: number;
  title: string;
  detail: string;
  severity: 'warn' | 'critical' | 'resolved' | 'positive';
}

export interface EvaluationSummary {
  victory: boolean;
  grade: 'S' | 'A' | 'B' | 'C' | 'F';
  headline: string;
  subtext: string;
  finalTemp2100: number;
  avgHouseholdCost: number;
  minBudget: number;
  totalCrises: number;
  cumulativeGtCO2: number;
  score: number;
}

export interface SimSnapshot {
  screen: 'title' | 'playing' | 'gameover';
  year: number; // 2020..2100 (fractional during live sim)
  running: boolean;
  speed: number; // years per second
  levers: PolicyLevers;
  series: EnergyYearPoint[]; // 2020..2100 (81 points)
  projectedTemp2100: number;
  currentTemp: number;
  householdCost: number; // $/month
  budgetReserve: number; // 0..100
  budgetDeltaPerYear: number;
  netEmissionsNow: number; // GtCO2/yr
  cumulativeGtCO2: number;
  storedForestCarbonGt: number;
  burnedForestCarbonGt: number;
  protestPressure: number; // 0..100
  wildfireRisk: number; // 0..100
  renewablesStalledYears: number; // >0 means Emergency Budget Cut stall active
  protestFlashTimer: number;
  wildfireFlashTimer: number;
  budgetFlashTimer: number;
  under2C: boolean;
  affordable: boolean;
  crisisCount: number;
  protestCount: number;
  budgetCutCount: number;
  wildfireCount: number;
  stabilityStreakYears: number;
  events: CrisisEvent[];
  evaluation: EvaluationSummary | null;
  score: number;
  lives: number;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    score: number;
    lives: number;
    player: {
      year: number;
      projectedTemp2100: number;
      householdCost: number;
      budgetReserve: number;
      under2C: boolean;
    };
    levers: PolicyLevers;
    crisisCount: number;
    running: boolean;
    [key: string]: unknown;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  start(): void;
  reset(): void;
  setLever(id: LeverId, value: number): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
