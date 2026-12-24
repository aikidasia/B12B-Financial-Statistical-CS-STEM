export type TierId = 0 | 1 | 2 | 3;

export type RationingMode = 'unrationed' | 'fair_share' | 'reserve';

export type AlertStatus = 'normal' | 'overstock' | 'stockout';

export interface TierConfig {
  id: TierId;
  name: string;
  shortName: string;
  color: string;
  colorHex: number;
  spriteKey: string;
  leadTime: number; // weeks
  holdingCostPerUnit: number; // $/unit/week
  stockoutCostPerUnit: number; // $/unit/week
  overstockThreshold: number; // units above safety stock that triggers amber alert
}

export interface TierPolicy {
  reorderPoint: number;
  safetyStock: number;
}

export interface SimSettings {
  posSharing: boolean;
  maWindow: 1 | 2 | 4 | 8;
  rationing: RationingMode;
  tiers: [TierPolicy, TierPolicy, TierPolicy, TierPolicy];
}

export interface TierState {
  id: TierId;
  inventory: number;
  backlog: number;
  pipeline: number[]; // incoming shipments queued by lead time (index 0 arrives next week)
  infoDelayQueue: number[]; // downstream order delayed by 1 week when POS sharing is OFF
  demandHistory: number[]; // observed demand history for moving average
  forecast: number;
  lastIncomingDemand: number;
  lastShipped: number;
  lastOrderPlaced: number;
  weeklyHoldingCost: number;
  weeklyStockoutCost: number;
  alert: AlertStatus;
}

export interface WeekSnapshot {
  week: number;
  customerDemand: number;
  rawMaterialCap: number | null;
  orders: [number, number, number, number];
  inventories: [number, number, number, number];
  backlogs: [number, number, number, number];
  shipments: [number, number, number, number]; // shipped from tier i to i-1 (tier 0 -> customer)
  totalCostCumulative: number;
  fulfillmentRate: number;
  bullwhipIndex: number;
  eventText: string;
  eventSeverity: 'info' | 'warn' | 'alert';
}

export interface BaselineSummary {
  totalCost: number;
  fulfillmentRate: number;
  bullwhipIndex: number;
  targetCost: number;
}

export interface RunResult {
  passed: boolean;
  grade: 'S' | 'A' | 'B' | 'C' | 'F';
  totalCost: number;
  targetCost: number;
  baselineCost: number;
  savingsPct: number;
  fulfillmentRate: number;
  bullwhipIndex: number;
  summaryText: string;
}

export interface SavedRecords {
  bestCost: number | null;
  bestFulfillment: number;
  runsCompleted: number;
  runsPassed: number;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    week: number;
    maxWeeks: number;
    score: number;
    lives: number;
    totalCost: number;
    targetCost: number;
    fulfillmentRate: number;
    bullwhipIndex: number;
    posSharing: boolean;
    maWindow: number;
    rationing: RationingMode;
    isPlaying: boolean;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  stepWeek(): void;
  pause(): void;
  resume(): void;
  setPosSharing(enabled: boolean): void;
  setMaWindow(win: 1 | 2 | 4 | 8): void;
  setRationing(mode: RationingMode): void;
  startRun(): void;
  resetRun(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
