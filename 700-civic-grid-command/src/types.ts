export type ScreenState = 'title' | 'playing' | 'gameover';

export type StationId = 1 | 2 | 3 | 4 | 5;

export interface StationMeta {
  id: StationId;
  shortName: string;
  title: string;
  discipline: string;
  spriteKey: string;
  accentHex: number;
  accentCss: string;
  /** Normalized position on the 16:9 command deck world */
  nx: number;
  ny: number;
}

export interface RhetoricPassage {
  id: string;
  heading: string;
  excerpt: string;
  flawOptions: string[];
  correctFlawIndex: number;
  revisionOptions: string[];
  correctRevisionIndex: number;
  explanation: string;
}

export interface Station1Output {
  siteClearance: string;
  verifiedPeakSunHours: number;
  carbonTargetTco2: number;
}

export interface Station2Output {
  solarKw: number;
  batteryKwh: number;
  dailyGenerationKwh: number;
  autonomyDays: number;
  microgridCost: number;
}

export interface Station3Output {
  weightedDemandPct: number;
  conservativeUtilizationPct: number;
  annualBaseRevenue: number;
}

export interface Station4Output {
  reserveAllocated: number;
  bondPrincipal: number;
  feeTierId: 'low' | 'balanced' | 'premium';
  omProgramId: 'standard' | 'smart' | 'deferred';
  year5NetCash: number;
  year5DebtRemaining: number;
  annualRevenue: number;
}

export interface Station5Output {
  recommendationId: string;
  grade: 'S' | 'A' | 'B' | 'C';
}

export interface MissionSnapshot {
  screen: ScreenState;
  funds: number;
  carbonCredits: number;
  mistakes: number;
  score: number;
  activeStation: StationId;
  completedStations: StationId[];
  focusedStation: StationId | null;
  station1?: Station1Output;
  station2?: Station2Output;
  station3?: Station3Output;
  station4?: Station4Output;
  station5?: Station5Output;
  ceremonyTriggered: boolean;
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    score: number;
    lives: number;
    funds: number;
    carbonCredits: number;
    activeStation: StationId;
    completedCount: number;
    focusedStation: StationId | null;
    player: { x: number; y: number };
    [key: string]: unknown;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  openStation(id: StationId): void;
  closeStation(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
