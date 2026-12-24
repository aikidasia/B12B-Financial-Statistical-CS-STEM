import type {
  ChlorinationTask,
  CoagulationTask,
  ComplianceStatus,
  PhTask,
  WaterParams,
  WaveConfig,
} from './types';

export const SAFE_LIMITS = {
  TURBIDITY_MAX: 1.0,
  PH_MIN: 6.5,
  PH_MAX: 8.5,
  DO_MIN: 6.5,
  CL_MIN: 0.5,
  CL_MAX: 2.0,
} as const;

export function evaluateCompliance(water: WaterParams): ComplianceStatus {
  const turbidityOk = water.turbidity <= SAFE_LIMITS.TURBIDITY_MAX + 0.001;
  const phOk = water.ph >= SAFE_LIMITS.PH_MIN && water.ph <= SAFE_LIMITS.PH_MAX;
  const doOk = water.dissolvedOxygen >= SAFE_LIMITS.DO_MIN - 0.001;
  const chlorineOk =
    water.chlorine >= SAFE_LIMITS.CL_MIN && water.chlorine <= SAFE_LIMITS.CL_MAX;

  return {
    turbidityOk,
    phOk,
    doOk,
    chlorineOk,
    allSafe: turbidityOk && phOk && doOk && chlorineOk,
  };
}

/**
 * Computes dosing accuracy in [0, 1] where 1.0 is exact match.
 */
export function computeDoseAccuracy(applied: number, exact: number): number {
  if (exact <= 0) return 0;
  const relErr = Math.abs(applied - exact) / exact;
  return Math.max(0, 1 - relErr);
}

/**
 * Returns hex color for bromothymol blue indicator flask based on pH.
 * Acidic (<6.5): yellow-amber; Neutral (6.5-8.5): emerald green; Alkaline (>8.5): deep blue.
 */
export function getIndicatorColorCss(ph: number): string {
  if (ph < 5.6) return '#eab308';
  if (ph < 6.5) return '#a3e635';
  if (ph <= 8.5) return '#10b981';
  if (ph <= 9.3) return '#0ea5e9';
  return '#3b82f6';
}

/**
 * Returns Phaser 0xRRGGBB tint color for basin water based on turbidity & pH.
 */
export function getWaterTintHex(turbidity: number, ph: number): number {
  // Interpolate from muddy brown (high turbidity) to crystal cyan-teal (low turbidity)
  const t = Math.min(1, Math.max(0, turbidity / 20));
  const cleanR = ph < 6.2 ? 0x45 : ph > 8.8 ? 0x3b : 0x16;
  const cleanG = ph < 6.2 ? 0xb5 : ph > 8.8 ? 0x82 : 0xb8;
  const cleanB = ph < 6.2 ? 0x92 : ph > 8.8 ? 0xf6 : 0xd8;

  const muddyR = 0x7c;
  const muddyG = 0x5c;
  const muddyB = 0x36;

  const r = Math.round(cleanR + (muddyR - cleanR) * t);
  const g = Math.round(cleanG + (muddyG - cleanG) * t);
  const b = Math.round(cleanB + (muddyB - cleanB) * t);

  return (r << 16) | (g << 8) | b;
}

const WAVE_PRESETS: Array<{
  name: string;
  description: string;
  isSurge: boolean;
  inflowRate: number;
  volumeKL: number;
  turbidity: number;
  ph: number;
  dissolvedOxygen: number;
  coagM1: number;
  coagM2: number;
  coagV2: number;
  phM1: number;
  phM2: number;
  phV2: number;
  phDrops: number;
  clC1: number;
  clC2: number;
  clV2: number;
}> = [
  {
    name: 'Morning Urban Runoff',
    description: 'Mild acidic rain runoff with street silt.',
    isSurge: false,
    inflowRate: 1.5,
    volumeKL: 40,
    turbidity: 14.5,
    ph: 5.2,
    dissolvedOxygen: 4.4,
    coagM1: 2.0,
    coagM2: 0.04,
    coagV2: 500, // V1 = 10 L
    phM1: 1.0,
    phM2: 0.02,
    phV2: 500, // V1 = 10 L
    phDrops: 4,
    clC1: 100,
    clC2: 1.2,
    clV2: 500, // V1 = 6 L
  },
  {
    name: 'Industrial Park Discharge',
    description: 'Alkaline washwater with elevated turbidity.',
    isSurge: false,
    inflowRate: 1.9,
    volumeKL: 55,
    turbidity: 19.0,
    ph: 9.8,
    dissolvedOxygen: 3.9,
    coagM1: 2.5,
    coagM2: 0.05,
    coagV2: 600, // V1 = 12 L
    phM1: 2.0,
    phM2: 0.03,
    phV2: 600, // V1 = 9 L
    phDrops: 6,
    clC1: 150,
    clC2: 1.5,
    clV2: 600, // V1 = 6 L
  },
  {
    name: 'Flash Storm Surge',
    description: 'High-volume storm surge! Divert excess flow to the Buffer Tank.',
    isSurge: true,
    inflowRate: 3.8,
    volumeKL: 75,
    turbidity: 26.0,
    ph: 4.8,
    dissolvedOxygen: 3.4,
    coagM1: 4.0,
    coagM2: 0.06,
    coagV2: 800, // V1 = 12 L
    phM1: 2.0,
    phM2: 0.04,
    phV2: 800, // V1 = 16 L
    phDrops: 8,
    clC1: 200,
    clC2: 1.5,
    clV2: 800, // V1 = 6 L
  },
  {
    name: 'Agricultural BOD Spike',
    description: 'Low dissolved oxygen and alkaline fertilizer runoff.',
    isSurge: false,
    inflowRate: 2.4,
    volumeKL: 85,
    turbidity: 22.0,
    ph: 10.2,
    dissolvedOxygen: 2.6,
    coagM1: 2.5,
    coagM2: 0.05,
    coagV2: 1000, // V1 = 20 L
    phM1: 4.0,
    phM2: 0.06,
    phV2: 1000, // V1 = 15 L
    phDrops: 7,
    clC1: 200,
    clC2: 1.4,
    clV2: 1000, // V1 = 7 L
  },
  {
    name: 'Monsoon Overflow Event',
    description: 'Severe storm surge with heavy clay silt and acidic runoff.',
    isSurge: true,
    inflowRate: 4.4,
    volumeKL: 100,
    turbidity: 32.0,
    ph: 4.4,
    dissolvedOxygen: 2.8,
    coagM1: 5.0,
    coagM2: 0.08,
    coagV2: 1000, // V1 = 16 L
    phM1: 2.5,
    phM2: 0.05,
    phV2: 1000, // V1 = 20 L
    phDrops: 9,
    clC1: 250,
    clC2: 1.5,
    clV2: 1000, // V1 = 6 L
  },
];

export function generateWaveConfig(waveNumber: number): WaveConfig {
  const idx = (waveNumber - 1) % WAVE_PRESETS.length;
  const cycle = Math.floor((waveNumber - 1) / WAVE_PRESETS.length);
  const preset = WAVE_PRESETS[idx];

  const isAcidic = preset.ph < 7.0;
  const coagV2 = preset.coagV2 + cycle * 200;
  const coagExact = round2((preset.coagM2 * coagV2) / preset.coagM1);

  const phV2 = preset.phV2 + cycle * 200;
  const phExact = round2((preset.phM2 * phV2) / preset.phM1);

  const clV2 = preset.clV2 + cycle * 200;
  const clExact = round2((preset.clC2 * clV2) / preset.clC1);

  const coag: CoagulationTask = {
    stockMolarity: preset.coagM1,
    targetMolarity: preset.coagM2,
    basinVolumeL: coagV2,
    exactVolumeL: coagExact,
    dosed: false,
    lastAccuracy: 0,
    lastDoseL: 0,
  };

  const ph: PhTask = {
    reagentName: isAcidic ? 'NaOH (Base)' : 'HCl (Acid)',
    isAcidic,
    targetDrops: preset.phDrops,
    currentDrops: 0,
    titrationDone: false,
    stockMolarity: preset.phM1,
    sampleMolarity: preset.phM2,
    basinVolumeL: phV2,
    exactVolumeL: phExact,
    dosed: false,
    lastAccuracy: 0,
  };

  const chlor: ChlorinationTask = {
    stockConcMgL: preset.clC1,
    targetConcMgL: preset.clC2,
    basinVolumeL: clV2,
    exactVolumeL: clExact,
    dosed: false,
    lastAccuracy: 0,
  };

  return {
    waveNumber,
    name: cycle > 0 ? `${preset.name} Mk.${cycle + 1}` : preset.name,
    description: preset.description,
    isSurge: preset.isSurge || (cycle > 0 && waveNumber % 2 === 1),
    inflowRate: preset.inflowRate + cycle * 0.45,
    volumeKL: preset.volumeKL + cycle * 20,
    initialWater: {
      turbidity: preset.turbidity,
      ph: preset.ph,
      dissolvedOxygen: preset.dissolvedOxygen,
      chlorine: 0.0,
    },
    coag,
    ph,
    chlor,
  };
}

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
