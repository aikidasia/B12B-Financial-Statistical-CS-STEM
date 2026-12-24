export type ScreenMode = 'title' | 'playing' | 'gameover';

export type StageId =
  | 'intake'
  | 'coagulation'
  | 'filtration'
  | 'ph'
  | 'chlorination'
  | 'release';

export interface WaterParams {
  /** Nephelometric Turbidity Units (safe <= 1.0) */
  turbidity: number;
  /** pH scale 0-14 (safe 6.5 - 8.5) */
  ph: number;
  /** Dissolved Oxygen in mg/L (safe >= 6.5) */
  dissolvedOxygen: number;
  /** Free Chlorine Residual in mg/L (safe 0.5 - 2.0) */
  chlorine: number;
}

export interface CoagulationTask {
  /** Stock Alum concentration M1 (mol/L) */
  stockMolarity: number;
  /** Target Alum concentration M2 (mol/L) */
  targetMolarity: number;
  /** Basin batch volume V2 (L) */
  basinVolumeL: number;
  /** Exact solution V1 = (M2 * V2) / M1 (L) */
  exactVolumeL: number;
  /** Whether player has dosed this batch */
  dosed: boolean;
  /** Last dose accuracy (0..1) */
  lastAccuracy: number;
  /** Last applied dose volume */
  lastDoseL: number;
}

export interface PhTask {
  /** Whether incoming water is acidic (needs NaOH base) or alkaline (needs HCl acid) */
  reagentName: 'NaOH (Base)' | 'HCl (Acid)';
  isAcidic: boolean;
  /** Drops needed in the 10 mL indicator flask to reach neutral green */
  targetDrops: number;
  /** Current drops added in titration drop test */
  currentDrops: number;
  /** Whether the player completed the drop test */
  titrationDone: boolean;
  /** Stock reagent concentration M1 (mol/L) */
  stockMolarity: number;
  /** Sample/basin effective acid/base molarity M2 (mol/L) revealed by titration */
  sampleMolarity: number;
  /** Basin volume V2 (L) */
  basinVolumeL: number;
  /** Exact bulk neutralization volume V1 = (M2 * V2) / M1 (L) */
  exactVolumeL: number;
  dosed: boolean;
  lastAccuracy: number;
}

export interface ChlorinationTask {
  /** Stock NaOCl concentration C1 (mg/L) */
  stockConcMgL: number;
  /** Target Cl2 residual C2 (mg/L) */
  targetConcMgL: number;
  /** Basin volume V2 (L) */
  basinVolumeL: number;
  /** Exact stock volume V1 = (C2 * V2) / C1 (L) */
  exactVolumeL: number;
  dosed: boolean;
  lastAccuracy: number;
}

export interface WaveConfig {
  waveNumber: number;
  name: string;
  description: string;
  isSurge: boolean;
  inflowRate: number; // % fill per second into main line
  volumeKL: number; // kL rewarded upon release
  initialWater: WaterParams;
  coag: CoagulationTask;
  ph: PhTask;
  chlor: ChlorinationTask;
}

export interface ComplianceStatus {
  turbidityOk: boolean;
  phOk: boolean;
  doOk: boolean;
  chlorineOk: boolean;
  allSafe: boolean;
}

export interface PlantSnapshot {
  screen: ScreenMode;
  paused: boolean;
  waveNumber: number;
  waveName: string;
  isSurge: boolean;
  funding: number;
  score: number;
  waterTreatedKL: number;
  streak: number;
  bestStreak: number;
  permits: number;
  maxPermits: number;
  basinFill: number; // 0..100
  bufferFill: number; // 0..100
  diversionOpen: boolean;
  drainingBuffer: boolean;
  filterFouling: number; // 0..100
  backwashing: boolean;
  backwashProgress: number; // 0..1
  aerationOn: boolean;
  selectedStage: StageId | null;
  water: WaterParams;
  compliance: ComplianceStatus;
  coag: CoagulationTask;
  ph: PhTask;
  chlor: ChlorinationTask;
  objectiveText: string;
  gameOverReason: string;
  bestFunding: number;
  bestTreatedKL: number;
  player: {
    selectedStage: StageId | null;
    diversionOpen: boolean;
    aerationOn: boolean;
  };
  lives: number;
}

export interface SaveData {
  schemaVersion: number;
  bestFunding: number;
  bestTreatedKL: number;
  bestWave: number;
}

export interface GameHandle {
  state: PlantSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  selectStage(stage: StageId | null): void;
  releaseWater(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
