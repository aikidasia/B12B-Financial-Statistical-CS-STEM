export type ScreenState = 'title' | 'playing' | 'gameover';

export type BulkTierId = 'standard' | 'crate' | 'coop';

export type LocationId = 'sidewalk' | 'park';

export interface BulkTierConfig {
  id: BulkTierId;
  name: string;
  shortName: string;
  dailyFixedFee: number;
  varCostSavings: number;
  tagline: string;
}

export interface LocationConfig {
  id: LocationId;
  name: string;
  monthlyRent: number;
  dailyRent: number;
  demandMultiplier: number;
  tagline: string;
}

export interface MarketEvent {
  id: 'normal' | 'supply_hike' | 'festival';
  title: string;
  badge: string;
  description: string;
  varCostDelta: number;
  demandMultiplier: number;
  severity: 'info' | 'warning' | 'bonus';
}

export interface EconomicsSnapshot {
  price: number;
  baseVarCost: number;
  eventVarCostDelta: number;
  bulkSavings: number;
  variableCostPerCup: number;
  dailyRent: number;
  monthlyRent: number;
  bulkFixedFee: number;
  dailyFixedCost: number;
  contributionMargin: number;
  breakEvenCups: number | null; // null if contributionMargin <= 0
  breakEvenDollars: number | null;
  projectedDemand: number;
  projectedRevenue: number;
  projectedTotalCost: number;
  projectedProfit: number;
  profitMarginPct: number;
  customerMood: string;
  moodTone: 'hot' | 'good' | 'warn' | 'cold';
}

export interface DayRecord {
  day: number;
  price: number;
  bulkTier: BulkTierId;
  locationId: LocationId;
  eventId: MarketEvent['id'];
  cupsSold: number;
  revenue: number;
  fixedCost: number;
  variableCost: number;
  totalCost: number;
  netProfit: number;
  rainyDayAfter: number;
}

export interface GameStateSnapshot {
  screen: ScreenState;
  score: number;
  lives: number;
  day: number;
  maxDays: number;
  rainyDayFund: number;
  cumulativeProfit: number;
  price: number;
  bulkTier: BulkTierId;
  locationId: LocationId;
  supplyHikeActive: boolean;
  festivalActive: boolean;
  breakEvenCups: number | null;
  projectedDemand: number;
  projectedDailyProfit: number;
  profitMarginPct: number;
  won: boolean;
  bankrupt: boolean;
  player: {
    price: number;
    bulkTier: BulkTierId;
    locationId: LocationId;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  restart(): void;
  runDay(): DayRecord | null;
  setPrice(price: number): void;
  setBulkTier(tier: BulkTierId): void;
  setLocation(loc: LocationId): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
