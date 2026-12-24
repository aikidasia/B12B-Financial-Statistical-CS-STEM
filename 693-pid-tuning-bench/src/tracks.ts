import { SlickZone, TrackConfig } from './types';

function repeatingSlickZones(
  minX: number,
  maxX: number,
  period: number,
  offset: number,
  length: number
): SlickZone[] {
  const zones: SlickZone[] = [];
  const firstIdx = Math.floor((minX - offset - length) / period);
  const lastIdx = Math.ceil((maxX - offset) / period);
  for (let i = firstIdx; i <= lastIdx; i++) {
    const startX = i * period + offset;
    const endX = startX + length;
    if (endX >= minX && startX <= maxX && startX >= 220) {
      zones.push({ startX, endX });
    }
  }
  return zones;
}

export const TRACKS: TrackConfig[] = [
  {
    id: 0,
    code: 'TRK-01',
    name: 'Step Response',
    subtitle: 'Proportional & Derivative Damping',
    hint: 'High P without D causes wild overshoot. Dial P & raise D to brake smoothly.',
    forwardSpeed: 230,
    tolerancePx: 11,
    requiredLockSec: 3.4,
    initialGains: { p: 8.2, i: 0.0, d: 0.2 },
    targetYAt: (x: number): number => {
      if (x < 160) return 0;
      const cycle = Math.floor((x - 160) / 760);
      return cycle % 2 === 0 ? -52 : 52;
    },
    disturbanceAt: () => 0,
    frictionAt: () => 1.0,
    getSlickZones: () => [],
    hasWind: false,
    hasSlick: false,
  },
  {
    id: 1,
    code: 'TRK-02',
    name: 'Steady Drift',
    subtitle: 'Integral Bias Elimination',
    hint: 'Constant crosswind pushes the robot off-line. Raise I to zero out steady drift.',
    forwardSpeed: 235,
    tolerancePx: 10,
    requiredLockSec: 3.5,
    initialGains: { p: 4.0, i: 0.0, d: 2.3 },
    targetYAt: (x: number): number => {
      if (x < 240) return 0;
      const cycle = Math.floor((x - 240) / 980);
      return cycle % 2 === 0 ? -26 : 26;
    },
    disturbanceAt: (x: number): number => (x > 100 ? 1350 : 0),
    frictionAt: () => 1.0,
    getSlickZones: () => [],
    hasWind: true,
    hasSlick: false,
  },
  {
    id: 2,
    code: 'TRK-03',
    name: 'Low-Friction Drop',
    subtitle: 'Traction Loss & Anti-Slip Damping',
    hint: 'Slick zones slash wheel grip! Moderate P and boost D so the chassis does not slide.',
    forwardSpeed: 245,
    tolerancePx: 11,
    requiredLockSec: 3.6,
    initialGains: { p: 8.6, i: 0.5, d: 0.4 },
    targetYAt: (x: number): number => {
      if (x < 180) return 0;
      const cycle = Math.floor((x - 180) / 820);
      return cycle % 2 === 0 ? -44 : 44;
    },
    disturbanceAt: () => 0,
    frictionAt: (x: number): number => {
      if (x < 220) return 1.0;
      const mod = (((x - 320) % 620) + 620) % 620;
      return mod < 250 ? 0.3 : 1.0;
    },
    getSlickZones: (minX, maxX) => repeatingSlickZones(minX, maxX, 620, 320, 250),
    hasWind: false,
    hasSlick: true,
  },
  {
    id: 3,
    code: 'TRK-04',
    name: 'Precision Slalom',
    subtitle: 'Full PID + Fine Calibration',
    hint: 'Tight tolerance with wind & slick patches. Engage FINE 0.1× to lock in P, I & D.',
    forwardSpeed: 250,
    tolerancePx: 8.5,
    requiredLockSec: 3.8,
    initialGains: { p: 2.1, i: 0.0, d: 0.4 },
    targetYAt: (x: number): number => {
      if (x < 160) return 0;
      const s = Math.sin((x - 160) * 0.0052) * 48;
      const step = Math.floor((x - 160) / 1100) % 2 === 0 ? -12 : 12;
      return s + step;
    },
    disturbanceAt: (x: number): number => (x > 120 ? 920 : 0),
    frictionAt: (x: number): number => {
      if (x < 260) return 1.0;
      const mod = (((x - 420) % 780) + 780) % 780;
      return mod < 200 ? 0.38 : 1.0;
    },
    getSlickZones: (minX, maxX) => repeatingSlickZones(minX, maxX, 780, 420, 200),
    hasWind: true,
    hasSlick: true,
  },
];

export const GAIN_LIMITS = {
  p: { min: 0, max: 12, coarseStep: 0.1, fineStep: 0.01, fineHalfWindow: 0.6 },
  i: { min: 0, max: 8, coarseStep: 0.1, fineStep: 0.01, fineHalfWindow: 0.4 },
  d: { min: 0, max: 6, coarseStep: 0.1, fineStep: 0.01, fineHalfWindow: 0.3 },
} as const;
