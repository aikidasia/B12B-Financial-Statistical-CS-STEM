export type AssetKey = 'cash' | 'singleStock' | 'bonds' | 'indexFund';

export type WeatherRegime =
  | 'calm'
  | 'bull'
  | 'inflation'
  | 'rate_shock'
  | 'crash';

export type LifeStageId = 'age25' | 'age60';

export type ScreenState = 'title' | 'playing' | 'storm' | 'gameover';

export type StormDecisionType = 'panic_sell' | 'ride_out' | 'rebalance';

export interface Allocation {
  cash: number;
  singleStock: number;
  bonds: number;
  indexFund: number;
}

export interface AssetMeta {
  key: AssetKey;
  label: string;
  shortLabel: string;
  color: string;
  glow: string;
  riskTag: string;
  summary: string;
}

export interface PortfolioPreset {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  allocation: Allocation;
  color: string;
}

export interface LifeStageConfig {
  id: LifeStageId;
  startAge: number;
  endAge: number;
  label: string;
  shortLabel: string;
  annualCashflowReal: number; // positive = savings contribution, negative = retirement withdrawal
  description: string;
}

export interface QuarterWeather {
  quarterIndex: number; // 0..79
  year: number; // 1..20
  quarter: number; // 1..4
  regime: WeatherRegime;
  headline: string;
  subtitle: string;
  annualizedInflation: number; // e.g. 0.025 = 2.5%
  returns: Allocation; // quarterly nominal returns per asset class
  isStormTrigger: boolean;
  stormTitle?: string;
  stormPrompt?: string;
  stormType?: 'crash' | 'inflation' | 'rate_shock';
}

export interface HistoryPoint {
  quarterIndex: number;
  yearFraction: number; // 0..20
  age: number;
  nominal: number;
  real: number;
  cpi: number;
  regime: WeatherRegime;
  decision?: StormDecisionType;
  stormEvent?: boolean;
}

export interface BenchmarkResult {
  presetId: string;
  name: string;
  color: string;
  finalNominal: number;
  finalReal: number;
  realReturnPct: number;
  maxDrawdownPct: number;
}

export interface DecisionRecord {
  year: number;
  age: number;
  stormTitle: string;
  choice: StormDecisionType;
  realValueAtDecision: number;
}

export interface SimulationSnapshot {
  screen: ScreenState;
  lifeStage: LifeStageId;
  startAge: number;
  currentAge: number;
  quarterIndex: number; // 0..80 (80 = finished)
  totalQuarters: number;
  year: number;
  isPlaying: boolean;
  speed: 1 | 2;
  startingCapital: number;
  nominalValue: number;
  realValue: number;
  realReturnPct: number;
  cpi: number;
  cumulativeInflationPct: number;
  annualizedInflationPct: number;
  maxDrawdownPct: number;
  peakRealValue: number;
  currentAllocation: Allocation;
  targetAllocation: Allocation;
  activePresetId: string | null;
  currentWeather: QuarterWeather;
  history: HistoryPoint[];
  decisions: DecisionRecord[];
  panicSoldCount: number;
  rebalancedCount: number;
  benchmarks: BenchmarkResult[];
  seed: number;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    score: number;
    lives: number;
    player: {
      age: number;
      realValue: number;
      nominalValue: number;
      allocation: Allocation;
    };
    year: number;
    quarterIndex: number;
    regime: WeatherRegime;
    stormActive: boolean;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startRun(stage?: LifeStageId): void;
  chooseStorm(choice: StormDecisionType): void;
  stepYear(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
