/**
 * Standard normal probability density function phi(z)
 */
export function normalPdf(z: number): number {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

/**
 * High-accuracy Abramowitz & Stegun approximation of erf(x)
 */
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const y = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-ax * ax);
  return sign * y;
}

/**
 * Standard normal cumulative distribution function Phi(z) in [0, 1]
 */
export function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

/**
 * Compute exact Z-score rounded to 2 decimal places
 */
export function computeZScore(raw: number, mean: number, sd: number): number {
  return Math.round(((raw - mean) / sd) * 100) / 100;
}

/**
 * Compute standing percentile in [0.1, 99.9].
 * When direction is 'lower' (e.g., sprint time), lower raw/z is a higher standing percentile.
 */
export function computeStandingPercentile(z: number, direction: 'higher' | 'lower'): number {
  const p = direction === 'higher' ? normalCdf(z) : normalCdf(-z);
  return Math.min(99.9, Math.max(0.1, Math.round(p * 1000) / 10));
}

export function formatZ(z: number): string {
  const rounded = Math.round(z * 100) / 100;
  if (Math.abs(rounded) < 0.005) return '0.00';
  return (rounded > 0 ? '+' : '') + rounded.toFixed(2);
}

export function formatOrdinalPercentile(p: number): string {
  const rounded = p.toFixed(1);
  const whole = Math.floor(p);
  const mod100 = whole % 100;
  let suffix = 'th';
  if (mod100 < 11 || mod100 > 13) {
    if (whole % 10 === 1) suffix = 'st';
    else if (whole % 10 === 2) suffix = 'nd';
    else if (whole % 10 === 3) suffix = 'rd';
  }
  return `${rounded}${suffix} %ile`;
}

export interface SigmaBand {
  index: number;
  zMin: number;
  zMax: number;
  label: string;
  shortLabel: string;
  percent: number;
}

/**
 * 8 contiguous Empirical Rule (68-95-99.7%) regions from -4 to +4 visual range.
 * Sum = 0.15 + 2.35 + 13.5 + 34 + 34 + 13.5 + 2.35 + 0.15 = 100.0%
 */
export const SIGMA_BANDS: SigmaBand[] = [
  { index: 0, zMin: -4.0, zMax: -3.0, label: '< −3σ', shortLabel: '0.15%', percent: 0.15 },
  { index: 1, zMin: -3.0, zMax: -2.0, label: '−3σ to −2σ', shortLabel: '2.35%', percent: 2.35 },
  { index: 2, zMin: -2.0, zMax: -1.0, label: '−2σ to −1σ', shortLabel: '13.5%', percent: 13.5 },
  { index: 3, zMin: -1.0, zMax: 0.0, label: '−1σ to 0', shortLabel: '34%', percent: 34.0 },
  { index: 4, zMin: 0.0, zMax: 1.0, label: '0 to +1σ', shortLabel: '34%', percent: 34.0 },
  { index: 5, zMin: 1.0, zMax: 2.0, label: '+1σ to +2σ', shortLabel: '13.5%', percent: 13.5 },
  { index: 6, zMin: 2.0, zMax: 3.0, label: '+2σ to +3σ', shortLabel: '2.35%', percent: 2.35 },
  { index: 7, zMin: 3.0, zMax: 4.0, label: '> +3σ', shortLabel: '0.15%', percent: 0.15 },
];

export function sumShadedPercent(selectedIndices: number[]): number {
  const total = selectedIndices.reduce((acc, idx) => {
    const band = SIGMA_BANDS[idx];
    return acc + (band ? band.percent : 0);
  }, 0);
  return Math.round(total * 100) / 100;
}

export function arraysEqualSorted(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  for (let i = 0; i < sa.length; i++) {
    if (sa[i] !== sb[i]) return false;
  }
  return true;
}
