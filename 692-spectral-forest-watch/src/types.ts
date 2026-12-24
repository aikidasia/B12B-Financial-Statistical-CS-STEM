export type SpectralBand = 'RGB' | 'RED' | 'NIR' | 'NDVI';
export type PassYear = 1 | 2;
export type ZoneClass = 'healthy' | 'drought' | 'logging' | 'water';
export type ClassifiableZone = 'healthy' | 'drought' | 'logging';
export type ScreenState = 'title' | 'playing' | 'gameover';

export interface CellSample {
  red: number; // 0.00 - 1.00
  nir: number; // 0.00 - 1.00
  ndvi: number; // (nir - red) / (nir + red)
  zoneClass: ZoneClass;
}

export interface GridCell {
  col: number; // 0..9 (A..J)
  row: number; // 0..9 (1..10)
  coord: string; // e.g. "D4"
  pass1: CellSample;
  pass2: CellSample;
  flagged: boolean;
  verified: boolean;
  changeType: 'none' | 'logging' | 'drought' | 'regrowth';
}

export interface SolarWaveTarget {
  freq: number;
  amp: number;
  phase: number;
}

export interface MissionConfig {
  id: string;
  index: number;
  name: string;
  regionSubtitle: string;
  imagePath: string;
  cellAreaKm2: number;
  year1Label: string;
  year2Label: string;
  gridSize: number;
  cells: GridCell[];
  expectedChangesKm2: {
    logging: number;
    drought: number;
    regrowth: number;
  };
  flareTriggerAfterVerified: number;
  flareTarget: SolarWaveTarget;
}

export interface ReportValues {
  logging: number;
  drought: number;
  regrowth: number;
}

export interface SaveData {
  schemaVersion: number;
  highScore: number;
  completedMissions: string[];
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    score: number;
    lives: number;
    missionIndex: number;
    missionName: string;
    activeBand: SpectralBand;
    activePass: PassYear;
    diffOverlay: boolean;
    selectedCoord: string;
    verifiedCount: number;
    flaggedTotal: number;
    flareActive: boolean;
    flareModalOpen: boolean;
    flareLockPct: number;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  setBand(band: SpectralBand): void;
  setPass(pass: PassYear): void;
  selectCoord(coord: string): void;
  triggerFlareNow(): void;
  solveFlareNow(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
