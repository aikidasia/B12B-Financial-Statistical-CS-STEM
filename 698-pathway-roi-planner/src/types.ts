export type PathwayId = 'public_uni' | 'abroad' | 'vocational' | 'apprenticeship';

export type RiskLevel = 'safe' | 'caution' | 'high_risk';

export type ScreenState = 'title' | 'playing' | 'gameover';

export interface PathwayConfig {
  id: PathwayId;
  name: string;
  shortName: string;
  tagline: string;
  color: string;
  colorSoft: string;
  studyYears: number;
  tuitionPerYear: number;
  grantsPerYear: number;
  livingPerYear: number;
  studyIncomePerYear: number;
  startingSalary: number;
  salaryGrowthPct: number;
  loanAprPct: number;
  hasCertBonus: boolean;
  certBonusAmount: number;
  certBonusLabel: string;
}

export interface ScenarioSettings {
  stressTestPct: number; // 0, 15, or 20 (conservative earnings reduction %)
  inflationCrunch: boolean; // Years 5-6 +14% living & textbook crunch
  certBonusEnabled: boolean; // Year 5 certification contract bonus for vocational/apprenticeship
  housingTrimPct: number; // 0 - 20% living cost reduction
  textbookTrimPerYear: number; // $0 - $1800/yr study expense trim
  showAllCurves: boolean;
}

export interface YearSnapshot {
  year: number; // 1..10
  isStudyYear: boolean;
  grossIncome: number;
  tuitionOutflow: number;
  livingOutflow: number;
  debtService: number;
  annualNetCashFlow: number;
  debtBalance: number;
  cumulativeNetWorth: number;
  inflationHit: number;
  certBonusEarned: number;
}

export interface PathwayProjection {
  id: PathwayId;
  config: PathwayConfig;
  years: YearSnapshot[];
  year10NetWorth: number;
  npv: number; // Net Present Value at 4% discount rate
  peakDebt: number;
  breakEvenYear: number | null; // First year cumulativeNetWorth >= 0 (after or including year 1)
  dtiRatioPct: number; // Peak annual debt service / graduation gross income (%)
  riskLevel: RiskLevel;
  riskReasons: string[];
  hasNegativeTrendAlert: boolean;
  opportunityCost: number; // Difference vs best Year-10 Net Worth across all 4 pathways
}

export interface MilestoneStatus {
  stressTestSafe: boolean;
  fastBreakEven: boolean;
  inflationResilient: boolean;
  completedCount: number;
  readinessScore: number; // 0..100
}

export interface GameRuntimeState {
  screen: ScreenState;
  score: number;
  lives: number;
  player: {
    activePathway: PathwayId;
    selectedYear: number;
  };
  activePathway: PathwayId;
  breakEvenYear: number | null;
  dtiRatioPct: number;
  riskLevel: RiskLevel;
  stressTestPct: number;
  year10NetWorth: number;
  npv: number;
  milestonesCompleted: number;
  muted: boolean;
}

export interface GameHandle {
  state: GameRuntimeState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  selectPathway(id: PathwayId): void;
  setStressTest(pct: number): void;
  resetDefaults(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
