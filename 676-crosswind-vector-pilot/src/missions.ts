import type { MissionDef } from './types';

/**
 * Virtual radar arena is 1280 x 720.
 * Safe playable area stays within x: [140..1040], y: [120..610] so HUD panels
 * on top/right/bottom never obscure the craft or landing strip.
 *
 * Math convention for vectors:
 *   +x = East (right)
 *   +y = North (up)
 * Screen-space dy is negated (-vy) when integrating position.
 */
export const VIRTUAL_WIDTH = 1280;
export const VIRTUAL_HEIGHT = 720;

/** Pixels per second per knot of resultant velocity */
export const KNOT_TO_PX_PER_SEC = 1.65;

export const MISSIONS: MissionDef[] = [
  {
    id: 1,
    code: 'SECTOR 01',
    name: 'Calm Crosswind',
    subtitle: 'Bush Plane · Steady North Crosswind',
    craft: 'plane',
    start: { x: 210, y: 380 },
    target: { x: 890, y: 380 },
    targetAngleDeg: 0,
    wind: { x: 0, y: 38 },
    defaultHeading: { x: 115, y: 0 },
    fuelSeconds: 11,
    minThrust: 60,
    maxThrust: 150,
    obstacles: [],
    shears: [],
    hint: 'Aim south of the strip (negative vy) to cancel the +38 kt crosswind.',
  },
  {
    id: 2,
    code: 'SECTOR 02',
    name: 'Tailwind Corridor',
    subtitle: 'Bush Plane · Maximize Dot Product Efficiency',
    craft: 'plane',
    start: { x: 195, y: 500 },
    target: { x: 910, y: 230 },
    targetAngleDeg: -20,
    wind: { x: 46, y: 28 },
    defaultHeading: { x: 100, y: 20 },
    fuelSeconds: 9.5,
    minThrust: 60,
    maxThrust: 150,
    obstacles: [{ x: 560, y: 470, radius: 52 }],
    shears: [],
    hint: 'Align Vh with the tailwind (Vh · Vw > 0) for maximum groundspeed bonus.',
  },
  {
    id: 3,
    code: 'SECTOR 03',
    name: 'River Ferry Crossing',
    subtitle: 'River Ferry · Strong Downstream Current',
    craft: 'ferry',
    start: { x: 220, y: 225 },
    target: { x: 880, y: 495 },
    targetAngleDeg: 180,
    wind: { x: 18, y: -56 },
    defaultHeading: { x: 95, y: -10 },
    fuelSeconds: 12,
    minThrust: 55,
    maxThrust: 135,
    obstacles: [{ x: 540, y: 250, radius: 48 }],
    shears: [],
    hint: 'Counter the strong -56 kt river current so Vr points straight into the dock slip.',
  },
  {
    id: 4,
    code: 'SECTOR 04',
    name: 'Mountain Gusts',
    subtitle: 'Bush Plane · Mid-Flight Wind Shear Alert',
    craft: 'plane',
    start: { x: 195, y: 430 },
    target: { x: 915, y: 270 },
    targetAngleDeg: -10,
    wind: { x: -22, y: 36 },
    defaultHeading: { x: 120, y: 10 },
    fuelSeconds: 11.5,
    minThrust: 65,
    maxThrust: 155,
    obstacles: [
      { x: 485, y: 230, radius: 52 },
      { x: 650, y: 485, radius: 56 },
    ],
    shears: [
      {
        warnAt: 1.5,
        warnDuration: 1.8,
        newWind: { x: 24, y: -58 },
        callout: 'GUST SHIFTING SOUTH (-58 KT)',
      },
    ],
    hint: 'Watch for flashing red wind vectors — drag mid-flight to re-aim when shear hits!',
  },
  {
    id: 5,
    code: 'SECTOR 05',
    name: 'Rapids & Eddy',
    subtitle: 'River Ferry · Shifting Channel Current',
    craft: 'ferry',
    start: { x: 205, y: 520 },
    target: { x: 905, y: 240 },
    targetAngleDeg: 180,
    wind: { x: -26, y: 48 },
    defaultHeading: { x: 110, y: 10 },
    fuelSeconds: 12.5,
    minThrust: 55,
    maxThrust: 140,
    obstacles: [
      { x: 465, y: 390, radius: 48 },
      { x: 695, y: 315, radius: 48 },
    ],
    shears: [
      {
        warnAt: 1.8,
        warnDuration: 1.8,
        newWind: { x: 35, y: -44 },
        callout: 'EDDY REVERSAL — CURRENT SHIFTING SE',
      },
    ],
    hint: 'Thread between the river outcrops and compensate when the eddy reverses mid-channel.',
  },
  {
    id: 6,
    code: 'SECTOR 06',
    name: 'Storm Front Shear',
    subtitle: 'Bush Plane · Dual Wind Shear Finale',
    craft: 'plane',
    start: { x: 185, y: 375 },
    target: { x: 925, y: 365 },
    targetAngleDeg: 0,
    wind: { x: -34, y: -52 },
    defaultHeading: { x: 130, y: 45 },
    fuelSeconds: 13,
    minThrust: 65,
    maxThrust: 160,
    obstacles: [
      { x: 460, y: 225, radius: 52 },
      { x: 585, y: 515, radius: 52 },
      { x: 745, y: 235, radius: 48 },
    ],
    shears: [
      {
        warnAt: 1.2,
        warnDuration: 1.6,
        newWind: { x: 42, y: 64 },
        callout: 'SEVERE UPDRAFT (+64 KT NORTH)',
      },
      {
        warnAt: 4.3,
        warnDuration: 1.5,
        newWind: { x: -25, y: -60 },
        callout: 'DOWNBURST SHEAR (-60 KT SOUTH)',
      },
    ],
    hint: 'Two severe shear fronts ahead. Keep Vr locked onto the emerald centerline!',
  },
];
