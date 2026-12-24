import type {
  ConfusionMetrics,
  DataPoint,
  SampleClass,
  ScenarioConfig,
  TestObjectKind,
  TestStreetObject,
  WeatherType,
} from './types';

export const SCENARIOS: ScenarioConfig[] = [
  {
    id: 'rainy',
    name: '1. Rainy Sidewalk',
    shortName: '1. Rainy',
    cost: 0,
    description: 'Sunny start followed by a sudden downpour with slick reflective puddles.',
    weatherLabel: 'DOWNPOUR',
    rainIntensity: 0.72,
    fogAlpha: 0,
    nightTint: false,
    seed: 101,
  },
  {
    id: 'downpour',
    name: '2. Heavy Downpour',
    shortName: '2. Downpour',
    cost: 250,
    description: 'Intense rain drops camera contrast sharply while puddle glare spikes.',
    weatherLabel: 'STORM',
    rainIntensity: 1.0,
    fogAlpha: 0.08,
    nightTint: false,
    seed: 207,
  },
  {
    id: 'night',
    name: '3. Nighttime Glare',
    shortName: '3. Night Glare',
    cost: 500,
    description: 'Low-light wet pavement with bright headlamp reflections on slick puddles.',
    weatherLabel: 'NIGHT RAIN',
    rainIntensity: 0.65,
    fogAlpha: 0.05,
    nightTint: true,
    seed: 313,
  },
  {
    id: 'fog',
    name: '4. Foggy Crosswalk',
    shortName: '4. Foggy',
    cost: 800,
    description: 'Dense coastal mist reduces obstacle edge clarity across busy pedestrian crossings.',
    weatherLabel: 'HEAVY FOG',
    rainIntensity: 0.35,
    fogAlpha: 0.34,
    nightTint: false,
    seed: 419,
  },
];

// Deterministic PRNG (Mulberry32)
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
 * True underlying sidewalk decision boundary:
 * In Sunny weather (x > 0.52), bright contrast shifts Safe (y: 0.44..0.63) vs Hazard (y: 0.72..0.94),
 * so a Sunny-only model learns a high threshold around y ≈ 0.68.
 * In Rainy weather (x < 0.48), rain drops contrast & edge clarity so the true boundary drops to y ≈ 0.30:
 * wet hazards sit at y = 0.38..0.62 (BELOW the Sunny-only threshold -> False Negatives!).
 */
export function trueBoundaryY(x: number): number {
  const s = 1 / (1 + Math.exp(-(x - 0.49) * 7.0));
  return 0.28 + 0.40 * s;
}

export function generateInitialDataset(scenarioId: string): DataPoint[] {
  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const rng = createRng(scenario.seed + 17);
  const points: DataPoint[] = [];

  // 12 Sunny points (ACTIVE by default — creating strong Sunny-only bias around y ≈ 0.68!)
  for (let i = 0; i < 6; i++) {
    const x = 0.56 + rng() * 0.36;
    const b = trueBoundaryY(x);
    const y = Math.max(0.42, b - 0.06 - rng() * 0.20);
    points.push({
      id: `s-safe-${i}`,
      x,
      y,
      label: 0,
      weather: 'sunny',
      active: true,
    });
  }
  for (let i = 0; i < 6; i++) {
    const x = 0.56 + rng() * 0.36;
    const b = trueBoundaryY(x);
    const y = Math.min(0.95, b + 0.06 + rng() * 0.21);
    points.push({
      id: `s-haz-${i}`,
      x,
      y,
      label: 1,
      weather: 'sunny',
      active: true,
    });
  }

  // 12 Rainy points (only 1 inactive-safe / 1 active-safe initially so Sunny bias dominates!)
  for (let i = 0; i < 6; i++) {
    const x = 0.08 + rng() * 0.37;
    const b = trueBoundaryY(x);
    const y = Math.max(0.06, b - 0.05 - rng() * 0.17);
    points.push({
      id: `r-safe-${i}`,
      x,
      y,
      label: 0,
      weather: 'rainy',
      active: i === 0, // only 1 rainy safe sample initially
    });
  }
  for (let i = 0; i < 6; i++) {
    const x = 0.08 + rng() * 0.37;
    const b = trueBoundaryY(x);
    const y = Math.min(0.62, b + 0.08 + rng() * 0.22);
    points.push({
      id: `r-haz-${i}`,
      x,
      y,
      label: 1,
      weather: 'rainy',
      active: false, // 0 rainy hazards initially -> Sunny-only boundary stays at y ≈ 0.68!
    });
  }

  // 3 Noisy sensor-glitch outlier points (so high Complexity 7-10 overfits noise & causes FP/FN!)
  points.push(
    {
      id: 'noise-1',
      x: 0.74,
      y: 0.48, // Sunny safe region, mislabeled as Hazard (glare glitch)
      label: 1,
      weather: 'sunny',
      active: true,
      isNoise: true,
    },
    {
      id: 'noise-2',
      x: 0.24,
      y: 0.48, // Rainy hazard region, mislabeled as Safe (raindrop blur)
      label: 0,
      weather: 'rainy',
      active: false, // activates when player balances rainy data!
      isNoise: true,
    },
    {
      id: 'noise-3',
      x: 0.30,
      y: 0.16, // Rainy safe puddle region, mislabeled as Hazard (puddle glare)
      label: 1,
      weather: 'rainy',
      active: false,
      isNoise: true,
    }
  );

  return points;
}

export function generateTestStreet(scenarioId: string, runIndex: number): TestStreetObject[] {
  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const rng = createRng(scenario.seed * 31 + runIndex * 97 + 5);
  const objects: TestStreetObject[] = [];
  const count = 10;

  // First 3 objects are Sunny, remaining 7 are Rainy / Downpour so the weather shift hits dramatically!
  for (let i = 0; i < count; i++) {
    const weather: WeatherType = i < 3 ? 'sunny' : 'rainy';
    const isHazard = i % 2 === 1 ? true : rng() < 0.45;
    const actual: SampleClass = isHazard ? 1 : 0;

    let fx: number;
    let fy: number;
    let kind: TestObjectKind;

    if (weather === 'sunny') {
      fx = 0.58 + rng() * 0.34;
      const b = trueBoundaryY(fx);
      if (actual === 1) {
        fy = Math.min(0.94, b + 0.08 + rng() * 0.18);
        kind = rng() < 0.55 ? 'cone' : 'pedestrian';
      } else {
        fy = Math.max(0.42, b - 0.08 - rng() * 0.18);
        kind = 'clear';
      }
    } else {
      // Rainy / Storm / Night / Fog unseen test samples
      const shift = scenario.id === 'downpour' ? -0.03 : scenario.id === 'fog' ? -0.02 : 0;
      fx = Math.max(0.06, 0.09 + rng() * 0.36 + shift);
      const b = trueBoundaryY(fx);
      if (actual === 1) {
        // Rainy hazards sit at y = 0.38..0.60 -> BELOW the Sunny-only boundary (~0.68) -> False Negatives!
        fy = Math.min(0.60, b + 0.09 + rng() * 0.20);
        kind = rng() < 0.5 ? 'pedestrian' : 'cone';
      } else {
        fy = Math.max(0.07, b - 0.05 - rng() * 0.16);
        kind = rng() < 0.78 ? 'puddle' : 'clear';
      }
    }

    objects.push({
      id: `test-${runIndex}-${i}`,
      xPos: 0.13 + (i / (count - 1)) * 0.79,
      laneOffset: (rng() - 0.5) * 0.32,
      kind,
      weather,
      featureX: fx,
      featureY: fy,
      actual,
      scanned: false,
    });
  }

  return objects;
}

/**
 * Lightweight, real-time ML Classifier supporting Complexity 1..10:
 * - Complexity 1..2: Linear logistic regression (simple straight boundary)
 * - Complexity 3..5: Regularized smooth RBF kernel classifier (balanced curve)
 * - Complexity 6..10: Narrow-bandwidth low-regularization RBF classifier (overfits noise!)
 */
export class FairBotModel {
  private w0 = 0;
  private w1 = 0;
  private w2 = 1;
  private centers: DataPoint[] = [];
  private alphas: number[] = [];
  private sigma = 0.32;
  private complexity = 2;

  train(points: DataPoint[], complexity: number): void {
    this.complexity = Math.max(1, Math.min(10, Math.round(complexity)));
    const active = points.filter((p) => p.active);
    this.centers = active;
    this.alphas = new Array(active.length).fill(0);

    if (active.length === 0) {
      this.w0 = -0.5;
      this.w1 = 0;
      this.w2 = 1;
      return;
    }

    // Step 1: Fit linear logistic regression (w0 + w1*x + w2*y)
    let w0 = -0.5;
    let w1 = 0.0;
    let w2 = 1.0;
    const lr = 0.6;
    const l2 = 0.008;
    const n = active.length;

    for (let iter = 0; iter < 140; iter++) {
      let g0 = 0;
      let g1 = 0;
      let g2 = 0;
      for (let i = 0; i < n; i++) {
        const p = active[i];
        const z = w0 + w1 * p.x + w2 * p.y;
        const pred = 1 / (1 + Math.exp(-Math.max(-18, Math.min(18, z))));
        const err = pred - p.label;
        g0 += err;
        g1 += err * p.x;
        g2 += err * p.y;
      }
      w0 -= (lr / n) * g0;
      w1 -= (lr / n) * g1 + l2 * w1;
      w2 -= (lr / n) * g2 + l2 * w2;
    }

    this.w0 = w0;
    this.w1 = w1;
    this.w2 = w2;

    if (this.complexity <= 2) {
      // Pure linear boundary (c=1 slightly under-regularized/flat, c=2 full linear)
      if (this.complexity === 1) {
        // Horizontal-biased simple threshold
        this.w1 *= 0.2;
      }
      return;
    }

    // Step 2: Fit RBF residual weights on top of the linear base
    // Map complexity 3..10 -> sigma from 0.34 down to 0.062, reg from 0.25 down to 0.002
    const t = (this.complexity - 3) / 7; // 0..1
    this.sigma = 0.34 * Math.pow(0.185, t);
    const reg = 0.22 * Math.pow(0.012, t);
    const inv2Sig2 = 1 / (2 * this.sigma * this.sigma);

    // Precompute Gram matrix K[i][j]
    const K: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = i; j < n; j++) {
        const dx = active[i].x - active[j].x;
        const dy = active[i].y - active[j].y;
        const val = Math.exp(-(dx * dx + dy * dy) * inv2Sig2);
        K[i][j] = val;
        K[j][i] = val;
      }
    }

    // Optimize alphas via gradient descent on regularized logistic loss
    const alphas = new Array(n).fill(0);
    const kLr = 0.45;
    const iters = this.complexity >= 7 ? 160 : 95;
    for (let iter = 0; iter < iters; iter++) {
      for (let i = 0; i < n; i++) {
        let z = this.w0 + this.w1 * active[i].x + this.w2 * active[i].y;
        for (let j = 0; j < n; j++) {
          z += alphas[j] * K[i][j];
        }
        const pred = 1 / (1 + Math.exp(-Math.max(-18, Math.min(18, z))));
        const err = pred - active[i].label;
        alphas[i] -= kLr * (err + reg * alphas[i]);
      }
    }

    this.alphas = alphas;
  }

  predictProb(x: number, y: number): number {
    let z = this.w0 + this.w1 * x + this.w2 * y;
    if (this.complexity > 2 && this.centers.length > 0) {
      const inv2Sig2 = 1 / (2 * this.sigma * this.sigma);
      for (let i = 0; i < this.centers.length; i++) {
        const a = this.alphas[i];
        if (Math.abs(a) < 1e-5) continue;
        const dx = x - this.centers[i].x;
        const dy = y - this.centers[i].y;
        z += a * Math.exp(-(dx * dx + dy * dy) * inv2Sig2);
      }
    }
    return 1 / (1 + Math.exp(-Math.max(-18, Math.min(18, z))));
  }

  predict(x: number, y: number): SampleClass {
    return this.predictProb(x, y) >= 0.5 ? 1 : 0;
  }

  evaluateTrainAccuracy(points: DataPoint[]): number {
    const active = points.filter((p) => p.active);
    if (active.length === 0) return 0;
    let correct = 0;
    for (const p of active) {
      if (this.predict(p.x, p.y) === p.label) correct++;
    }
    return correct / active.length;
  }
}

export function computeMetrics(objects: TestStreetObject[]): ConfusionMetrics {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  for (const obj of objects) {
    if (!obj.scanned || !obj.outcome) continue;
    if (obj.outcome === 'TP') tp++;
    else if (obj.outcome === 'FP') fp++;
    else if (obj.outcome === 'TN') tn++;
    else if (obj.outcome === 'FN') fn++;
  }
  const total = tp + fp + tn + fn;
  const precision = tp + fp > 0 ? tp / (tp + fp) : null;
  const recall = tp + fn > 0 ? tp / (tp + fn) : null;
  const f1 =
    precision !== null && recall !== null && precision + recall > 0
      ? (2 * precision * recall) / (precision + recall)
      : null;
  const accuracy = total > 0 ? (tp + tn) / total : null;
  return { tp, fp, tn, fn, precision, recall, f1, accuracy };
}
