import { ConvergenceStatus, SnowflakeLayer, TermInfo, TileRect } from './types';

// Jewel-toned geometric mosaic palette
export const JEWEL_PALETTE: ReadonlyArray<{ fill: string; accent: string }> = [
  { fill: '#2c8cff', accent: '#80c8ff' }, // Sapphire
  { fill: '#22c997', accent: '#7cf5cd' }, // Emerald
  { fill: '#8e63ff', accent: '#c9b0ff' }, // Amethyst
  { fill: '#e5a93c', accent: '#ffe18c' }, // Amber Gold
  { fill: '#20bfd8', accent: '#85f0ff' }, // Turquoise
  { fill: '#e85d88', accent: '#ffa3bf' }, // Ruby Rose
  { fill: '#4f7cff', accent: '#9cb8ff' }, // Cobalt
  { fill: '#4bd46b', accent: '#a2f5b4' }, // Jade
];

const KNOWN_FRACTIONS: ReadonlyArray<[number, string]> = [
  [0.03125, '1/32'],
  [0.05, '1/20'],
  [0.0625, '1/16'],
  [0.1, '1/10'],
  [0.125, '1/8'],
  [0.15, '3/20'],
  [0.2, '1/5'],
  [0.25, '1/4'],
  [0.3, '3/10'],
  [0.3333, '1/3'],
  [0.35, '7/20'],
  [0.4, '2/5'],
  [0.45, '9/20'],
  [0.5, '1/2'],
  [0.55, '11/20'],
  [0.6, '3/5'],
  [0.65, '13/20'],
  [0.6667, '2/3'],
  [0.7, '7/10'],
  [0.75, '3/4'],
  [0.8, '4/5'],
  [0.85, '17/20'],
  [0.9, '9/10'],
  [0.95, '19/20'],
  [1.0, '1'],
  [1.05, '21/20'],
  [1.1, '11/10'],
  [1.2, '6/5'],
  [1.25, '5/4'],
];

export function formatFraction(val: number): string {
  const sign = val < -1e-6 ? '−' : '';
  const abs = Math.abs(val);
  for (const [num, label] of KNOWN_FRACTIONS) {
    if (Math.abs(abs - num) < 0.0025) {
      return `${sign}${label}`;
    }
  }
  return `${sign}${abs.toFixed(2)}`;
}

export function formatValueWithFraction(val: number): string {
  const clean = Math.abs(val) < 1e-6 ? 0 : val;
  const dec = clean.toFixed(2);
  const frac = formatFraction(clean);
  if (frac.includes('/')) {
    return `${dec} (${frac})`;
  }
  return dec;
}

export function computeLimit(a1: number, r: number): number | null {
  if (Math.abs(r) >= 1 - 1e-9) return null;
  return a1 / (1 - r);
}

export function classifySeries(a1: number, r: number): ConvergenceStatus {
  if (Math.abs(r) >= 1 - 1e-9) return 'diverges';
  const limit = a1 / (1 - r);
  if (limit > 1.005 || limit < -0.005) return 'overflow';
  // Also check first term doesn't exceed 1.005
  if (a1 > 1.005) return 'overflow';
  return 'converges';
}

export function computeTerms(a1: number, r: number, count: number): TermInfo[] {
  const terms: TermInfo[] = [];
  let sum = 0;
  for (let i = 1; i <= count; i++) {
    const val = a1 * Math.pow(r, i - 1);
    sum += val;
    terms.push({ index: i, value: val, partialSum: sum });
  }
  return terms;
}

/**
 * Generates mathematically exact area-preserving shrinking squares/rectangles
 * inside the 1x1 frame [0, 1] x [0, 1].
 *
 * When r >= 0 and converges (S_inf <= 1):
 *   We partition the exact rectangle [0, S_inf] x [0, 1] (area = S_inf).
 *   At each step n, term a_n equals (1 - r) of the remaining area!
 *   Alternating vertical and horizontal slices produces an iconic shrinking-square
 *   mosaic whose total filled area equals S_N and asymptotically fills right up
 *   to the glowing vertical limit line at x = S_inf.
 *
 * When -1 < r < 0 (alternating series):
 *   Positive terms extend right along the 1x1 frame, negative terms fold back left
 *   as translucent ruby/amber subtractive overlays, visually oscillating around S_inf.
 *
 * When divergent (|r| >= 1) or overflowing (S_inf > 1):
 *   Terms tile left-to-right and visibly breach x > 1.0 to illustrate overflow/explosion.
 */
export function buildSquareTiles(a1: number, r: number, count: number): TileRect[] {
  const terms = computeTerms(a1, r, count);
  const status = classifySeries(a1, r);
  const tiles: TileRect[] = [];

  if (status === 'converges' && r >= 0) {
    const limit = Math.max(0.001, a1 / (1 - r));
    let rx = 0;
    let ry = 0;
    let rw = limit;
    let rh = 1.0;

    for (let i = 0; i < terms.length; i++) {
      const t = terms[i];
      const pal = JEWEL_PALETTE[i % JEWEL_PALETTE.length];
      const sliceFrac = 1 - r; // exact proportion of remaining box!

      let tx: number;
      let ty: number;
      let tw: number;
      let th: number;

      // Alternate vertical and horizontal cuts (keeping aspect ratios pleasingly square-like)
      const cutVertical = i === 0 ? true : rw >= rh;
      if (cutVertical) {
        tx = rx;
        ty = ry;
        tw = rw * sliceFrac;
        th = rh;
        rx += tw;
        rw -= tw;
      } else {
        tx = rx;
        ty = ry;
        tw = rw;
        th = rh * sliceFrac;
        ry += th;
        rh -= th;
      }

      tiles.push({
        index: t.index,
        x: tx,
        y: ty,
        w: Math.max(0, tw),
        h: Math.max(0, th),
        value: t.value,
        partialSum: t.partialSum,
        isNegative: false,
        overflowed: false,
        color: pal.fill,
        accent: pal.accent,
      });
    }
    return tiles;
  }

  if (status === 'converges' && r < 0) {
    // Alternating convergent series: show oscillatory stepping strips converging to x = S_inf
    let cursor = 0;
    const bandCount = Math.min(terms.length, 10);
    for (let i = 0; i < terms.length; i++) {
      const t = terms[i];
      const isNeg = t.value < 0;
      const nextCursor = cursor + t.value;
      const left = Math.min(cursor, nextCursor);
      const width = Math.abs(t.value);
      const bandY = i < bandCount ? (i / bandCount) * 0.88 + 0.06 : 0.45;
      const bandH = i < bandCount ? Math.max(0.06, 0.84 / bandCount) : 0.08;
      const pal = isNeg
        ? { fill: '#e85d88', accent: '#ff9eb8' }
        : JEWEL_PALETTE[(Math.floor(i / 2)) % JEWEL_PALETTE.length];

      tiles.push({
        index: t.index,
        x: left,
        y: bandY,
        w: width,
        h: bandH,
        value: t.value,
        partialSum: t.partialSum,
        isNegative: isNeg,
        overflowed: nextCursor > 1.005 || nextCursor < -0.005,
        color: pal.fill,
        accent: pal.accent,
      });
      cursor = nextCursor;
    }
    return tiles;
  }

  // Divergent (|r| >= 1) or Overflow (S_inf > 1): tile sequentially so breach past x=1 is dramatic
  let cursor = 0;
  for (let i = 0; i < terms.length; i++) {
    const t = terms[i];
    const isNeg = t.value < 0;
    const width = Math.min(Math.abs(t.value), 1.4);
    const startX = isNeg ? cursor - width : cursor;
    const nextCursor = cursor + t.value;
    const pal = JEWEL_PALETTE[i % JEWEL_PALETTE.length];
    const overflowed = nextCursor > 1.005 || startX < -0.005 || Math.abs(r) >= 1;

    // Slight staggered vertical inset on later overflowing terms for dramatic mosaic pileup
    const inset = overflowed ? Math.min(0.18, i * 0.018) : 0;
    tiles.push({
      index: t.index,
      x: startX,
      y: inset * 0.5,
      w: width,
      h: Math.max(0.25, 1.0 - inset),
      value: t.value,
      partialSum: t.partialSum,
      isNegative: isNeg,
      overflowed,
      color: overflowed ? '#ff4d6d' : pal.fill,
      accent: overflowed ? '#ffd166' : pal.accent,
    });
    cursor = nextCursor;
    if (Math.abs(cursor) > 2.4) break;
  }

  return tiles;
}

/**
 * Generates recursive geometric snowflake layers whose cumulative area
 * mirrors the geometric series partial sums S_N.
 */
export function buildSnowflakeLayers(a1: number, r: number, count: number): SnowflakeLayer[] {
  const terms = computeTerms(a1, r, count);
  const layers: SnowflakeLayer[] = [];

  for (let i = 0; i < terms.length; i++) {
    const t = terms[i];
    const pal = JEWEL_PALETTE[i % JEWEL_PALETTE.length];
    // Radius proportional to sqrt(partialSum) so area inside containment circle = S_N!
    const clampedSum = Math.max(0.02, Math.abs(t.partialSum));
    const radius = Math.sqrt(clampedSum);
    const overflowed = t.partialSum > 1.005 || Math.abs(r) >= 1;

    layers.push({
      index: t.index,
      radius,
      value: t.value,
      partialSum: t.partialSum,
      isNegative: t.value < 0,
      overflowed,
      petals: 6 * Math.min(4, 1 + Math.floor(i / 2)),
      rotation: (i * Math.PI) / 6,
      color: overflowed ? '#ff4d6d' : pal.fill,
      accent: overflowed ? '#ffd166' : pal.accent,
    });
  }

  return layers;
}
