export type SampleClass = 0 | 1; // 0 = Safe Path, 1 = Hazard
export type WeatherType = 'sunny' | 'rainy';
export type SampleInteractionMode = 'toggle' | 'add-safe' | 'add-hazard';

export interface DataPoint {
  id: string;
  x: number; // Camera Contrast [0.05..0.95] (left = rainy/low contrast, right = sunny/high contrast)
  y: number; // Surface Glare / Edge Signal [0.05..0.95]
  label: SampleClass;
  weather: WeatherType;
  active: boolean;
  isNoise?: boolean;
  isCustom?: boolean;
}

export type TestObjectKind = 'clear' | 'puddle' | 'cone' | 'pedestrian';

export interface TestStreetObject {
  id: string;
  xPos: number; // 0..1 along street track
  laneOffset: number; // -1..1 slight vertical variation
  kind: TestObjectKind;
  weather: WeatherType;
  featureX: number;
  featureY: number;
  actual: SampleClass;
  predicted?: SampleClass;
  outcome?: 'TP' | 'FP' | 'TN' | 'FN';
  scanned: boolean;
}

export interface ConfusionMetrics {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  accuracy: number | null;
}

export interface ScenarioConfig {
  id: string;
  name: string;
  shortName: string;
  cost: number;
  description: string;
  weatherLabel: string;
  rainIntensity: number; // 0..1
  fogAlpha: number;
  nightTint: boolean;
  seed: number;
}

export interface PitchOption {
  id: string;
  title: string;
  body: string;
  targetDiagnosis: 'bias' | 'overfit' | 'underfit' | 'optimal';
}

export interface GameStateSnapshot {
  screen: 'title' | 'playing' | 'gameover';
  score: number;
  lives: number;
  player: { x: number; y: number };
  stipend: number;
  scenarioId: string;
  complexity: number;
  activeSamples: number;
  sunnySamples: number;
  rainySamples: number;
  trainAcc: number;
  testMetrics: ConfusionMetrics;
  runActive: boolean;
  safetyStopActive: boolean;
  runsCompleted: number;
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
