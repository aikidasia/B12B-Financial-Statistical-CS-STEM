import type { LevelDef, Plume, Vec2 } from './types';

export const STEP_SIZES = [1.0, 0.5, 0.25, 0.1] as const;

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    code: 'SECTOR 01',
    title: 'Coastal Drift',
    subtitle: 'Exponential current & Euler step size',
    category: 'slope-field',
    equationDisplay: 'dy/dx = 0.5y',
    requireMatch: true,
    equationChoices: [
      { id: 'pos_y', label: 'dy/dx = 0.5y', hint: 'Slopes grow steeper as y rises' },
      { id: 'neg_y', label: 'dy/dx = -0.5y', hint: 'Slopes decay toward y = 0' },
      { id: 'pos_x', label: 'dy/dx = 0.5x', hint: 'Slopes depend only on x' },
    ],
    correctChoiceId: 'pos_y',
    xMin: -0.5,
    xMax: 4.5,
    yMin: -0.5,
    yMax: 5.5,
    anchors: [
      { x: 0, y: 0.8 },
      { x: 1, y: 1.32 },
    ],
    targetX: 3.0,
    tolerance: 0.55,
    criticalError: 0.9,
    defaultH: 1.0,
    plumes: [],
    insight: 'Because dy/dx = 0.5y is concave up for y > 0, Euler tangents underestimate the true curve. Shrinking h cuts drift error.',
    dydx: (_x, y) => 0.5 * y,
    exactY: (x, x0, y0) => y0 * Math.exp(0.5 * (x - x0)),
  },
  {
    id: 2,
    code: 'SECTOR 02',
    title: 'Eddy Shear',
    subtitle: 'Diagonal isoclines & oblique asymptote',
    category: 'slope-field',
    equationDisplay: 'dy/dx = x - y',
    requireMatch: true,
    equationChoices: [
      { id: 'x_minus_y', label: 'dy/dx = x - y', hint: 'Zero slope along the diagonal y = x' },
      { id: 'y_minus_x', label: 'dy/dx = y - x', hint: 'Diverges away from y = x' },
      { id: 'x_plus_y', label: 'dy/dx = x + y', hint: 'Steeply positive in quadrant I' },
    ],
    correctChoiceId: 'x_minus_y',
    xMin: -0.5,
    xMax: 4.5,
    yMin: -0.5,
    yMax: 4.5,
    anchors: [
      { x: 0, y: 2.8 },
      { x: 1, y: 1.4 },
    ],
    targetX: 3.5,
    tolerance: 0.30,
    criticalError: 0.65,
    defaultH: 0.5,
    plumes: [],
    insight: 'Along y = x the current is flat (dy/dx = 0). All solutions funnel onto the straight-line asymptote y = x - 1.',
    dydx: (x, y) => x - y,
    exactY: (x, x0, y0) => x - 1 + (y0 - x0 + 1) * Math.exp(-(x - x0)),
  },
  {
    id: 3,
    code: 'SECTOR 03',
    title: 'Gyre Vortex',
    subtitle: 'Circular current & centrifugal Euler drift',
    category: 'slope-field',
    equationDisplay: 'dy/dx = -x / y',
    requireMatch: true,
    equationChoices: [
      { id: 'neg_x_over_y', label: 'dy/dx = -x / y', hint: 'Concentric circular arcs around origin' },
      { id: 'pos_x_over_y', label: 'dy/dx = x / y', hint: 'Hyperbolic curves splitting away' },
      { id: 'neg_y_over_x', label: 'dy/dx = -y / x', hint: 'Vertical asymptote at x = 0' },
    ],
    correctChoiceId: 'neg_x_over_y',
    xMin: -3.5,
    xMax: 3.5,
    yMin: 0.2,
    yMax: 5.2,
    anchors: [
      { x: -2.5, y: 3.0 },
      { x: -1.0, y: 3.77 },
    ],
    targetX: 2.0,
    tolerance: 0.35,
    criticalError: 0.75,
    defaultH: 0.5,
    plumes: [],
    insight: 'Tangent lines to a circle always point slightly outside the arc. Large h causes outward spiral drift; small h hugs the gyre.',
    dydx: (x, y) => -x / Math.max(0.18, y),
    exactY: (x, x0, y0) => {
      const r2 = x0 * x0 + y0 * y0;
      return Math.sqrt(Math.max(0.04, r2 - x * x));
    },
  },
  {
    id: 4,
    code: 'SECTOR 04',
    title: 'Kelp Bloom',
    subtitle: 'Logistic growth & carrying capacity K = 5',
    category: 'logistic',
    equationDisplay: 'dy/dx = 0.8y(1 - y/5)',
    requireMatch: true,
    equationChoices: [
      { id: 'log_k5', label: 'dy/dx = 0.8y(1 - y/5)', hint: 'Levels off at K = 5, steepest at y = 2.5' },
      { id: 'log_k3', label: 'dy/dx = 0.8y(1 - y/3)', hint: 'Levels off at K = 3' },
      { id: 'log_neg', label: 'dy/dx = -0.8y(1 - y/5)', hint: 'Repels away from K = 5' },
    ],
    correctChoiceId: 'log_k5',
    xMin: -0.5,
    xMax: 7.0,
    yMin: 0,
    yMax: 6.4,
    carryingCapacity: 5.0,
    anchors: [
      { x: 0, y: 0.5 },
      { x: 2.0, y: 1.77 },
    ],
    targetX: 6.0,
    tolerance: 0.26,
    criticalError: 0.65,
    defaultH: 0.5,
    plumes: [],
    insight: 'Logistic populations grow fastest at y = K/2 = 2.5 and asymptotically level off at carrying capacity K = 5.0.',
    dydx: (_x, y) => 0.8 * y * (1 - y / 5.0),
    exactY: (x, x0, y0) => {
      const K = 5.0;
      const r = 0.8;
      if (y0 <= 0.001) return 0;
      const A = (K - y0) / y0;
      return K / (1 + A * Math.exp(-r * (x - x0)));
    },
  },
  {
    id: 5,
    code: 'SECTOR 05',
    title: 'Toxic Plume',
    subtitle: 'Plume distortion & Sensor Reboot recovery',
    category: 'plume-hazard',
    equationDisplay: 'dy/dx = 0.7y(1 - y/4.5)',
    requireMatch: false,
    equationChoices: [],
    correctChoiceId: '',
    xMin: -0.5,
    xMax: 7.0,
    yMin: 0,
    yMax: 6.0,
    carryingCapacity: 4.5,
    anchors: [
      { x: 0, y: 0.6 },
      { x: 2.5, y: 2.12 },
    ],
    targetX: 6.0,
    tolerance: 0.25,
    criticalError: 0.55,
    defaultH: 1.0,
    plumes: [
      {
        x: 3.1,
        y: 3.9,
        radius: 1.05,
        distortion: 1.55,
        label: 'TOXIC PLUME',
      },
    ],
    insight: 'Overshooting with h = 1.0 pushes the buoy into the toxic plume, warping dy/dx. Reboot to an anchor and tighten h!',
    dydx: (_x, y) => 0.7 * y * (1 - y / 4.5),
    exactY: (x, x0, y0) => {
      const K = 4.5;
      const r = 0.7;
      if (y0 <= 0.001) return 0;
      const A = (K - y0) / y0;
      return K / (1 + A * Math.exp(-r * (x - x0)));
    },
  },
  {
    id: 6,
    code: 'SECTOR 06',
    title: 'Abyssal Corridor',
    subtitle: 'High-rate logistic stability between dual plumes',
    category: 'plume-hazard',
    equationDisplay: 'dy/dx = 1.15y(1 - y/5)',
    requireMatch: false,
    equationChoices: [],
    correctChoiceId: '',
    xMin: -0.5,
    xMax: 6.8,
    yMin: 0,
    yMax: 6.4,
    carryingCapacity: 5.0,
    anchors: [
      { x: 0, y: 0.4 },
      { x: 2.0, y: 2.32 },
      { x: 4.0, y: 4.48 },
    ],
    targetX: 6.0,
    tolerance: 0.22,
    criticalError: 0.50,
    defaultH: 1.0,
    plumes: [
      {
        x: 2.0,
        y: 4.35,
        radius: 0.95,
        distortion: 1.85,
        label: 'PLUME ALPHA',
      },
      {
        x: 3.5,
        y: 2.15,
        radius: 1.0,
        distortion: -1.65,
        label: 'PLUME BETA',
      },
    ],
    insight: 'High growth rate r = 1.15 causes coarse Euler steps to overshoot violently into hazards. Precision h = 0.1 threads the corridor cleanly.',
    dydx: (_x, y) => 1.15 * y * (1 - y / 5.0),
    exactY: (x, x0, y0) => {
      const K = 5.0;
      const r = 1.15;
      if (y0 <= 0.001) return 0;
      const A = (K - y0) / y0;
      return K / (1 + A * Math.exp(-r * (x - x0)));
    },
  },
];

/**
 * Computes plume distortion at (x, y) and returns { deltaSlope, inPlume, intensity }.
 */
export function evaluatePlumes(
  plumes: Plume[],
  x: number,
  y: number,
): { deltaSlope: number; inPlume: boolean; intensity: number } {
  let deltaSlope = 0;
  let maxIntensity = 0;
  for (const p of plumes) {
    const dx = x - p.x;
    const dy = y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < p.radius) {
      const t = 1 - dist / p.radius;
      const smooth = t * t * (3 - 2 * t);
      deltaSlope += p.distortion * smooth;
      if (smooth > maxIntensity) maxIntensity = smooth;
    }
  }
  return {
    deltaSlope,
    inPlume: maxIntensity > 0.04,
    intensity: maxIntensity,
  };
}

/**
 * Evaluates effective slope dy/dx at (x, y) including any toxic plume distortion.
 */
export function evaluateEffectiveSlope(
  level: LevelDef,
  x: number,
  y: number,
): { slope: number; cleanSlope: number; inPlume: boolean; plumeIntensity: number } {
  const cleanSlope = level.dydx(x, y);
  const plume = evaluatePlumes(level.plumes, x, y);
  return {
    slope: cleanSlope + plume.deltaSlope,
    cleanSlope,
    inPlume: plume.inPlume,
    plumeIntensity: plume.intensity,
  };
}

/**
 * Finds the nearest valid initial condition anchor to (x, y).
 */
export function findNearestAnchor(anchors: Vec2[], x: number, y: number): Vec2 {
  let best = anchors[0];
  let bestDist = Infinity;
  for (const a of anchors) {
    const d = Math.hypot(a.x - x, a.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}
