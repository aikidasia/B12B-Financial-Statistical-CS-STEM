import type { DrawResult, PopulationDot, SamplingMethod, SurveyCase } from '../types';

export const GRID_COLS = 12;
export const GRID_ROWS = 10;
export const TOTAL_POP = GRID_COLS * GRID_ROWS; // 120
export const SAMPLE_SIZE = 24;

/** Simple Mulberry32 seeded PRNG for reproducible layouts & simulations */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build the 120-dot population grid for a given case.
 * Dots are arranged spatially in stratum blocks (left-to-right / neighborhood clusters)
 * so Convenience and Voluntary-Response draws visibly cluster in biased pockets!
 */
export function buildPopulationGrid(surveyCase: SurveyCase): {
  dots: PopulationDot[];
  trueSupportPct: number;
} {
  const rng = createRng(surveyCase.id * 9187 + 1337);
  const [sA, sB, sC] = surveyCase.strata;

  // Assign strata column-first so Stratum A forms a clear left neighborhood,
  // Stratum B forms the middle belt, and Stratum C forms the right belt.
  const stratumSequence: Array<'A' | 'B' | 'C'> = [];
  for (let i = 0; i < sA.count; i++) stratumSequence.push('A');
  for (let i = 0; i < sB.count; i++) stratumSequence.push('B');
  for (let i = 0; i < sC.count; i++) stratumSequence.push('C');

  const stratumMap = { A: sA, B: sB, C: sC };

  // Pre-compute exact support booleans per stratum so true population % is rock-solid
  const supportPools: Record<'A' | 'B' | 'C', boolean[]> = { A: [], B: [], C: [] };
  (['A', 'B', 'C'] as const).forEach((id) => {
    const def = stratumMap[id];
    const yesCount = Math.round(def.count * def.supportRate);
    const arr: boolean[] = [];
    for (let i = 0; i < def.count; i++) arr.push(i < yesCount);
    // Shuffle deterministically within stratum
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    supportPools[id] = arr;
  });

  const poolIdx = { A: 0, B: 0, C: 0 };
  const dots: PopulationDot[] = new Array(TOTAL_POP);

  // Fill column-major so strata form cohesive vertical bands on the 12x10 grid
  let seqIdx = 0;
  for (let col = 0; col < GRID_COLS; col++) {
    for (let row = 0; row < GRID_ROWS; row++) {
      const index = row * GRID_COLS + col;
      const stratumId = stratumSequence[seqIdx++] ?? 'C';
      const def = stratumMap[stratumId];
      const supports = supportPools[stratumId][poolIdx[stratumId]++] ?? false;
      const hr = surveyCase.hotspotRect;
      const inHotspot = col >= hr.col0 && col <= hr.col1 && row >= hr.row0 && row <= hr.row1;

      // Voluntary response: vocal opponents (or vocal stratum A) self-select heavily
      let vocalWeight = 1;
      if (surveyCase.proposedMethod === 'voluntary') {
        if (stratumId === 'A' && !supports) {
          vocalWeight = 16; // angry/vocal self-selectors
        } else if (!supports) {
          vocalWeight = 6;
        } else {
          vocalWeight = 0.6;
        }
      } else if (inHotspot) {
        vocalWeight = 10;
      }

      dots[index] = {
        index,
        col,
        row,
        stratumId,
        colorInt: def.colorInt,
        supports,
        inHotspot,
        vocalWeight,
      };
    }
  }

  const totalYes = dots.filter((d) => d.supports).length;
  const trueSupportPct = Math.round((totalYes / TOTAL_POP) * 100);
  return { dots, trueSupportPct };
}

function sampleWithoutReplacement<T>(items: T[], count: number, rng: () => number): T[] {
  const copy = items.slice();
  const n = Math.min(count, copy.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function weightedSampleWithoutReplacement(
  dots: PopulationDot[],
  count: number,
  rng: () => number,
): PopulationDot[] {
  const pool = dots.slice();
  const picked: PopulationDot[] = [];
  for (let k = 0; k < count && pool.length > 0; k++) {
    let totalW = 0;
    for (const d of pool) totalW += d.vocalWeight;
    let r = rng() * totalW;
    let chosenIdx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].vocalWeight;
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picked.push(pool[chosenIdx]);
    pool.splice(chosenIdx, 1);
  }
  return picked;
}

export function runSampleDraw(
  dots: PopulationDot[],
  trueSupportPct: number,
  method: SamplingMethod,
  rng: () => number,
): DrawResult {
  let selected: PopulationDot[] = [];
  let label = 'Simple Random';

  if (method === 'simple_random') {
    label = 'Simple Random';
    selected = sampleWithoutReplacement(dots, SAMPLE_SIZE, rng);
  } else if (method === 'stratified') {
    label = 'Stratified';
    const byStratum: Record<'A' | 'B' | 'C', PopulationDot[]> = { A: [], B: [], C: [] };
    for (const d of dots) byStratum[d.stratumId].push(d);
    const nA = Math.round((byStratum.A.length / TOTAL_POP) * SAMPLE_SIZE);
    const nB = Math.round((byStratum.B.length / TOTAL_POP) * SAMPLE_SIZE);
    const nC = SAMPLE_SIZE - nA - nB;
    selected = [
      ...sampleWithoutReplacement(byStratum.A, nA, rng),
      ...sampleWithoutReplacement(byStratum.B, nB, rng),
      ...sampleWithoutReplacement(byStratum.C, nC, rng),
    ];
  } else if (method === 'convenience') {
    label = 'Convenience';
    const hotspotDots = dots.filter((d) => d.inHotspot);
    selected = sampleWithoutReplacement(hotspotDots, SAMPLE_SIZE, rng);
  } else {
    label = 'Voluntary Poll';
    selected = weightedSampleWithoutReplacement(dots, SAMPLE_SIZE, rng);
  }

  // Sort selected indices gently left-to-right for crisp animated wave reveal
  selected.sort((a, b) => a.col - b.col || a.row - b.row);

  const yesCount = selected.filter((d) => d.supports).length;
  const sampleSupportPct = Math.round((yesCount / selected.length) * 100);
  const errorPct = sampleSupportPct - trueSupportPct;

  const stratumCounts: Record<'A' | 'B' | 'C', number> = { A: 0, B: 0, C: 0 };
  for (const d of selected) stratumCounts[d.stratumId]++;

  return {
    method,
    label,
    selectedIndices: selected.map((d) => d.index),
    sampleSize: selected.length,
    sampleSupportPct,
    trueSupportPct,
    errorPct,
    absErrorPct: Math.abs(errorPct),
    stratumCounts,
  };
}
