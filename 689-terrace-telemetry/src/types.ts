export type CropType = 'rice' | 'vegetables' | 'legumes';

export type GameScreen = 'title' | 'playing' | 'gameover';

export type SeasonPhase = 'planning' | 'simulating' | 'report';

export type WeatherKind = 'monsoon' | 'transition' | 'dry_spell' | 'severe_drought';

export interface CropConfig {
  id: CropType;
  name: string;
  shortName: string;
  spriteKey: string;
  moistureMin: number;
  moistureMax: number;
  wiltThreshold: number;
  nitrogenDelta: number; // + for legume fixation, - for uptake
  baseYieldPerHa: number; // tonnes per hectare at 100% health
  evapFactor: number; // relative water consumption
  colorHex: string;
}

export interface SeasonConfig {
  index: number; // 0..3
  name: string;
  weather: WeatherKind;
  icon: string;
  canalAllocationM3: number;
  rainMoisturePerSeason: number; // % moisture equivalent added over 30 days
  evapMoisturePerSeason: number; // % moisture lost over 30 days
  forecastText: string;
  flashDroughtDay?: number; // day (1..30) when sudden drought spike hits
  flashDroughtIntensity?: number; // multiplier on evap after trigger
}

export interface TerraceState {
  id: number;
  name: string;
  areaHa: number;
  drainageFactor: number; // higher = dries faster (upper slopes)
  crop: CropType;
  moisture: number; // 0..100 %
  nitrogen: number; // 0..100 kg/ha available
  irrigationRateM3PerHa: number; // 0..120 m3/ha for the season
  fertilizerKgPerHa: number; // 0..40 kg/ha for the season
  hasDrip: boolean;
  wiltPenalty: number; // 0..0.5 permanent yield cap reduction
  wiltedThisSeason: boolean;
  dryStressDays: number;
  lastSeasonYield: number;
  // Normalized isometric layout coords (relative to farm center)
  isoX: number;
  isoY: number;
  elevation: number;
}

export interface SeasonReport {
  seasonIndex: number;
  seasonName: string;
  yieldTonnes: number;
  waterUsedM3: number;
  wueKgPerM3: number;
  runoffKg: number;
  groundwaterDrawnM3: number;
  wiltedTerraceNames: string[];
  legumeTerracesCount: number;
}

export interface GameState {
  screen: GameScreen;
  phase: SeasonPhase;
  seasonIndex: number; // 0..3
  day: number; // 0..30
  simSpeed: number; // 1 or 2
  flashDroughtActive: boolean;
  canalWaterM3: number;
  emergencyTankM3: number;
  emergencyTankMaxM3: number;
  groundwaterDrawnThisSeasonM3: number;
  totalGroundwaterDrawnM3: number;
  dripKitsAvailable: number;
  selectedTerraceId: number;
  terraces: TerraceState[];
  totalYieldTonnes: number;
  totalWaterUsedM3: number;
  totalRunoffKg: number;
  seasonRunoffKg: number;
  seasonWaterUsedM3: number;
  sustainabilityScore: number; // 0..100
  score: number; // alias for window.game.state
  lives: number; // healthy (non-wilted) terraces remaining
  player: { selectedTerraceId: number; season: number };
  reports: SeasonReport[];
  lastReport: SeasonReport | null;
  bestScore: number;
  bestYield: number;
  paused: boolean;
}

export interface GameHandle {
  state: GameState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startNewGame(): void;
  runSeason(): void;
  selectTerrace(id: number): void;
  tapEmergencyTank(): boolean;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
