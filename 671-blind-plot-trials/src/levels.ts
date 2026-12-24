import { BlockId, LevelConfig, PlotState, TrialResult } from './types';

export const MUTANT_PLANT_NAMES = [
  'Lumina Lotus',
  'Prism Melon',
  'Starlight Fern',
  'Aether Berry',
  'Chroma Orchid',
  'Nova Kale',
  'Solaris Fig',
  'Crystal Clove',
  'Aurora Mint',
  'Nebula Plum',
  'Veloce Vine',
  'Radiant Sage',
];

export const LEVELS: LevelConfig[] = [
  {
    index: 0,
    shortTitle: 'Trial 1/4',
    title: 'Observational vs. Randomized',
    conceptTag: 'Confounding Sunlight',
    rows: 2,
    cols: 4,
    hasDiagnoseStep: true,
    naiveClaim: 'Observational Report: "Bio-Fertilizer boosted yield by +68%!"',
    diagnosePrompt: 'Inspect the greenhouse plots. Why can we NOT prove causation from this observational setup?',
    choices: [
      {
        id: 'sun_confound',
        text: 'Sunlight confounds treatment — all Bio-Fertilizer plots are in Full Sun while Control plots are in Shade.',
        correct: true,
        feedback: 'Spot on! Sunlight boosts yield on its own, so we cannot separate fertilizer from sun exposure.',
      },
      {
        id: 'soil_bad',
        text: 'The loam soil is too dry for plants to grow at all.',
        correct: false,
        feedback: 'Look at the soil badges: every plot has identical Rich Loam. Check the sunlight rows!',
      },
      {
        id: 'too_many',
        text: 'Eight plots are too many for a scientific experiment.',
        correct: false,
        feedback: 'More replicates actually improve statistical power! Compare where Treatment vs. Control were placed.',
      },
    ],
    requiresPlacebo: false,
    requiresBlinding: false,
    requiresBlocking: false,
    minReplicatesPerGroup: 3,
    hasFrost: false,
    trialDuration: 5.5,
    frostWaves: [],
    setupHint: 'Randomize (or balance) Bio-Fertilizer & Control across Sunny and Shaded rows, then Run Trial.',
    plotLayout: [
      { row: 0, col: 0, sunlight: 'sunny', soil: 'loam', initialAssignment: 'bio' },
      { row: 0, col: 1, sunlight: 'sunny', soil: 'loam', initialAssignment: 'bio' },
      { row: 0, col: 2, sunlight: 'sunny', soil: 'loam', initialAssignment: 'bio' },
      { row: 0, col: 3, sunlight: 'sunny', soil: 'loam', initialAssignment: 'bio' },
      { row: 1, col: 0, sunlight: 'shaded', soil: 'loam', initialAssignment: 'control' },
      { row: 1, col: 1, sunlight: 'shaded', soil: 'loam', initialAssignment: 'control' },
      { row: 1, col: 2, sunlight: 'shaded', soil: 'loam', initialAssignment: 'control' },
      { row: 1, col: 3, sunlight: 'shaded', soil: 'loam', initialAssignment: 'control' },
    ],
  },
  {
    index: 1,
    shortTitle: 'Trial 2/4',
    title: 'Placebo & Double-Blinding',
    conceptTag: 'Observer & Care Bias',
    rows: 2,
    cols: 4,
    hasDiagnoseStep: true,
    naiveClaim: 'Unblinded Lab Note: "Caretakers eagerly misted labeled Bio-Fertilizer plots extra!"',
    diagnosePrompt: 'Sunlight and soil are uniform now. What hidden bias still threatens causal validity?',
    choices: [
      {
        id: 'unblinded_bias',
        text: 'No Placebo & Unblinded — caretakers give extra care to plots labeled Bio-Fertilizer.',
        correct: true,
        feedback: 'Exactly! Add an inert Placebo Mist control and enable Double-Blind coding so every plot gets identical care.',
      },
      {
        id: 'shade_issue',
        text: 'Half the greenhouse is stuck in deep shade.',
        correct: false,
        feedback: 'All 8 plots are Sunny Rich Loam here. Notice the bold Bio-Fertilizer labels visible to caretakers!',
      },
      {
        id: 'need_frost',
        text: 'Plants need cold frost to absorb nutrients.',
        correct: false,
        feedback: 'Frost damages petals! Think about how knowing the treatment label changes caretaker behavior.',
      },
    ],
    requiresPlacebo: true,
    requiresBlinding: true,
    requiresBlocking: false,
    minReplicatesPerGroup: 3,
    hasFrost: false,
    trialDuration: 5.5,
    frostWaves: [],
    setupHint: 'Assign Bio-Fertilizer & Placebo Mist, enable Double-Blind Coding, Randomize, then Run Trial.',
    plotLayout: [
      { row: 0, col: 0, sunlight: 'sunny', soil: 'loam', initialAssignment: 'bio' },
      { row: 0, col: 1, sunlight: 'sunny', soil: 'loam', initialAssignment: 'control' },
      { row: 0, col: 2, sunlight: 'sunny', soil: 'loam', initialAssignment: 'bio' },
      { row: 0, col: 3, sunlight: 'sunny', soil: 'loam', initialAssignment: 'control' },
      { row: 1, col: 0, sunlight: 'sunny', soil: 'loam', initialAssignment: 'control' },
      { row: 1, col: 1, sunlight: 'sunny', soil: 'loam', initialAssignment: 'bio' },
      { row: 1, col: 2, sunlight: 'sunny', soil: 'loam', initialAssignment: 'control' },
      { row: 1, col: 3, sunlight: 'sunny', soil: 'loam', initialAssignment: 'bio' },
    ],
  },
  {
    index: 2,
    shortTitle: 'Trial 3/4',
    title: 'Blocking & Replication',
    conceptTag: 'Randomized Block Design',
    rows: 3,
    cols: 4,
    hasDiagnoseStep: true,
    naiveClaim: 'Mixed Field Data: "Yield noise is huge across Sunny Loam, Sunny Sand, and Shaded Sand!"',
    diagnosePrompt: 'Three distinct Sunlight + Soil habitats exist. How should we structure this 12-plot trial?',
    choices: [
      {
        id: 'block_design',
        text: 'Group matching Sunlight + Soil plots into homogeneous Blocks (A, B, C), then randomize replicates inside each block.',
        correct: true,
        feedback: 'Brilliant! Blocking removes habitat variance, and 2+ replicates per group inside each block confirm causation.',
      },
      {
        id: 'single_plot',
        text: 'Test only 1 Bio-Fertilizer plot and 1 Placebo plot to keep it simple.',
        correct: false,
        feedback: 'Without replication, random chance or a single bad plot can skew the whole result.',
      },
      {
        id: 'mix_blocks',
        text: 'Put all Sandy plots in Placebo and all Loam plots in Bio-Fertilizer.',
        correct: false,
        feedback: 'That would confound soil fertility with the bio-fertilizer!',
      },
    ],
    requiresPlacebo: true,
    requiresBlinding: true,
    requiresBlocking: true,
    minReplicatesPerGroup: 2,
    hasFrost: false,
    trialDuration: 6.0,
    frostWaves: [],
    setupHint: 'Assign matching rows to Blocks A, B & C, enable Double-Blind, Randomize Within Blocks, then Run Trial.',
    plotLayout: [
      // Row 0: Sunny + Rich Loam
      { row: 0, col: 0, sunlight: 'sunny', soil: 'loam', initialAssignment: 'none' },
      { row: 0, col: 1, sunlight: 'sunny', soil: 'loam', initialAssignment: 'none' },
      { row: 0, col: 2, sunlight: 'sunny', soil: 'loam', initialAssignment: 'none' },
      { row: 0, col: 3, sunlight: 'sunny', soil: 'loam', initialAssignment: 'none' },
      // Row 1: Sunny + Sandy
      { row: 1, col: 0, sunlight: 'sunny', soil: 'sandy', initialAssignment: 'none' },
      { row: 1, col: 1, sunlight: 'sunny', soil: 'sandy', initialAssignment: 'none' },
      { row: 1, col: 2, sunlight: 'sunny', soil: 'sandy', initialAssignment: 'none' },
      { row: 1, col: 3, sunlight: 'sunny', soil: 'sandy', initialAssignment: 'none' },
      // Row 2: Shaded + Sandy
      { row: 2, col: 0, sunlight: 'shaded', soil: 'sandy', initialAssignment: 'none' },
      { row: 2, col: 1, sunlight: 'shaded', soil: 'sandy', initialAssignment: 'none' },
      { row: 2, col: 2, sunlight: 'shaded', soil: 'sandy', initialAssignment: 'none' },
      { row: 2, col: 3, sunlight: 'shaded', soil: 'sandy', initialAssignment: 'none' },
    ],
  },
  {
    index: 3,
    shortTitle: 'Trial 4/4',
    title: 'Frost Waves & Final Trial',
    conceptTag: 'Live Thermal Defense',
    rows: 3,
    cols: 4,
    hasDiagnoseStep: false,
    naiveClaim: '',
    diagnosePrompt: '',
    choices: [],
    requiresPlacebo: true,
    requiresBlinding: true,
    requiresBlocking: true,
    minReplicatesPerGroup: 2,
    hasFrost: true,
    trialDuration: 14.0,
    frostWaves: [
      { startTime: 2.2, duration: 3.4, targetRow: 0 },
      { startTime: 6.2, duration: 3.4, targetRow: 2 },
      { startTime: 9.8, duration: 3.4, targetRow: 1 },
    ],
    setupHint: 'Configure Blocks A/B/C, Double-Blind Placebo & Randomize — then tap Row Heaters during Frost Waves!',
    plotLayout: [
      { row: 0, col: 0, sunlight: 'sunny', soil: 'loam', initialAssignment: 'none' },
      { row: 0, col: 1, sunlight: 'sunny', soil: 'loam', initialAssignment: 'none' },
      { row: 0, col: 2, sunlight: 'sunny', soil: 'loam', initialAssignment: 'none' },
      { row: 0, col: 3, sunlight: 'sunny', soil: 'loam', initialAssignment: 'none' },
      { row: 1, col: 0, sunlight: 'sunny', soil: 'sandy', initialAssignment: 'none' },
      { row: 1, col: 1, sunlight: 'sunny', soil: 'sandy', initialAssignment: 'none' },
      { row: 1, col: 2, sunlight: 'sunny', soil: 'sandy', initialAssignment: 'none' },
      { row: 1, col: 3, sunlight: 'sunny', soil: 'sandy', initialAssignment: 'none' },
      { row: 2, col: 0, sunlight: 'shaded', soil: 'sandy', initialAssignment: 'none' },
      { row: 2, col: 1, sunlight: 'shaded', soil: 'sandy', initialAssignment: 'none' },
      { row: 2, col: 2, sunlight: 'shaded', soil: 'sandy', initialAssignment: 'none' },
      { row: 2, col: 3, sunlight: 'shaded', soil: 'sandy', initialAssignment: 'none' },
    ],
  },
];

export function createInitialPlots(level: LevelConfig): PlotState[] {
  return level.plotLayout.map((p, idx) => ({
    id: idx,
    row: p.row,
    col: p.col,
    sunlight: p.sunlight,
    soil: p.soil,
    assignment: p.initialAssignment,
    block: 'none',
    blindCode: `P-${String.fromCharCode(65 + p.row)}${p.col + 1}`,
    growth: level.hasDiagnoseStep && p.initialAssignment !== 'none' ? 0.72 : 0.08,
    yieldKg: 0,
    frozen: false,
    frostExposure: 0,
    harvested: false,
    mutantName: MUTANT_PLANT_NAMES[idx % MUTANT_PLANT_NAMES.length],
  }));
}

export function evaluateSetupChecks(
  level: LevelConfig,
  plots: PlotState[],
  blindEnabled: boolean
): TrialResult['checks'] {
  const bioPlots = plots.filter((p) => p.assignment === 'bio');
  const ctrlType = level.requiresPlacebo ? 'placebo' : 'control';
  const ctrlPlots = plots.filter((p) => p.assignment === ctrlType || (!level.requiresPlacebo && p.assignment === 'placebo'));

  const placeboUsed = !level.requiresPlacebo || plots.filter((p) => p.assignment === 'placebo').length >= level.minReplicatesPerGroup;
  const blinded = !level.requiresBlinding || blindEnabled;

  // Check homogeneous blocking if required
  let blocksHomogeneous = true;
  if (level.requiresBlocking) {
    const usedBlocks: BlockId[] = ['A', 'B', 'C'];
    const allAssignedToBlock = plots.every((p) => p.block !== 'none');
    if (!allAssignedToBlock) {
      blocksHomogeneous = false;
    } else {
      for (const b of usedBlocks) {
        const bp = plots.filter((p) => p.block === b);
        if (bp.length < 2) {
          blocksHomogeneous = false;
          break;
        }
        const refSun = bp[0].sunlight;
        const refSoil = bp[0].soil;
        if (!bp.every((p) => p.sunlight === refSun && p.soil === refSoil)) {
          blocksHomogeneous = false;
          break;
        }
      }
    }
  }

  // Check balance / non-confounded randomization across environmental strata
  let randomizedOrBalanced = bioPlots.length >= level.minReplicatesPerGroup && ctrlPlots.length >= level.minReplicatesPerGroup;
  if (randomizedOrBalanced) {
    // Group by environment trait key (sunlight|soil)
    const strata = new Map<string, PlotState[]>();
    for (const p of plots) {
      const key = `${p.sunlight}|${p.soil}`;
      const list = strata.get(key) ?? [];
      list.push(p);
      strata.set(key, list);
    }
    for (const group of strata.values()) {
      const bCount = group.filter((p) => p.assignment === 'bio').length;
      const cCount = group.filter((p) => p.assignment === ctrlType || (!level.requiresPlacebo && p.assignment === 'placebo')).length;
      if (bCount === 0 || cCount === 0) {
        randomizedOrBalanced = false;
        break;
      }
      if (Math.abs(bCount - cCount) > 1) {
        randomizedOrBalanced = false;
        break;
      }
    }
  }

  // Check replication (in blocked designs, at least 2 per treatment per block)
  let replicated = bioPlots.length >= level.minReplicatesPerGroup && ctrlPlots.length >= level.minReplicatesPerGroup;
  if (level.requiresBlocking && blocksHomogeneous) {
    for (const b of ['A', 'B', 'C'] as BlockId[]) {
      const bp = plots.filter((p) => p.block === b);
      const bBio = bp.filter((p) => p.assignment === 'bio').length;
      const bCtrl = bp.filter((p) => p.assignment === 'placebo').length;
      if (bBio < 2 || bCtrl < 2) {
        replicated = false;
        break;
      }
    }
  }

  const frozenCount = plots.filter((p) => p.frozen).length;
  const frostSurvived = !level.hasFrost || frozenCount <= 2;

  return {
    randomizedOrBalanced,
    placeboUsed,
    blinded,
    blocksHomogeneous,
    replicated,
    frostSurvived,
  };
}

export function simulateTrialResult(
  level: LevelConfig,
  plots: PlotState[],
  blindEnabled: boolean
): TrialResult {
  const checks = evaluateSetupChecks(level, plots, blindEnabled);
  const frozenCount = plots.filter((p) => p.frozen).length;

  // Deterministic seeded-like micro-noise per plot so repeated runs feel natural yet reliable
  for (const p of plots) {
    const sunBonus = p.sunlight === 'sunny' ? 4.2 : 0.0;
    const soilBonus = p.soil === 'loam' ? 2.6 : 0.0;
    const bioTrueEffect = p.assignment === 'bio' ? 3.8 : 0.0;
    const unblindBias = !blindEnabled && p.assignment === 'bio' ? 1.4 : 0.0;
    const microNoise = ((p.id * 37 + 11) % 7 - 3) * 0.16;
    let rawYield = 6.2 + sunBonus + soilBonus + bioTrueEffect + unblindBias + microNoise;
    if (p.frozen) {
      rawYield *= 0.28;
    }
    p.yieldKg = Math.max(1.2, Number(rawYield.toFixed(1)));
  }

  const bioPlots = plots.filter((p) => p.assignment === 'bio');
  const ctrlPlots = plots.filter((p) => p.assignment === 'placebo' || p.assignment === 'control');

  const bioMean = bioPlots.length
    ? Number((bioPlots.reduce((s, p) => s + p.yieldKg, 0) / bioPlots.length).toFixed(1))
    : 0;
  const controlMean = ctrlPlots.length
    ? Number((ctrlPlots.reduce((s, p) => s + p.yieldKg, 0) / ctrlPlots.length).toFixed(1))
    : 0;
  const diffKg = Number((bioMean - controlMean).toFixed(1));

  const valid =
    checks.randomizedOrBalanced &&
    checks.placeboUsed &&
    checks.blinded &&
    checks.blocksHomogeneous &&
    checks.replicated &&
    checks.frostSurvived;

  let pValue = 0.008;
  let verdictTitle = 'CAUSATION CONFIRMED!';
  let verdictReason = 'Valid experimental controls isolate the true Bio-Fertilizer yield boost.';

  if (!valid) {
    pValue = 0.34;
    verdictTitle = 'CONFOUNDED / INVALID TRIAL';
    if (!checks.frostSurvived) {
      pValue = 0.21;
      verdictReason = `${frozenCount} mutant plots froze during the frost wave, ruining statistical power. Activate Row Heaters in time!`;
    } else if (!checks.blocksHomogeneous) {
      verdictReason = 'Blocks mix different Sunlight or Soil zones! Assign each homogeneous row to its own Block (A, B, C).';
    } else if (!checks.placeboUsed) {
      verdictReason = 'Missing Placebo Mist control group! Assign Placebo Mist so control plots receive equal misting.';
    } else if (!checks.blinded) {
      verdictReason = 'Trial is Unblinded! Enable Double-Blind Coding so caretakers cannot favor labeled plots.';
    } else if (!checks.randomizedOrBalanced) {
      verdictReason = 'Treatment is confounded with Sunlight/Soil! Randomize so Bio-Fertilizer & Control appear in every zone.';
    } else if (!checks.replicated) {
      verdictReason = 'Insufficient replication! Ensure at least 2 replicates per treatment group inside every block.';
    }
  } else {
    pValue = level.index === 0 ? 0.018 : level.index === 1 ? 0.009 : level.index === 2 ? 0.003 : 0.0008;
    if (level.index === 3) {
      verdictTitle = 'CAUSATION PROVEN — PEER REVIEW PASSED!';
      verdictReason = 'All 4 methodological pillars upheld and mutant blooms protected from frost. Welcome to the Crop Festival!';
    }
  }

  return {
    valid,
    bioMean,
    controlMean,
    diffKg,
    pValue,
    frozenCount,
    verdictTitle,
    verdictReason,
    checks,
  };
}
