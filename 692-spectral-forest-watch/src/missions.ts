import type { CellSample, GridCell, MissionConfig, ZoneClass } from './types';

const COL_LABELS = 'ABCDEFGHIJ';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeNdvi(red: number, nir: number): number {
  const denom = nir + red;
  if (denom <= 0.0001) return 0;
  return round2((nir - red) / denom);
}

export function classifyNdvi(ndvi: number, isWater: boolean): ZoneClass {
  if (isWater) return 'water';
  if (ndvi >= 0.55) return 'healthy';
  if (ndvi >= 0.20) return 'drought';
  return 'logging';
}

function makeSample(zoneClass: ZoneClass, seed: number, exactPair?: [number, number]): CellSample {
  if (exactPair) {
    const [red, nir] = exactPair;
    return {
      red: round2(red),
      nir: round2(nir),
      ndvi: computeNdvi(red, nir),
      zoneClass,
    };
  }
  // Deterministic subtle variation per cell
  const jitter = ((Math.sin(seed * 12.9898) * 43758.5453) % 1 + 1) % 1;
  const jitter2 = ((Math.sin(seed * 78.233 + 1.7) * 24634.6345) % 1 + 1) % 1;

  if (zoneClass === 'water') {
    const red = round2(0.14 + jitter * 0.06);
    const nir = round2(0.05 + jitter2 * 0.04);
    return { red, nir, ndvi: computeNdvi(red, nir), zoneClass: 'water' };
  }
  if (zoneClass === 'healthy') {
    const red = round2(0.08 + jitter * 0.06);
    const nir = round2(0.68 + jitter2 * 0.16);
    return { red, nir, ndvi: computeNdvi(red, nir), zoneClass: 'healthy' };
  }
  if (zoneClass === 'drought') {
    const red = round2(0.24 + jitter * 0.08);
    const nir = round2(0.50 + jitter2 * 0.10);
    return { red, nir, ndvi: computeNdvi(red, nir), zoneClass: 'drought' };
  }
  // logging / cleared soil
  const red = round2(0.36 + jitter * 0.08);
  const nir = round2(0.41 + jitter2 * 0.07);
  return { red, nir, ndvi: computeNdvi(red, nir), zoneClass: 'logging' };
}

interface MissionBlueprint {
  id: string;
  index: number;
  name: string;
  regionSubtitle: string;
  imagePath: string;
  cellAreaKm2: number;
  year1Label: string;
  year2Label: string;
  waterCoords: string[];
  // Year 1 non-healthy overrides
  pass1Drought: string[];
  pass1Logging: string[];
  // Year 2 non-healthy overrides (changes relative to Year 1 are auto-derived)
  pass2Drought: string[];
  pass2Logging: string[];
  // Flagged Year 2 zones with exact clean Red/NIR pairs for crisp math
  flaggedPairs: Record<string, { red: number; nir: number; cls: ZoneClass }>;
  flareTriggerAfterVerified: number;
  flareTarget: { freq: number; amp: number; phase: number };
}

const BLUEPRINTS: MissionBlueprint[] = [
  {
    id: 'emerald_basin',
    index: 0,
    name: 'Emerald Basin',
    regionSubtitle: 'Tropical Rainforest — Logging Patrol',
    imagePath: 'assets/backgrounds/biome_amazon.png',
    cellAreaKm2: 1,
    year1Label: '2024',
    year2Label: '2025',
    // Diagonal river matching biome_amazon.png (bottom-left to top-right)
    waterCoords: [
      'A10', 'B9', 'B10', 'C8', 'C9', 'D7', 'D8', 'E6', 'E7',
      'F5', 'F6', 'G4', 'G5', 'H3', 'H4', 'I2', 'J1', 'J2',
    ],
    pass1Drought: ['B3', 'C3', 'B4'], // 3 cells stressed in Yr 1; B4 & C3 recover in Yr 2!
    pass1Logging: ['G8', 'H8'], // Pre-existing clearing in Yr 1
    // Year 2: 4 NEW logging cells (F8, F9, G9, H9), 3 NEW drought cells (A2, B2, C2), 2 REGROWTH cells (B4, C3)
    pass2Drought: ['B3', 'A2', 'B2', 'C2'],
    pass2Logging: ['G8', 'H8', 'F8', 'F9', 'G9', 'H9'],
    flaggedPairs: {
      // (0.40 - 0.34) / (0.40 + 0.34) = 0.06 / 0.74 = 0.08 -> Illegal Logging
      F8: { red: 0.34, nir: 0.40, cls: 'logging' },
      // (0.56 - 0.24) / (0.56 + 0.24) = 0.32 / 0.80 = 0.40 -> Drought Stress
      B2: { red: 0.24, nir: 0.56, cls: 'drought' },
      // (0.76 - 0.14) / (0.76 + 0.14) = 0.62 / 0.90 = 0.69 -> Healthy Canopy / Regrowth
      C3: { red: 0.14, nir: 0.76, cls: 'healthy' },
    },
    flareTriggerAfterVerified: 1,
    flareTarget: { freq: 3.0, amp: 0.75, phase: 1.6 },
  },
  {
    id: 'estuary_delta',
    index: 1,
    name: 'Estuary Delta',
    regionSubtitle: 'Coastal Mangrove — Regrowth Survey',
    imagePath: 'assets/backgrounds/biome_mangrove.png',
    cellAreaKm2: 2,
    year1Label: '2024',
    year2Label: '2025',
    // Coastal ocean along right side + estuary channels matching biome_mangrove.png
    waterCoords: [
      'I1', 'J1', 'I2', 'J2', 'I3', 'J3', 'I4', 'J4', 'I5', 'J5',
      'I6', 'J6', 'I7', 'J7', 'I8', 'J8', 'I9', 'J9', 'I10', 'J10',
      'H5', 'H6', 'G6', 'F7', 'E8',
    ],
    // Yr 1 had 5 degraded/cleared coastal plots & 2 drought plots
    pass1Drought: ['C2', 'D2', 'C3', 'D3'],
    pass1Logging: ['B7', 'B8', 'C8', 'F4'],
    // Yr 2: 3 NEW logging (A4, A5, B5), 2 NEW drought (E2, E3), 4 REGROWTH (C2, D2, C3, F4)
    pass2Drought: ['D3', 'E2', 'E3'],
    pass2Logging: ['B7', 'B8', 'C8', 'A4', 'A5', 'B5'],
    flaggedPairs: {
      // (0.45 - 0.35) / (0.45 + 0.35) = 0.10 / 0.80 = 0.13 -> Illegal Logging
      A4: { red: 0.35, nir: 0.45, cls: 'logging' },
      // (0.54 - 0.26) / (0.54 + 0.26) = 0.28 / 0.80 = 0.35 -> Drought Stress
      E2: { red: 0.26, nir: 0.54, cls: 'drought' },
      // (0.80 - 0.10) / (0.80 + 0.10) = 0.70 / 0.90 = 0.78 -> Mangrove Regrowth
      F4: { red: 0.10, nir: 0.80, cls: 'healthy' },
      // (0.72 - 0.18) / (0.72 + 0.18) = 0.54 / 0.90 = 0.60 -> Mangrove Regrowth
      C2: { red: 0.18, nir: 0.72, cls: 'healthy' },
    },
    flareTriggerAfterVerified: 2,
    flareTarget: { freq: 3.8, amp: 0.65, phase: 3.1 },
  },
  {
    id: 'highland_watershed',
    index: 2,
    name: 'Highland Watershed',
    regionSubtitle: 'Montane Conifers — Drought Watch',
    imagePath: 'assets/backgrounds/biome_highland.png',
    cellAreaKm2: 2,
    year1Label: '2024',
    year2Label: '2025',
    // Winding alpine streams
    waterCoords: [
      'A5', 'B5', 'C6', 'D6', 'E7', 'F6', 'G5', 'H4', 'I4', 'J3',
    ],
    pass1Drought: ['C2', 'D2', 'E2'],
    pass1Logging: ['H8', 'I8'],
    // Yr 2: 3 NEW logging (G8, G9, H9), 4 NEW drought (B8, C8, D8, E8), 3 REGROWTH (C2, D2, E2)
    pass2Drought: ['B8', 'C8', 'D8', 'E8'],
    pass2Logging: ['H8', 'I8', 'G8', 'G9', 'H9'],
    flaggedPairs: {
      // (0.42 - 0.38) / (0.42 + 0.38) = 0.04 / 0.80 = 0.05 -> Illegal Logging
      G8: { red: 0.38, nir: 0.42, cls: 'logging' },
      // (0.50 - 0.25) / (0.50 + 0.25) = 0.25 / 0.75 = 0.33 -> Drought Stress
      C8: { red: 0.25, nir: 0.50, cls: 'drought' },
      // (0.60 - 0.30) / (0.60 + 0.30) = 0.30 / 0.90 = 0.33 -> Drought Stress
      E8: { red: 0.30, nir: 0.60, cls: 'drought' },
      // (0.75 - 0.15) / (0.75 + 0.15) = 0.60 / 0.90 = 0.67 -> Healthy Canopy / Regrowth
      D2: { red: 0.15, nir: 0.75, cls: 'healthy' },
    },
    flareTriggerAfterVerified: 2,
    flareTarget: { freq: 2.4, amp: 0.85, phase: 4.5 },
  },
];

export function buildMission(index: number): MissionConfig {
  const bp = BLUEPRINTS[index % BLUEPRINTS.length];
  const gridSize = 10;
  const waterSet = new Set(bp.waterCoords);
  const p1Drought = new Set(bp.pass1Drought);
  const p1Logging = new Set(bp.pass1Logging);
  const p2Drought = new Set(bp.pass2Drought);
  const p2Logging = new Set(bp.pass2Logging);

  const cells: GridCell[] = [];
  let newLoggingCells = 0;
  let newDroughtCells = 0;
  let regrowthCells = 0;

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      const coord = `${COL_LABELS[col]}${row + 1}`;
      const seed = (bp.index + 1) * 131 + row * 17 + col * 7;

      const isWater = waterSet.has(coord);
      const cls1: ZoneClass = isWater
        ? 'water'
        : p1Logging.has(coord)
          ? 'logging'
          : p1Drought.has(coord)
            ? 'drought'
            : 'healthy';

      const flaggedInfo = bp.flaggedPairs[coord];
      const cls2: ZoneClass = flaggedInfo
        ? flaggedInfo.cls
        : isWater
          ? 'water'
          : p2Logging.has(coord)
            ? 'logging'
            : p2Drought.has(coord)
              ? 'drought'
              : 'healthy';

      const pass1 = makeSample(cls1, seed);
      const pass2 = flaggedInfo
        ? makeSample(cls2, seed + 50, [flaggedInfo.red, flaggedInfo.nir])
        : makeSample(cls2, seed + 50);

      let changeType: GridCell['changeType'] = 'none';
      if (cls1 !== cls2 && !isWater) {
        if (cls2 === 'logging') {
          changeType = 'logging';
          newLoggingCells++;
        } else if (cls2 === 'drought') {
          changeType = 'drought';
          newDroughtCells++;
        } else if (cls2 === 'healthy') {
          changeType = 'regrowth';
          regrowthCells++;
        }
      }

      cells.push({
        col,
        row,
        coord,
        pass1,
        pass2,
        flagged: Boolean(flaggedInfo),
        verified: false,
        changeType,
      });
    }
  }

  return {
    id: bp.id,
    index: bp.index,
    name: bp.name,
    regionSubtitle: bp.regionSubtitle,
    imagePath: bp.imagePath,
    cellAreaKm2: bp.cellAreaKm2,
    year1Label: bp.year1Label,
    year2Label: bp.year2Label,
    gridSize,
    cells,
    expectedChangesKm2: {
      logging: newLoggingCells * bp.cellAreaKm2,
      drought: newDroughtCells * bp.cellAreaKm2,
      regrowth: regrowthCells * bp.cellAreaKm2,
    },
    flareTriggerAfterVerified: bp.flareTriggerAfterVerified,
    flareTarget: { ...bp.flareTarget },
  };
}

export const TOTAL_MISSIONS = BLUEPRINTS.length;
