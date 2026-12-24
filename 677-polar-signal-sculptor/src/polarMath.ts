import type { CurveParams, NoiseSquall } from './types';

export const MAX_RADAR_R = 5.0;
export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function normalizeAngleDeg(deg: number): number {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

export function normalizeAngleRad(rad: number): number {
  const twoPi = Math.PI * 2;
  let r = rad % twoPi;
  if (r < 0) r += twoPi;
  return r;
}

export function polarToRect(r: number, thetaRad: number): { x: number; y: number } {
  return {
    x: r * Math.cos(thetaRad),
    y: r * Math.sin(thetaRad),
  };
}

export function rectToPolar(x: number, y: number): { r: number; thetaRad: number } {
  return {
    r: Math.hypot(x, y),
    thetaRad: normalizeAngleRad(Math.atan2(y, x)),
  };
}

/**
 * Evaluates the signed polar equation r(theta) for the active curve mode.
 */
export function evalPolarR(thetaRad: number, params: CurveParams): number {
  const shift = thetaRad - params.theta0Deg * DEG_TO_RAD;
  if (params.mode === 'cardioid') {
    return params.a + params.b * Math.cos(shift);
  }
  return params.a * Math.sin(params.n * shift);
}

/**
 * Computes the effective maximum coverage radius along ray angle `phiRad`,
 * accounting for standard negative-r polar plotting (r < 0 plots at phi + pi).
 */
export function effectiveLobeRadius(phiRad: number, params: CurveParams): number {
  const rPos = evalPolarR(phiRad, params);
  const rNeg = -evalPolarR(phiRad + Math.PI, params);
  return Math.max(0, rPos, rNeg);
}

/**
 * Checks whether polar coordinate (r, thetaRad) is enclosed inside the sculpted sensitivity lobe.
 */
export function isPointInLobe(r: number, thetaRad: number, params: CurveParams, tolerance = 0.08): boolean {
  const maxR = effectiveLobeRadius(thetaRad, params);
  return maxR > 0.05 && r <= maxR + tolerance;
}

/**
 * Checks whether a circular interference squall overlaps the sculpted sensitivity lobe.
 * Samples center and perimeter points around the squall disc for fast, accurate detection.
 */
export function checkSquallOverlap(squall: NoiseSquall, params: CurveParams): boolean {
  const cx = squall.r * Math.cos(squall.thetaRad);
  const cy = squall.r * Math.sin(squall.thetaRad);

  // Check center first
  if (isPointInLobe(squall.r, squall.thetaRad, params, -0.02)) {
    return true;
  }

  // Sample 10 perimeter points + 4 mid-radius points
  const ringSamples = 10;
  for (let i = 0; i < ringSamples; i++) {
    const a = (i / ringSamples) * Math.PI * 2;
    const px = cx + Math.cos(a) * squall.radius * 0.92;
    const py = cy + Math.sin(a) * squall.radius * 0.92;
    const pr = Math.hypot(px, py);
    const pt = Math.atan2(py, px);
    if (isPointInLobe(pr, pt, params, -0.02)) {
      return true;
    }
  }

  return false;
}

/**
 * Formats a clean human-readable polar equation string for the live console HUD.
 */
export function formatEquation(params: CurveParams): string {
  const aStr = params.a.toFixed(1);
  const deg = Math.round(normalizeAngleDeg(params.theta0Deg));
  const angleExpr = deg === 0 ? 'θ' : `(θ − ${deg}°)`;

  if (params.mode === 'cardioid') {
    const bStr = params.b.toFixed(1);
    if (params.b < 0.05) {
      return `r = ${aStr}`;
    }
    return `r = ${aStr} + ${bStr} cos${deg === 0 ? '(θ)' : angleExpr}`;
  }

  return `r = ${aStr} sin(${params.n}${deg === 0 ? 'θ' : angleExpr})`;
}

/**
 * Classifies the current polar curve using precalculus terminology.
 */
export function classifyCurve(params: CurveParams): string {
  if (params.mode === 'cardioid') {
    if (params.b < 0.05) return 'CIRCLE';
    const ratio = params.a / params.b;
    if (Math.abs(ratio - 1) <= 0.08) return 'CARDIOID';
    if (ratio < 1) return 'INNER-LOOP LIMAÇON';
    if (ratio < 2) return 'DIMPLED LIMAÇON';
    return 'CONVEX LIMAÇON';
  }
  const petals = params.n % 2 === 0 ? params.n * 2 : params.n;
  return `${petals}-PETAL ROSE`;
}
