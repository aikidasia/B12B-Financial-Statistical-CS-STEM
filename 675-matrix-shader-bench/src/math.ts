import type { Mat2 } from './types';

export const IDENTITY: Mat2 = { a: 1, b: 0, c: 0, d: 1 };

export function cloneMat2(m: Mat2): Mat2 {
  return { a: m.a, b: m.b, c: m.c, d: m.d };
}

export function mulMat2(lhs: Mat2, rhs: Mat2): Mat2 {
  return {
    a: roundClean(lhs.a * rhs.a + lhs.b * rhs.c),
    b: roundClean(lhs.a * rhs.b + lhs.b * rhs.d),
    c: roundClean(lhs.c * rhs.a + lhs.d * rhs.c),
    d: roundClean(lhs.c * rhs.b + lhs.d * rhs.d),
  };
}

export function detMat2(m: Mat2): number {
  return m.a * m.d - m.b * m.c;
}

export function lerpMat2(from: Mat2, to: Mat2, t: number): Mat2 {
  return {
    a: from.a + (to.a - from.a) * t,
    b: from.b + (to.b - from.b) * t,
    c: from.c + (to.c - from.c) * t,
    d: from.d + (to.d - from.d) * t,
  };
}

export function mat2Distance(m1: Mat2, m2: Mat2): number {
  const da = m1.a - m2.a;
  const db = m1.b - m2.b;
  const dc = m1.c - m2.c;
  const dd = m1.d - m2.d;
  return Math.sqrt(da * da + db * db + dc * dc + dd * dd);
}

export function matricesCommute(a: Mat2, b: Mat2, eps = 0.02): boolean {
  const ab = mulMat2(a, b);
  const ba = mulMat2(b, a);
  return mat2Distance(ab, ba) <= eps;
}

export function transformPoint(m: Mat2, x: number, y: number): { x: number; y: number } {
  return {
    x: m.a * x + m.b * y,
    y: m.c * x + m.d * y,
  };
}

export function clampEntry(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-4, Math.min(4, v));
}

export function roundClean(v: number): number {
  const r = Math.round(v * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
}

export function fmtNum(v: number, decimals = 2): string {
  const clean = Math.abs(v) < 0.0005 ? 0 : v;
  const s = clean.toFixed(decimals);
  return s.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
}

export function presetMatrix(name: string): Mat2 {
  switch (name) {
    case 'scale2':
      return { a: 2, b: 0, c: 0, d: 2 };
    case 'rot90':
      return { a: 0, b: -1, c: 1, d: 0 };
    case 'rot45':
      return { a: 0.71, b: -0.71, c: 0.71, d: 0.71 };
    case 'shearX':
      return { a: 1, b: 1, c: 0, d: 1 };
    case 'reflectY':
      return { a: -1, b: 0, c: 0, d: 1 };
    case 'identity':
    default:
      return cloneMat2(IDENTITY);
  }
}

export function warpMagnitude(m: Mat2): number {
  // Measure how strongly basis vectors are stretched or sheared from identity
  return mat2Distance(m, IDENTITY);
}
