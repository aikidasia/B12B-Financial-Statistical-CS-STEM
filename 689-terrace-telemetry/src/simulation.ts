import {
  CROP_CONFIGS,
  DAYS_PER_SEASON,
  EMERGENCY_PUMP_CHUNK_M3,
  EMERGENCY_TANK_START_M3,
  MAX_WILT_PENALTY,
  PERMANENT_WILT_PENALTY,
  SEASONS,
  SEASON_REAL_SECONDS,
  TOTAL_SEASONS,
  createInitialTerraces,
} from './config';
import type { CropType, GameState, SeasonReport, TerraceState } from './types';

export interface SimCallbacks {
  onFlashDrought?: () => void;
  onTerraceWilt?: (terrace: TerraceState) => void;
  onSeasonComplete?: (report: SeasonReport) => void;
  onGameOver?: () => void;
}

export function createInitialState(bestScore = 0, bestYield = 0): GameState {
  const terraces = createInitialTerraces();
  const state: GameState = {
    screen: 'title',
    phase: 'planning',
    seasonIndex: 0,
    day: 0,
    simSpeed: 1,
    flashDroughtActive: false,
    canalWaterM3: SEASONS[0].canalAllocationM3,
    emergencyTankM3: EMERGENCY_TANK_START_M3,
    emergencyTankMaxM3: EMERGENCY_TANK_START_M3,
    groundwaterDrawnThisSeasonM3: 0,
    totalGroundwaterDrawnM3: 0,
    dripKitsAvailable: 2,
    selectedTerraceId: 2, // Start focused on Central Paddy (2.5 ha)
    terraces,
    totalYieldTonnes: 0,
    totalWaterUsedM3: 0,
    totalRunoffKg: 0,
    seasonRunoffKg: 0,
    seasonWaterUsedM3: 0,
    sustainabilityScore: 86,
    score: 86,
    lives: terraces.length,
    player: { selectedTerraceId: 2, season: 1 },
    reports: [],
    lastReport: null,
    bestScore,
    bestYield,
    paused: false,
  };
  updateDerivedScores(state);
  return state;
}

export function getSelectedTerrace(state: GameState): TerraceState {
  return state.terraces.find((t) => t.id === state.selectedTerraceId) ?? state.terraces[0];
}

export function getPlannedWaterM3(terrace: TerraceState): number {
  return Math.round(terrace.irrigationRateM3PerHa * terrace.areaHa);
}

export function getTotalPlannedWaterM3(state: GameState): number {
  return state.terraces.reduce((sum, t) => sum + getPlannedWaterM3(t), 0);
}

export function selectTerrace(state: GameState, id: number): void {
  const found = state.terraces.find((t) => t.id === id);
  if (!found) return;
  state.selectedTerraceId = found.id;
  state.player = { selectedTerraceId: found.id, season: state.seasonIndex + 1 };
}

export function setCrop(state: GameState, terraceId: number, crop: CropType): boolean {
  if (state.phase !== 'planning') return false;
  const t = state.terraces.find((x) => x.id === terraceId);
  if (!t) return false;
  t.crop = crop;
  if (crop === 'legumes' && t.fertilizerKgPerHa > 0) {
    t.fertilizerKgPerHa = 0;
  }
  return true;
}

export function setIrrigationRate(state: GameState, terraceId: number, rateM3PerHa: number): void {
  const t = state.terraces.find((x) => x.id === terraceId);
  if (!t) return;
  t.irrigationRateM3PerHa = Math.max(0, Math.min(120, Math.round(rateM3PerHa / 5) * 5));
}

export function setFertilizerRate(state: GameState, terraceId: number, kgPerHa: number): boolean {
  if (state.phase !== 'planning') return false;
  const t = state.terraces.find((x) => x.id === terraceId);
  if (!t) return false;
  t.fertilizerKgPerHa = Math.max(0, Math.min(40, Math.round(kgPerHa / 5) * 5));
  return true;
}

export function installDrip(state: GameState, terraceId: number): boolean {
  const t = state.terraces.find((x) => x.id === terraceId);
  if (!t || t.hasDrip || state.dripKitsAvailable <= 0) return false;
  t.hasDrip = true;
  state.dripKitsAvailable -= 1;
  return true;
}

export function tapEmergencyTank(state: GameState): boolean {
  if (state.screen !== 'playing') return false;
  if (state.emergencyTankM3 < EMERGENCY_PUMP_CHUNK_M3) return false;
  state.emergencyTankM3 -= EMERGENCY_PUMP_CHUNK_M3;
  state.canalWaterM3 += EMERGENCY_PUMP_CHUNK_M3;
  state.groundwaterDrawnThisSeasonM3 += EMERGENCY_PUMP_CHUNK_M3;
  state.totalGroundwaterDrawnM3 += EMERGENCY_PUMP_CHUNK_M3;
  updateDerivedScores(state);
  return true;
}

export function startSeasonSimulation(state: GameState): boolean {
  if (state.screen !== 'playing' || state.phase !== 'planning') return false;
  state.phase = 'simulating';
  state.day = 0;
  state.flashDroughtActive = false;
  state.seasonRunoffKg = 0;
  state.seasonWaterUsedM3 = 0;
  for (const t of state.terraces) {
    t.wiltedThisSeason = false;
    t.dryStressDays = 0;
    // Apply planned synthetic fertilizer into topsoil at season start
    t.nitrogen = Math.min(100, t.nitrogen + t.fertilizerKgPerHa * 0.85);
  }
  return true;
}

export function stepSimulation(
  state: GameState,
  dtSeconds: number,
  callbacks: SimCallbacks = {}
): void {
  if (state.screen !== 'playing' || state.phase !== 'simulating' || state.paused) return;

  const season = SEASONS[state.seasonIndex];
  const daysPerSec = (DAYS_PER_SEASON / SEASON_REAL_SECONDS) * state.simSpeed;
  const prevDay = state.day;
  const deltaDays = Math.min(DAYS_PER_SEASON - state.day, Math.max(0, dtSeconds * daysPerSec));
  if (deltaDays <= 0) return;

  state.day += deltaDays;
  const dayFraction = deltaDays / DAYS_PER_SEASON;

  // Trigger mid-season flash drought if configured
  if (
    season.flashDroughtDay !== undefined &&
    !state.flashDroughtActive &&
    prevDay < season.flashDroughtDay &&
    state.day >= season.flashDroughtDay
  ) {
    state.flashDroughtActive = true;
    callbacks.onFlashDrought?.();
  }

  const evapMult =
    state.flashDroughtActive && season.flashDroughtIntensity
      ? season.flashDroughtIntensity
      : 1.0;

  for (const t of state.terraces) {
    const crop = CROP_CONFIGS[t.crop];

    // 1. Water delivery from canal/reservoir (scaled by hectare area)
    const desiredM3 = t.irrigationRateM3PerHa * t.areaHa * dayFraction;
    const actualM3 = Math.min(state.canalWaterM3, desiredM3);
    state.canalWaterM3 = Math.max(0, state.canalWaterM3 - actualM3);
    state.seasonWaterUsedM3 += actualM3;
    state.totalWaterUsedM3 += actualM3;

    // Effective irrigation moisture gain depends on Drip (92%) vs Furrow (65%)
    const efficiency = t.hasDrip ? 0.92 : 0.65;
    const appliedM3PerHa = t.areaHa > 0 ? actualM3 / t.areaHa : 0;
    // 1 m3/ha of effective water adds ~0.78% soil moisture
    const irrMoistureGain = appliedM3PerHa * efficiency * 0.78;
    const wastedWaterPerHa = appliedM3PerHa * (1 - efficiency);

    // 2. Rain & evapotranspiration
    const rainGain = season.rainMoisturePerSeason * dayFraction;
    const evapLoss =
      season.evapMoisturePerSeason * crop.evapFactor * t.drainageFactor * evapMult * dayFraction;

    const rawNextMoisture = t.moisture + irrMoistureGain + rainGain - evapLoss;

    // 3. Runoff calculation when over-watered (>84% moisture) or furrow waste + synthetic fertilizer
    const overflowMoisture = Math.max(0, rawNextMoisture - 84);
    const dripRunoffFactor = t.hasDrip ? 0.3 : 1.0;
    const fertFactor = 0.25 + (t.fertilizerKgPerHa / 40) * 1.15;
    const stepRunoffKg =
      (overflowMoisture * dayFraction * 2.2 + wastedWaterPerHa * 0.24) *
      t.areaHa *
      dripRunoffFactor *
      fertFactor;

    if (stepRunoffKg > 0.001) {
      state.seasonRunoffKg += stepRunoffKg;
      state.totalRunoffKg += stepRunoffKg;
      // Runoff also leaches topsoil nitrogen
      t.nitrogen = Math.max(10, t.nitrogen - stepRunoffKg * 0.14);
    }

    t.moisture = Math.max(4, Math.min(100, rawNextMoisture));

    // 4. Dry stress & permanent wilt loss check
    if (t.moisture < crop.wiltThreshold) {
      t.dryStressDays += deltaDays;
      if (!t.wiltedThisSeason && t.dryStressDays >= 3.2) {
        t.wiltedThisSeason = true;
        t.wiltPenalty = Math.min(MAX_WILT_PENALTY, t.wiltPenalty + PERMANENT_WILT_PENALTY);
        callbacks.onTerraceWilt?.(t);
      }
    } else {
      t.dryStressDays = Math.max(0, t.dryStressDays - deltaDays * 0.6);
    }

    // 5. Gradual crop nitrogen uptake or legume fixation over the season
    t.nitrogen = Math.max(8, Math.min(100, t.nitrogen + crop.nitrogenDelta * dayFraction));
  }

  updateDerivedScores(state);

  if (state.day >= DAYS_PER_SEASON - 0.001) {
    state.day = DAYS_PER_SEASON;
    finalizeSeason(state, callbacks);
  }
}

function finalizeSeason(state: GameState, callbacks: SimCallbacks): void {
  const season = SEASONS[state.seasonIndex];
  let seasonYield = 0;
  const wiltedNames: string[] = [];
  let legumeCount = 0;

  for (const t of state.terraces) {
    const crop = CROP_CONFIGS[t.crop];
    if (t.crop === 'legumes') legumeCount++;
    if (t.wiltedThisSeason) wiltedNames.push(t.name);

    // Moisture health factor (1.0 inside optimal range, gentle falloff outside)
    let moistureScore = 1.0;
    if (t.moisture < crop.moistureMin) {
      moistureScore = Math.max(0.22, 1 - ((crop.moistureMin - t.moisture) / 48));
    } else if (t.moisture > crop.moistureMax) {
      moistureScore = Math.max(0.55, 1 - ((t.moisture - crop.moistureMax) / 45));
    }

    // Nitrogen health factor (legumes don't rely on high soil N)
    const nitrogenScore =
      t.crop === 'legumes' ? 1.0 : Math.max(0.42, Math.min(1.08, 0.45 + (t.nitrogen / 80) * 0.63));

    const permanentCap = 1 - t.wiltPenalty;
    const tYield = crop.baseYieldPerHa * t.areaHa * moistureScore * nitrogenScore * permanentCap;
    t.lastSeasonYield = Math.round(tYield * 10) / 10;
    seasonYield += tYield;
  }

  state.totalYieldTonnes += seasonYield;
  const wueKgPerM3 =
    state.seasonWaterUsedM3 > 1 ? (seasonYield * 1000) / state.seasonWaterUsedM3 : 0;

  const report: SeasonReport = {
    seasonIndex: state.seasonIndex,
    seasonName: season.name,
    yieldTonnes: Math.round(seasonYield * 10) / 10,
    waterUsedM3: Math.round(state.seasonWaterUsedM3),
    wueKgPerM3: Math.round(wueKgPerM3),
    runoffKg: Math.round(state.seasonRunoffKg),
    groundwaterDrawnM3: Math.round(state.groundwaterDrawnThisSeasonM3),
    wiltedTerraceNames: wiltedNames,
    legumeTerracesCount: legumeCount,
  };

  state.reports.push(report);
  state.lastReport = report;
  state.phase = 'report';
  updateDerivedScores(state);

  if (state.seasonIndex >= TOTAL_SEASONS - 1) {
    state.screen = 'gameover';
    if (state.sustainabilityScore > state.bestScore) {
      state.bestScore = state.sustainabilityScore;
    }
    if (state.totalYieldTonnes > state.bestYield) {
      state.bestYield = Math.round(state.totalYieldTonnes * 10) / 10;
    }
    callbacks.onSeasonComplete?.(report);
    callbacks.onGameOver?.();
  } else {
    callbacks.onSeasonComplete?.(report);
  }
}

export function advanceToNextSeason(state: GameState): boolean {
  if (state.phase !== 'report') return false;
  if (state.seasonIndex >= TOTAL_SEASONS - 1) {
    state.screen = 'gameover';
    return false;
  }

  state.seasonIndex += 1;
  const nextSeason = SEASONS[state.seasonIndex];
  state.phase = 'planning';
  state.day = 0;
  state.flashDroughtActive = false;
  state.groundwaterDrawnThisSeasonM3 = 0;
  state.seasonRunoffKg = 0;
  state.seasonWaterUsedM3 = 0;
  // Replenish canal allocation + carry over 25% of unused canal water
  state.canalWaterM3 = Math.round(nextSeason.canalAllocationM3 + state.canalWaterM3 * 0.25);
  // Grant 1 new Drip Kit each season so player can upgrade more terraces
  state.dripKitsAvailable = Math.min(5, state.dripKitsAvailable + 1);
  state.player = { selectedTerraceId: state.selectedTerraceId, season: state.seasonIndex + 1 };

  // Suggest sensible starting irrigation for the upcoming season so players aren't blindsided
  for (const t of state.terraces) {
    t.wiltedThisSeason = false;
    t.dryStressDays = 0;
    if (nextSeason.weather === 'dry_spell') {
      t.irrigationRateM3PerHa = Math.max(t.irrigationRateM3PerHa, 45);
    } else if (nextSeason.weather === 'severe_drought') {
      t.irrigationRateM3PerHa = Math.max(t.irrigationRateM3PerHa, 55);
    }
  }
  updateDerivedScores(state);
  return true;
}

export function updateDerivedScores(state: GameState): void {
  const seasonsCompleted = Math.max(1, state.reports.length);
  const avgNitrogen =
    state.terraces.reduce((s, t) => s + t.nitrogen, 0) / state.terraces.length;
  const dripCount = state.terraces.filter((t) => t.hasDrip).length;
  const totalWiltPenalties = state.terraces.reduce((s, t) => s + t.wiltPenalty, 0);
  const healthyTerraces = state.terraces.filter((t) => t.wiltPenalty === 0).length;

  // Base 72 + yield bonus + soil nitrogen health + drip adoption - runoff - groundwater - wilt
  const yieldBonus =
    state.reports.length > 0 ? Math.min(18, (state.totalYieldTonnes / (seasonsCompleted * 42)) * 18) : 10;
  const nitrogenBonus = Math.min(10, Math.max(-8, (avgNitrogen - 52) * 0.35));
  const dripBonus = dripCount * 2.2;
  const runoffPenalty = Math.min(28, state.totalRunoffKg * 0.16);
  const gwPenalty = Math.min(24, state.totalGroundwaterDrawnM3 * 0.055);
  const wiltPenalty = Math.min(30, totalWiltPenalties * 32);

  const rawScore = 66 + yieldBonus + nitrogenBonus + dripBonus - runoffPenalty - gwPenalty - wiltPenalty;
  state.sustainabilityScore = Math.max(0, Math.min(100, Math.round(rawScore)));
  state.score = state.sustainabilityScore;
  state.lives = healthyTerraces;
}

export function getSustainabilityGrade(score: number): string {
  if (score >= 90) return 'S';
  if (score >= 80) return 'A';
  if (score >= 68) return 'B';
  if (score >= 55) return 'C';
  return 'D';
}
