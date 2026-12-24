import type {
  AlarmBreach,
  DesignParams,
  HeatwaveInfo,
  InsulationTierConfig,
  RoofTierConfig,
  SimState,
} from './types';

export const ROOF_TIERS: RoofTierConfig[] = [
  {
    id: 0,
    name: 'Dark Shingle',
    albedo: 0.16,
    cost: 0,
    colorHex: '#353a42',
    desc: 'Absorbs 84% of solar radiation',
  },
  {
    id: 1,
    name: 'Ceramic Tile',
    albedo: 0.56,
    cost: 3200,
    colorHex: '#c6734d',
    desc: 'Reflects 56% of solar heat',
  },
  {
    id: 2,
    name: 'Cool-Roof Coat',
    albedo: 0.88,
    cost: 6200,
    colorHex: '#edf3f8',
    desc: 'Reflects 88% of tropical sun',
  },
];

export const INSULATION_TIERS: InsulationTierConfig[] = [
  {
    id: 0,
    name: 'R-11 Basic',
    rValueWall: 11,
    rValueRoof: 15,
    cost: 0,
    thicknessVisual: 0.16,
    desc: 'Baseline tropical frame wall',
  },
  {
    id: 1,
    name: 'R-21 Mineral',
    rValueWall: 21,
    rValueRoof: 30,
    cost: 3600,
    thicknessVisual: 0.24,
    desc: 'Cuts conductive heat flow ~48%',
  },
  {
    id: 2,
    name: 'R-38 Passive',
    rValueWall: 38,
    rValueRoof: 54,
    cost: 7000,
    thicknessVisual: 0.34,
    desc: 'Passive-house thermal envelope',
  },
];

export const PCM_COST = 4200;
export const STARTING_BUDGET = 19000;
export const COMFORT_TARGET_C = 24.0;
export const BREACH_TEMP_C = 26.2;

// 1 real second = 0.45 simulated hours (~53 seconds per 24-hour tropical day)
export const HOURS_PER_REAL_SEC = 0.45;

// House geometry constants (matching 3D model proportions in meters)
const AREA_ROOF = 72.0; // m^2
const AREA_WALL_SOUTH = 20.0;
const AREA_WALL_NORTH = 22.0;
const AREA_WALL_WEST = 16.0;
const AREA_WALL_EAST = 16.0;
const AREA_WIN_SOUTH = 9.5; // large tropical glazing on front/south facade
const AREA_WIN_WEST = 6.2; // afternoon sun side window
const WIN_HEIGHT = 2.0; // meters
const WIN_SHGC = 0.62; // solar heat gain coefficient

// Convert imperial R-value (ft^2·°F·h/BTU) to SI R-value (m^2·K/W)
function rToSI(rImperial: number): number {
  return rImperial * 0.17611;
}

export function createInitialDesign(): DesignParams {
  return {
    overhangDepth: 0.45,
    overhangAngle: 8,
    roofTier: 0,
    insulationTier: 0,
    pcmEnabled: false,
    louverOpenness: 0.35,
    houseOrientation: 25,
  };
}

export function createInitialSimState(): SimState {
  return {
    day: 1,
    maxDays: 3,
    sandbox: false,
    timeOfDay: 7.5, // Start at 07:30 AM crisp morning light
    simSpeed: 1,
    outdoorTemp: 25.5,
    indoorTemp: 23.8,
    pcmCharge: 0.12,
    solarIrradiance: 320,
    sunElevationDeg: 24,
    sunAzimuthDeg: 95,
    sunDir: [0.9, 0.4, 0.1],
    windSpeed: 3.6,
    acPowerKw: 0,
    totalKwh: 0,
    baselineKwh: 0,
    peakIndoorTemp: 23.8,
    comfortBreachSeconds: 0,
    budget: STARTING_BUDGET,
    spent: 0,
    efficiencyScore: 100,
    stars: 3,
    surfaces: {
      roof: 29,
      wallSouth: 26,
      wallWest: 25,
      wallEast: 28,
      wallNorth: 25,
      windowSouth: 26,
      windowWest: 25,
      floor: 23.8,
      indoor: 23.8,
    },
    flows: {
      roofRadiationW: 0,
      windowRadiationW: 0,
      conductionW: 0,
      convectionW: 0,
      pcmFlowW: 0,
      acCoolingW: 0,
      netHeatW: 0,
      windowShadeFactor: 0.25,
    },
    heatwave: {
      active: false,
      warning: false,
      countdownHours: 0,
      intensityC: 0,
      label: '',
    },
    alarms: [],
  };
}

interface HeatwaveSchedule {
  day: number;
  startHour: number;
  endHour: number;
  peakBoostC: number;
  solarBoost: number;
  label: string;
}

const HEATWAVE_SCHEDULE: HeatwaveSchedule[] = [
  {
    day: 1,
    startHour: 13.0,
    endHour: 16.5,
    peakBoostC: 6.5,
    solarBoost: 1.22,
    label: 'AFTERNOON SOLAR SURGE',
  },
  {
    day: 2,
    startHour: 11.5,
    endHour: 17.0,
    peakBoostC: 9.5,
    solarBoost: 1.32,
    label: 'TROPICAL HEATWAVE',
  },
  {
    day: 3,
    startHour: 10.5,
    endHour: 17.5,
    peakBoostC: 11.8,
    solarBoost: 1.42,
    label: 'EXTREME THERMAL DOME',
  },
];

function evaluateHeatwave(day: number, hour: number): { info: HeatwaveInfo; solarMult: number } {
  // In sandbox mode past day 3, cycle heatwaves every day
  const schedIndex = Math.min(day - 1, HEATWAVE_SCHEDULE.length - 1);
  const sched = HEATWAVE_SCHEDULE[schedIndex];
  const warnStart = sched.startHour - 2.2;

  if (hour >= sched.startHour && hour <= sched.endHour) {
    const progress = (hour - sched.startHour) / (sched.endHour - sched.startHour);
    const envelope = Math.sin(progress * Math.PI);
    const boost = sched.peakBoostC * (0.45 + 0.55 * envelope);
    return {
      info: {
        active: true,
        warning: false,
        countdownHours: Math.max(0, sched.endHour - hour),
        intensityC: boost,
        label: sched.label,
      },
      solarMult: 1 + (sched.solarBoost - 1) * (0.4 + 0.6 * envelope),
    };
  }

  if (hour >= warnStart && hour < sched.startHour) {
    return {
      info: {
        active: false,
        warning: true,
        countdownHours: sched.startHour - hour,
        intensityC: 0,
        label: sched.label,
      },
      solarMult: 1,
    };
  }

  return {
    info: {
      active: false,
      warning: false,
      countdownHours: 0,
      intensityC: 0,
      label: '',
    },
    solarMult: 1,
  };
}

/**
 * Compute geometric shading factor (0 = fully sunlit, 1 = fully shaded)
 * for a vertical window of height WIN_HEIGHT under a projecting overhang.
 */
function computeWindowShading(
  sunElevRad: number,
  cosIncidence: number,
  overhangDepth: number,
  overhangAngleDeg: number
): number {
  if (sunElevRad <= 0.02 || cosIncidence <= 0.02) return 1.0;
  const tiltRad = (overhangAngleDeg * Math.PI) / 180;
  const horizontalReach = overhangDepth * Math.cos(tiltRad);
  const verticalDrop = overhangDepth * Math.sin(tiltRad);
  // Shadow length cast downward on the window plane
  const effectiveProfileTan = Math.tan(sunElevRad) / Math.max(0.25, cosIncidence);
  const shadowHeight = verticalDrop + horizontalReach * effectiveProfileTan;
  return Math.max(0, Math.min(1, shadowHeight / WIN_HEIGHT));
}

export interface StepResult {
  dayCompleted: boolean;
  challengeCompleted: boolean;
  heatwaveStarted: boolean;
  heatwaveWarningStarted: boolean;
  newCriticalAlarm: boolean;
}

export function stepSimulation(
  state: SimState,
  design: DesignParams,
  dtRealSec: number
): StepResult {
  const result: StepResult = {
    dayCompleted: false,
    challengeCompleted: false,
    heatwaveStarted: false,
    heatwaveWarningStarted: false,
    newCriticalAlarm: false,
  };

  if (state.simSpeed <= 0 || dtRealSec <= 0) return result;

  const prevHeatwaveActive = state.heatwave.active;
  const prevHeatwaveWarn = state.heatwave.warning;
  const prevCriticalCount = state.alarms.filter((a) => a.severity === 'critical').length;

  const dtHours = dtRealSec * HOURS_PER_REAL_SEC * state.simSpeed;
  state.timeOfDay += dtHours;

  if (state.timeOfDay >= 24.0) {
    state.timeOfDay -= 24.0;
    state.day += 1;
    result.dayCompleted = true;
    if (!state.sandbox && state.day > state.maxDays) {
      state.day = state.maxDays;
      state.timeOfDay = 24.0;
      state.simSpeed = 0;
      result.challengeCompleted = true;
      return result;
    } else {
      // Award daily efficiency bonus budget
      state.budget += 2500;
    }
  }

  const h = state.timeOfDay;
  const hw = evaluateHeatwave(state.day, h);
  state.heatwave = hw.info;

  if (hw.info.active && !prevHeatwaveActive) result.heatwaveStarted = true;
  if (hw.info.warning && !prevHeatwaveWarn) result.heatwaveWarningStarted = true;

  // 1. Tropical solar geometry (sunrise 06:00, solar noon 12:30, sunset 19:00)
  const daylightPhase = (h - 6.0) / 13.0; // 0 at 6am, 0.5 at 12:30, 1 at 7pm
  const isDay = daylightPhase > 0 && daylightPhase < 1;
  const sunElevRad = isDay ? Math.sin(daylightPhase * Math.PI) * (72 * Math.PI / 180) : -0.15;
  state.sunElevationDeg = (sunElevRad * 180) / Math.PI;

  // Azimuth sweeps East (90°) -> South (180°) -> West (270°)
  const sunAzDeg = isDay ? 82 + daylightPhase * 196 : (h < 6 ? 70 : 290);
  state.sunAzimuthDeg = sunAzDeg;
  const azRad = (sunAzDeg * Math.PI) / 180;

  // Three.js world coordinates: +X = East, -X = West, +Z = South, -Z = North, +Y = Up
  const cosEl = Math.cos(Math.max(0, sunElevRad));
  const sx = Math.sin(azRad) * cosEl;
  const sy = Math.sin(sunElevRad);
  const sz = -Math.cos(azRad) * cosEl;
  state.sunDir = [sx, sy, sz];

  // Solar direct irradiance (W/m^2)
  const rawSolar = isDay ? Math.pow(Math.sin(daylightPhase * Math.PI), 0.85) * 960 * hw.solarMult : 0;
  state.solarIrradiance = rawSolar;

  // 2. Outdoor ambient temperature (°C): cool tropical dawn (~21.5°C), hot afternoon (~33.5°C + heatwave)
  const diurnal = -Math.cos(((h - 4.5) / 24) * Math.PI * 2); // -1 at 4:30am, +1 at 4:30pm
  const baseOutdoor = 27.6 + 5.8 * diurnal;
  state.outdoorTemp = baseOutdoor + hw.info.intensityC;

  // Tropical trade wind breeze (stronger in evening/morning, calmer during peak heatwave)
  const breezeBase = 3.2 + 1.4 * Math.sin(((h + 3) / 24) * Math.PI * 2);
  state.windSpeed = Math.max(1.2, breezeBase * (hw.info.active ? 0.65 : 1.0));

  // 3. Facade normals rotated by houseOrientation
  // At orientation=0: South facade faces +Z (0, 0, 1), West faces -X (-1, 0, 0)
  const rotRad = (design.houseOrientation * Math.PI) / 180;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);

  const rotateNormal = (nx: number, nz: number): [number, number] => [
    nx * cosR + nz * sinR,
    -nx * sinR + nz * cosR,
  ];

  const [nSX, nSZ] = rotateNormal(0, 1);
  const [nNX, nNZ] = rotateNormal(0, -1);
  const [nWX, nWZ] = rotateNormal(-1, 0);
  const [nEX, nEZ] = rotateNormal(1, 0);

  const dotSun = (nx: number, nz: number) => Math.max(0, nx * sx + nz * sz);

  const incSouth = dotSun(nSX, nSZ);
  const incNorth = dotSun(nNX, nNZ);
  const incWest = dotSun(nWX, nWZ);
  const incEast = dotSun(nEX, nEZ);
  const incRoof = Math.max(0, sy);

  // 4. Material properties
  const roofTier = ROOF_TIERS[design.roofTier] ?? ROOF_TIERS[0];
  const insTier = INSULATION_TIERS[design.insulationTier] ?? INSULATION_TIERS[0];
  const rRoofSI = rToSI(insTier.rValueRoof);
  const rWallSI = rToSI(insTier.rValueWall);

  // Sol-air surface temperatures (°C)
  const hOut = 18.0; // exterior convection coefficient W/(m^2·K)
  const wallAbsorptivity = 0.48;
  const roofAbsorptivity = 1.0 - roofTier.albedo;

  const targetRoofTemp = state.outdoorTemp + (rawSolar * incRoof * roofAbsorptivity) / hOut;
  const targetWallS = state.outdoorTemp + (rawSolar * incSouth * wallAbsorptivity) / hOut;
  const targetWallW = state.outdoorTemp + (rawSolar * incWest * wallAbsorptivity) / hOut;
  const targetWallE = state.outdoorTemp + (rawSolar * incEast * wallAbsorptivity) / hOut;
  const targetWallN = state.outdoorTemp + (rawSolar * incNorth * wallAbsorptivity) / hOut;

  // Smooth thermal inertia on exterior surfaces
  const surfAlpha = Math.min(1, dtHours * 2.5);
  state.surfaces.roof += (targetRoofTemp - state.surfaces.roof) * surfAlpha;
  state.surfaces.wallSouth += (targetWallS - state.surfaces.wallSouth) * surfAlpha;
  state.surfaces.wallWest += (targetWallW - state.surfaces.wallWest) * surfAlpha;
  state.surfaces.wallEast += (targetWallE - state.surfaces.wallEast) * surfAlpha;
  state.surfaces.wallNorth += (targetWallN - state.surfaces.wallNorth) * surfAlpha;

  // 5. Heat Transfer Pathways (Watts)
  // A. Roof absorbed solar radiation (for telemetry & arrow visuals)
  const roofAbsorbedW = rawSolar * incRoof * AREA_ROOF * roofAbsorptivity;

  // B. Window solar radiation gain (after overhang shading)
  const shadeSouth = computeWindowShading(sunElevRad, incSouth, design.overhangDepth, design.overhangAngle);
  const shadeWest = computeWindowShading(sunElevRad, incWest, design.overhangDepth, design.overhangAngle);

  const winGainSouthW = rawSolar * incSouth * AREA_WIN_SOUTH * WIN_SHGC * (1 - shadeSouth) + rawSolar * 0.08 * AREA_WIN_SOUTH * 0.25;
  const winGainWestW = rawSolar * incWest * AREA_WIN_WEST * WIN_SHGC * (1 - shadeWest) + rawSolar * 0.08 * AREA_WIN_WEST * 0.25;
  const totalWinRadW = winGainSouthW + winGainWestW;

  state.surfaces.windowSouth += (state.outdoorTemp + (winGainSouthW / AREA_WIN_SOUTH) * 0.045 - state.surfaces.windowSouth) * surfAlpha;
  state.surfaces.windowWest += (state.outdoorTemp + (winGainWestW / AREA_WIN_WEST) * 0.045 - state.surfaces.windowWest) * surfAlpha;

  // Average shading factor across sunlit facades
  const sunlitWeight = incSouth + incWest;
  const avgShade = sunlitWeight > 0.05 ? (shadeSouth * incSouth + shadeWest * incWest) / sunlitWeight : 1.0;

  // C. Conduction Q = (A * dT) / R_SI
  const tIn = state.indoorTemp;
  const qCondRoof = (AREA_ROOF * (state.surfaces.roof - tIn)) / rRoofSI;
  const qCondWalls =
    (AREA_WALL_SOUTH * (state.surfaces.wallSouth - tIn) +
      AREA_WALL_WEST * (state.surfaces.wallWest - tIn) +
      AREA_WALL_EAST * (state.surfaces.wallEast - tIn) +
      AREA_WALL_NORTH * (state.surfaces.wallNorth - tIn)) /
    rWallSI;
  // Window U-value conduction (~2.4 W/m^2·K double-pane)
  const qCondWindows = (AREA_WIN_SOUTH + AREA_WIN_WEST) * 2.1 * (state.outdoorTemp - tIn);
  const totalCondW = qCondRoof + qCondWalls + qCondWindows;

  // D. Cross-Ventilation Convection through Louvers
  // Prevailing tropical breeze blows from East-Southeast; orientation alignment boosts cross-flow
  const windAlign = 0.65 + 0.35 * Math.abs(Math.cos(rotRad - 0.35));
  const airFlowFactor = design.louverOpenness * state.windSpeed * windAlign * 145; // W/K
  const totalConvW = airFlowFactor * (state.outdoorTemp - tIn);

  // Internal baseline appliance/occupant heat load (~240W)
  const internalLoadW = 240;

  // E. Phase-Change Thermal Mass (PCM) latent heat buffer around 23.8°C
  let pcmFlowW = 0;
  if (design.pcmEnabled) {
    const pcmMeltTemp = 23.8;
    const dTPcm = tIn - pcmMeltTemp;
    if (dTPcm > 0.05 && state.pcmCharge < 1.0) {
      // Absorb excess heat into melting PCM
      const absorb = Math.min(2600, dTPcm * 1350);
      pcmFlowW = -absorb;
      state.pcmCharge = Math.min(1.0, state.pcmCharge + (absorb * dtHours) / 14000);
    } else if (dTPcm < -0.15 && state.pcmCharge > 0.0) {
      // Release stored heat when night ventilation cools the house
      const release = Math.min(1600, -dTPcm * 900);
      pcmFlowW = release;
      state.pcmCharge = Math.max(0.0, state.pcmCharge - (release * dtHours) / 14000);
    }
  } else {
    state.pcmCharge = Math.max(0, state.pcmCharge - dtHours * 0.2);
  }

  // F. Active AC Cooling Load (compact 3.6 kW_th unit, COP = 3.2 -> max ~1.125 kW electrical)
  const preAcLoadW = totalWinRadW + totalCondW + totalConvW + internalLoadW + pcmFlowW;
  let acThermalW = 0;
  if (tIn > COMFORT_TARGET_C - 0.1 || (tIn > COMFORT_TARGET_C - 0.4 && preAcLoadW > 400)) {
    const tempErr = Math.max(0, tIn - COMFORT_TARGET_C);
    const demandW = Math.max(0, preAcLoadW) + tempErr * 1600;
    acThermalW = Math.min(3600, Math.max(0, demandW));
  }

  const acElecKw = acThermalW / 3200; // COP = 3.2
  state.acPowerKw = acElecKw;
  state.totalKwh += acElecKw * dtHours;

  // Baseline uninsulated comparison load (for efficiency score & kWh saved)
  const baselineDemandW =
    Math.max(0, (rawSolar * incRoof * 0.84 * AREA_ROOF) / (hOut * rToSI(15)) +
      rawSolar * (incSouth * AREA_WIN_SOUTH + incWest * AREA_WIN_WEST) * 0.45 +
      (AREA_WALL_SOUTH + AREA_WALL_WEST + AREA_WALL_EAST + AREA_WALL_NORTH) * Math.max(0, state.outdoorTemp - 24) / rToSI(11) +
      300);
  state.baselineKwh += (Math.min(4800, baselineDemandW) / 3000) * dtHours;

  // Update Indoor Air Temperature
  // Thermal capacitance of house interior (J/K -> scaled for responsive hours-per-sec sim)
  const interiorCapacitanceWhPerK = design.pcmEnabled ? 1150 : 780;
  const netHeatW = preAcLoadW - acThermalW;
  state.indoorTemp += (netHeatW * dtHours) / interiorCapacitanceWhPerK;
  state.indoorTemp = Math.max(18.0, Math.min(42.0, state.indoorTemp));

  state.surfaces.indoor = state.indoorTemp;
  state.surfaces.floor += (state.indoorTemp - 0.6 - state.surfaces.floor) * surfAlpha;

  if (state.indoorTemp > state.peakIndoorTemp) {
    state.peakIndoorTemp = state.indoorTemp;
  }
  if (state.indoorTemp > BREACH_TEMP_C) {
    state.comfortBreachSeconds += dtRealSec * state.simSpeed;
  }

  state.flows = {
    roofRadiationW: roofAbsorbedW,
    windowRadiationW: totalWinRadW,
    conductionW: totalCondW,
    convectionW: totalConvW,
    pcmFlowW,
    acCoolingW: acThermalW,
    netHeatW,
    windowShadeFactor: avgShade,
  };

  // 6. Compute Efficiency Score & Stars
  const kwhRatio = state.baselineKwh > 0.25 ? state.totalKwh / state.baselineKwh : 0.25;
  const energyScore = Math.max(0, Math.min(100, (1.12 - kwhRatio) * 100));
  const comfortPenalty = Math.min(35, state.comfortBreachSeconds * 1.4);
  state.efficiencyScore = Math.round(Math.max(0, Math.min(100, energyScore - comfortPenalty)));
  state.stars = state.efficiencyScore >= 76 ? 3 : state.efficiencyScore >= 48 ? 2 : 1;

  // 7. Detect Emergency Heat Breaches (tiny dancing digital alarm icons on blueprint!)
  const alarms: AlarmBreach[] = [];

  if (state.surfaces.roof > 45.0) {
    alarms.push({
      id: 'roof',
      label: 'ROOF OVERHEAT',
      hint: 'Apply Cool-Roof Coat or R-38',
      severity: state.surfaces.roof > 54 ? 'critical' : 'warn',
      localPos: [0, 4.15, 0],
    });
  }

  if (winGainSouthW > 1150) {
    alarms.push({
      id: 'window_south',
      label: 'SOUTH SOLAR GAIN',
      hint: 'Extend overhang or tilt angle',
      severity: winGainSouthW > 1900 ? 'critical' : 'warn',
      localPos: [0.3, 1.85, 3.15],
    });
  }

  if (winGainWestW > 950) {
    alarms.push({
      id: 'window_west',
      label: 'WEST WINDOW GLARE',
      hint: 'Rotate house or deepen shade',
      severity: winGainWestW > 1550 ? 'critical' : 'warn',
      localPos: [-4.25, 1.85, 0.2],
    });
  }

  if (totalConvW > 900 && design.louverOpenness > 0.25) {
    alarms.push({
      id: 'louvers',
      label: 'HOT AIR INFILTRATION',
      hint: 'Close louvers during hot peak!',
      severity: totalConvW > 1600 ? 'critical' : 'warn',
      localPos: [4.25, 2.55, -0.4],
    });
  }

  if (qCondWalls > 850) {
    alarms.push({
      id: 'wall',
      label: 'WALL CONDUCTION',
      hint: 'Upgrade Wall Insulation R-Value',
      severity: qCondWalls > 1350 ? 'critical' : 'warn',
      localPos: [-4.15, 1.6, -2.1],
    });
  }

  if (state.indoorTemp > BREACH_TEMP_C) {
    alarms.push({
      id: 'indoor',
      label: `INTERIOR ${state.indoorTemp.toFixed(1)}°C`,
      hint: 'Thermal comfort threshold breached',
      severity: 'critical',
      localPos: [0.2, 2.3, 0.2],
    });
  }

  state.alarms = alarms;
  const newCritCount = alarms.filter((a) => a.severity === 'critical').length;
  if (newCritCount > prevCriticalCount) {
    result.newCriticalAlarm = true;
  }

  return result;
}
