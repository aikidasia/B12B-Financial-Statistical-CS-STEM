import { LevelConfig, GhostMember } from './types';

// Material pricing & structural constants
export const MATERIAL_SPEC = {
  road: {
    costPerMeter: 120,
    maxLength: 5.5,
    EA: 480000, // kN axial stiffness
    tensionCapacity: 640, // kN
    compressionCapacity: 600, // kN
    weightPerMeter: 5.0, // kN/m dead load
  },
  strut: {
    costPerMeter: 65,
    maxLength: 6.5,
    EA: 360000, // kN axial stiffness
    tensionCapacity: 560, // kN
    compressionCapacity: 510, // kN (further reduced by slenderness buckling for long struts)
    weightPerMeter: 2.5, // kN/m dead load
  },
} as const;

function buildWarrenTruss(span: number, bays: number, height: number, inverted = false): GhostMember[] {
  const members: GhostMember[] = [];
  const dx = span / bays;
  const dir = inverted ? -1 : 1;

  // Road deck segments along y=0
  for (let i = 0; i < bays; i++) {
    members.push({ x1: i * dx, y1: 0, x2: (i + 1) * dx, y2: 0, type: 'road' });
  }

  // Top (or bottom) chord nodes at half-bay offsets
  for (let i = 0; i < bays; i++) {
    const cx = (i + 0.5) * dx;
    const cy = dir * height;
    members.push({ x1: i * dx, y1: 0, x2: cx, y2: cy, type: 'strut' });
    members.push({ x1: (i + 1) * dx, y1: 0, x2: cx, y2: cy, type: 'strut' });
    if (i > 0) {
      members.push({ x1: (i - 0.5) * dx, y1: cy, x2: cx, y2: cy, type: 'strut' });
    }
  }
  return members;
}

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    code: 'SPAN 01',
    name: 'NARROW CREEK',
    subtitle: 'Triangulate a 12m Warren truss to carry a 14t survey pickup.',
    spanMeters: 12,
    waterY: -6.5,
    budget: 4200,
    truck: {
      name: 'Utility Pickup',
      spriteKey: 'truck_light',
      massTons: 14,
      widthMeters: 3.4,
      heightMeters: 1.7,
      axleOffsets: [-1.05, 1.05],
      axleWeights: [0.48, 0.52],
      speedMps: 3.8,
    },
    anchors: [
      { x: 0, y: 0, label: 'A1' },
      { x: 12, y: 0, label: 'A2' },
    ],
    ghostGuide: buildWarrenTruss(12, 3, 3, false),
  },
  {
    id: 2,
    code: 'SPAN 02',
    name: 'TIMBER RAVINE',
    subtitle: 'Longer 16m gorge with a 24t stone dump truck. Deepen your truss!',
    spanMeters: 16,
    waterY: -7.5,
    budget: 6200,
    truck: {
      name: 'Stone Dump Truck',
      spriteKey: 'truck_medium',
      massTons: 24,
      widthMeters: 4.1,
      heightMeters: 2.05,
      axleOffsets: [-1.35, -0.45, 1.25],
      axleWeights: [0.34, 0.34, 0.32],
      speedMps: 3.5,
    },
    anchors: [
      { x: 0, y: 0, label: 'A1' },
      { x: 0, y: -3, label: 'B1' },
      { x: 16, y: 0, label: 'A2' },
      { x: 16, y: -3, label: 'B2' },
    ],
    ghostGuide: [
      ...buildWarrenTruss(16, 4, 3, false),
      { x1: 0, y1: -3, x2: 4, y2: 0, type: 'strut' },
      { x1: 16, y1: -3, x2: 12, y2: 0, type: 'strut' },
    ],
  },
  {
    id: 3,
    code: 'SPAN 03',
    name: 'TWIN-PIER GORGE',
    subtitle: 'Use the central rock pier anchor to channel compression loads downward.',
    spanMeters: 20,
    waterY: -8.0,
    budget: 7400,
    pierX: 10,
    pierTopY: -4,
    truck: {
      name: 'Heavy Dump Truck',
      spriteKey: 'truck_medium',
      massTons: 34,
      widthMeters: 4.2,
      heightMeters: 2.1,
      axleOffsets: [-1.4, -0.45, 1.3],
      axleWeights: [0.35, 0.35, 0.30],
      speedMps: 3.4,
    },
    anchors: [
      { x: 0, y: 0, label: 'A1' },
      { x: 10, y: -4, label: 'P1' },
      { x: 20, y: 0, label: 'A2' },
    ],
    ghostGuide: [
      // Road deck (5 bays of 4m)
      { x1: 0, y1: 0, x2: 4, y2: 0, type: 'road' },
      { x1: 4, y1: 0, x2: 8, y2: 0, type: 'road' },
      { x1: 8, y1: 0, x2: 12, y2: 0, type: 'road' },
      { x1: 12, y1: 0, x2: 16, y2: 0, type: 'road' },
      { x1: 16, y1: 0, x2: 20, y2: 0, type: 'road' },
      // Pier V-struts
      { x1: 10, y1: -4, x2: 8, y2: 0, type: 'strut' },
      { x1: 10, y1: -4, x2: 12, y2: 0, type: 'strut' },
      { x1: 10, y1: -4, x2: 4, y2: 0, type: 'strut' },
      { x1: 10, y1: -4, x2: 16, y2: 0, type: 'strut' },
      // Top truss over outer bays
      { x1: 0, y1: 0, x2: 4, y2: 3, type: 'strut' },
      { x1: 4, y1: 0, x2: 4, y2: 3, type: 'strut' },
      { x1: 4, y1: 3, x2: 8, y2: 0, type: 'strut' },
      { x1: 12, y1: 0, x2: 16, y2: 3, type: 'strut' },
      { x1: 16, y1: 0, x2: 16, y2: 3, type: 'strut' },
      { x1: 16, y1: 3, x2: 20, y2: 0, type: 'strut' },
      { x1: 4, y1: 3, x2: 10, y2: 3, type: 'strut' },
      { x1: 10, y1: 3, x2: 16, y2: 3, type: 'strut' },
      { x1: 8, y1: 0, x2: 10, y2: 3, type: 'strut' },
      { x1: 12, y1: 0, x2: 10, y2: 3, type: 'strut' },
    ],
  },
  {
    id: 4,
    code: 'SPAN 04',
    name: 'DEEP RIVER CANYON',
    subtitle: '20m sheer canyon with a 42t steel-girder freight flatbed.',
    spanMeters: 20,
    waterY: -9.0,
    budget: 10500,
    truck: {
      name: 'Girder Flatbed',
      spriteKey: 'truck_heavy',
      massTons: 42,
      widthMeters: 4.8,
      heightMeters: 2.35,
      axleOffsets: [-1.75, -0.75, 1.55],
      axleWeights: [0.36, 0.36, 0.28],
      speedMps: 3.2,
    },
    anchors: [
      { x: 0, y: 0, label: 'A1' },
      { x: 0, y: -4, label: 'B1' },
      { x: 20, y: 0, label: 'A2' },
      { x: 20, y: -4, label: 'B2' },
    ],
    ghostGuide: [
      ...buildWarrenTruss(20, 5, 4, false),
      { x1: 0, y1: -4, x2: 4, y2: 0, type: 'strut' },
      { x1: 20, y1: -4, x2: 16, y2: 0, type: 'strut' },
      { x1: 0, y1: -4, x2: 6, y2: -3, type: 'strut' },
      { x1: 6, y1: -3, x2: 4, y2: 0, type: 'strut' },
      { x1: 6, y1: -3, x2: 8, y2: 0, type: 'strut' },
      { x1: 20, y1: -4, x2: 14, y2: -3, type: 'strut' },
      { x1: 14, y1: -3, x2: 16, y2: 0, type: 'strut' },
      { x1: 14, y1: -3, x2: 12, y2: 0, type: 'strut' },
      { x1: 6, y1: -3, x2: 10, y2: -3, type: 'strut' },
      { x1: 10, y1: -3, x2: 14, y2: -3, type: 'strut' },
      { x1: 10, y1: -3, x2: 8, y2: 0, type: 'strut' },
      { x1: 10, y1: -3, x2: 12, y2: 0, type: 'strut' },
    ],
  },
  {
    id: 5,
    code: 'SPAN 05',
    name: 'HEAVY FREIGHT SPAN',
    subtitle: '24m master span rated for a 48t heavy-haul freight semi.',
    spanMeters: 24,
    waterY: -9.5,
    budget: 13200,
    truck: {
      name: 'Heavy Freight Semi',
      spriteKey: 'truck_heavy',
      massTons: 48,
      widthMeters: 5.0,
      heightMeters: 2.45,
      axleOffsets: [-1.85, -0.8, 1.65],
      axleWeights: [0.36, 0.36, 0.28],
      speedMps: 3.1,
    },
    anchors: [
      { x: 0, y: 0, label: 'A1' },
      { x: 0, y: -4, label: 'B1' },
      { x: 24, y: 0, label: 'A2' },
      { x: 24, y: -4, label: 'B2' },
    ],
    ghostGuide: [
      ...buildWarrenTruss(24, 6, 4, false),
      { x1: 0, y1: -4, x2: 4, y2: 0, type: 'strut' },
      { x1: 24, y1: -4, x2: 20, y2: 0, type: 'strut' },
      { x1: 0, y1: -4, x2: 6, y2: -3, type: 'strut' },
      { x1: 6, y1: -3, x2: 4, y2: 0, type: 'strut' },
      { x1: 6, y1: -3, x2: 8, y2: 0, type: 'strut' },
      { x1: 24, y1: -4, x2: 18, y2: -3, type: 'strut' },
      { x1: 18, y1: -3, x2: 20, y2: 0, type: 'strut' },
      { x1: 18, y1: -3, x2: 16, y2: 0, type: 'strut' },
      { x1: 6, y1: -3, x2: 12, y2: -3, type: 'strut' },
      { x1: 12, y1: -3, x2: 18, y2: -3, type: 'strut' },
      { x1: 12, y1: -3, x2: 8, y2: 0, type: 'strut' },
      { x1: 12, y1: -3, x2: 12, y2: 0, type: 'strut' },
      { x1: 12, y1: -3, x2: 16, y2: 0, type: 'strut' },
    ],
  },
];
