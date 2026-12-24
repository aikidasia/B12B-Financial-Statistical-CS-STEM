import type { SectorConfig } from './types';

/**
 * Four progressive downtown corridor sectors.
 * Travel speed for cars/buses on main corridors is ~135 px/s, so 270 px spacing
 * corresponds to ~2s–3s green-wave offset steps!
 */
export const SECTORS: SectorConfig[] = [
  {
    index: 0,
    code: 'SECTOR 1 / 4',
    name: 'Midtown Spine',
    subtitle: 'Align the 3-junction green wave along Central Ave to clear rush-hour queues.',
    worldWidth: 1120,
    worldHeight: 560,
    cycleDuration: 12,
    targetPph: 3600,
    targetRating: 75,
    stabilizeSeconds: 10,
    maxBusLanes: 2,
    maxRoundabouts: 1,
    gridlockThreshold: 9,
    junctions: [
      {
        id: 'J1',
        label: 'J1 · Central & 1st',
        x: 260,
        y: 280,
        initialOffset: 0,
        initialEwSplit: 0.45,
        initialMode: 'signal',
        nsDemand: 0.22,
        nsBusRatio: 0.08,
        idealWaveNote: 'Anchor junction: Try 0s offset & 60% E-W split.'
      },
      {
        id: 'J2',
        label: 'J2 · Central & 2nd',
        x: 560,
        y: 280,
        initialOffset: 7,
        initialEwSplit: 0.4,
        initialMode: 'signal',
        nsDemand: 0.28,
        nsBusRatio: 0.1,
        idealWaveNote: '300px east of J1 (~2s–3s travel). Sync offset +2s from J1.'
      },
      {
        id: 'J3',
        label: 'J3 · Central & 3rd',
        x: 860,
        y: 280,
        initialOffset: 1,
        initialEwSplit: 0.45,
        initialMode: 'signal',
        nsDemand: 0.22,
        nsBusRatio: 0.08,
        idealWaveNote: '300px east of J2 (~2s–3s travel). Sync offset +2s from J2.'
      }
    ],
    segments: [
      { id: 'S1', label: 'BRT J1–J2', fromId: 'J1', toId: 'J2', axis: 'H', initialBusLane: false },
      { id: 'S2', label: 'BRT J2–J3', fromId: 'J2', toId: 'J3', axis: 'H', initialBusLane: false }
    ],
    corridors: [
      {
        id: 'C_MAIN',
        axis: 'H',
        coord: 280,
        junctionIds: ['J1', 'J2', 'J3'],
        demandForward: 0.56,
        demandBackward: 0.46,
        busRatio: 0.24
      }
    ]
  },
  {
    index: 1,
    code: 'SECTOR 2 / 4',
    name: 'Crosstown Express',
    subtitle: 'Heavy commuter bus demand is trapped behind cars. Activate Dedicated Bus Lanes and sync 4 junctions.',
    worldWidth: 1240,
    worldHeight: 560,
    cycleDuration: 12,
    targetPph: 5000,
    targetRating: 78,
    stabilizeSeconds: 12,
    maxBusLanes: 3,
    maxRoundabouts: 1,
    gridlockThreshold: 9,
    junctions: [
      {
        id: 'J1',
        label: 'J1 · Market & West',
        x: 200,
        y: 280,
        initialOffset: 0,
        initialEwSplit: 0.45,
        initialMode: 'signal',
        nsDemand: 0.24,
        nsBusRatio: 0.1,
        idealWaveNote: 'Corridor entry: Keep 0s offset & 60%+ E-W green.'
      },
      {
        id: 'J2',
        label: 'J2 · Market & Plaza',
        x: 480,
        y: 280,
        initialOffset: 6,
        initialEwSplit: 0.35,
        initialMode: 'signal',
        nsDemand: 0.36,
        nsBusRatio: 0.12,
        idealWaveNote: 'Heavy cross-street! Sync +2s or convert to Roundabout.'
      },
      {
        id: 'J3',
        label: 'J3 · Market & Civic',
        x: 760,
        y: 280,
        initialOffset: 10,
        initialEwSplit: 0.4,
        initialMode: 'signal',
        nsDemand: 0.32,
        nsBusRatio: 0.12,
        idealWaveNote: '280px east of J2. Sync +2s from J2 & enable BRT.'
      },
      {
        id: 'J4',
        label: 'J4 · Market & East',
        x: 1040,
        y: 280,
        initialOffset: 2,
        initialEwSplit: 0.45,
        initialMode: 'signal',
        nsDemand: 0.24,
        nsBusRatio: 0.1,
        idealWaveNote: 'Final wave gate: Sync +2s from J3 for full express flow.'
      }
    ],
    segments: [
      { id: 'S1', label: 'BRT J1–J2', fromId: 'J1', toId: 'J2', axis: 'H', initialBusLane: false },
      { id: 'S2', label: 'BRT J2–J3', fromId: 'J2', toId: 'J3', axis: 'H', initialBusLane: false },
      { id: 'S3', label: 'BRT J3–J4', fromId: 'J3', toId: 'J4', axis: 'H', initialBusLane: false }
    ],
    corridors: [
      {
        id: 'C_MAIN',
        axis: 'H',
        coord: 280,
        junctionIds: ['J1', 'J2', 'J3', 'J4'],
        demandForward: 0.72,
        demandBackward: 0.62,
        busRatio: 0.3
      }
    ]
  },
  {
    index: 2,
    code: 'SECTOR 3 / 4',
    name: 'Civic Plaza Grid',
    subtitle: 'Chaotic 2×2 downtown arterial grid! Convert high-conflict cross junctions into Roundabouts.',
    worldWidth: 1120,
    worldHeight: 620,
    cycleDuration: 12,
    targetPph: 6800,
    targetRating: 78,
    stabilizeSeconds: 13,
    maxBusLanes: 2,
    maxRoundabouts: 2,
    gridlockThreshold: 10,
    junctions: [
      {
        id: 'J1',
        label: 'J1 · North & Oak',
        x: 360,
        y: 205,
        initialOffset: 0,
        initialEwSplit: 0.45,
        initialMode: 'signal',
        nsDemand: 0.34,
        nsBusRatio: 0.16,
        idealWaveNote: 'NW Hub: High N-S & E-W conflict. Great Roundabout candidate.'
      },
      {
        id: 'J2',
        label: 'J2 · North & Pine',
        x: 760,
        y: 205,
        initialOffset: 6,
        initialEwSplit: 0.4,
        initialMode: 'signal',
        nsDemand: 0.32,
        nsBusRatio: 0.16,
        idealWaveNote: '400px east of J1 (~3s travel). Sync +3s from J1.'
      },
      {
        id: 'J3',
        label: 'J3 · South & Oak',
        x: 360,
        y: 415,
        initialOffset: 7,
        initialEwSplit: 0.4,
        initialMode: 'signal',
        nsDemand: 0.34,
        nsBusRatio: 0.16,
        idealWaveNote: 'SW Hub: Balance 50/50 split or upgrade to Turbo Roundabout.'
      },
      {
        id: 'J4',
        label: 'J4 · South & Pine',
        x: 760,
        y: 415,
        initialOffset: 1,
        initialEwSplit: 0.45,
        initialMode: 'signal',
        nsDemand: 0.32,
        nsBusRatio: 0.16,
        idealWaveNote: '400px east of J3 (~3s travel). Sync +3s from J3.'
      }
    ],
    segments: [
      { id: 'S1', label: 'BRT North', fromId: 'J1', toId: 'J2', axis: 'H', initialBusLane: false },
      { id: 'S2', label: 'BRT South', fromId: 'J3', toId: 'J4', axis: 'H', initialBusLane: false }
    ],
    corridors: [
      {
        id: 'C_NORTH',
        axis: 'H',
        coord: 205,
        junctionIds: ['J1', 'J2'],
        demandForward: 0.54,
        demandBackward: 0.48,
        busRatio: 0.28
      },
      {
        id: 'C_SOUTH',
        axis: 'H',
        coord: 415,
        junctionIds: ['J3', 'J4'],
        demandForward: 0.54,
        demandBackward: 0.48,
        busRatio: 0.28
      }
    ]
  },
  {
    index: 3,
    code: 'SECTOR 4 / 4',
    name: 'Metro Nexus Rush',
    subtitle: 'Six interlocking 4-way downtown junctions at peak rush hour. Combine Green Waves, BRT & Turbo Roundabouts.',
    worldWidth: 1240,
    worldHeight: 620,
    cycleDuration: 12,
    targetPph: 9000,
    targetRating: 80,
    stabilizeSeconds: 14,
    maxBusLanes: 4,
    maxRoundabouts: 3,
    gridlockThreshold: 10,
    junctions: [
      {
        id: 'J1',
        label: 'J1 · Uptown West',
        x: 280,
        y: 205,
        initialOffset: 0,
        initialEwSplit: 0.45,
        initialMode: 'signal',
        nsDemand: 0.28,
        nsBusRatio: 0.15,
        idealWaveNote: 'North Corridor anchor: 0s offset, 60% E-W.'
      },
      {
        id: 'J2',
        label: 'J2 · Uptown Core',
        x: 620,
        y: 205,
        initialOffset: 7,
        initialEwSplit: 0.35,
        initialMode: 'signal',
        nsDemand: 0.4,
        nsBusRatio: 0.18,
        idealWaveNote: 'Primary northern bottleneck! Turbo Roundabout shines here.'
      },
      {
        id: 'J3',
        label: 'J3 · Uptown East',
        x: 960,
        y: 205,
        initialOffset: 2,
        initialEwSplit: 0.45,
        initialMode: 'signal',
        nsDemand: 0.28,
        nsBusRatio: 0.15,
        idealWaveNote: '340px east of J2 (~3s travel). Sync offset +3s.'
      },
      {
        id: 'J4',
        label: 'J4 · Midtown West',
        x: 280,
        y: 415,
        initialOffset: 5,
        initialEwSplit: 0.45,
        initialMode: 'signal',
        nsDemand: 0.28,
        nsBusRatio: 0.15,
        idealWaveNote: 'South Corridor anchor: 0s offset, 60% E-W.'
      },
      {
        id: 'J5',
        label: 'J5 · Midtown Core',
        x: 620,
        y: 415,
        initialOffset: 11,
        initialEwSplit: 0.35,
        initialMode: 'signal',
        nsDemand: 0.4,
        nsBusRatio: 0.18,
        idealWaveNote: 'Primary southern bottleneck! Convert to Roundabout.'
      },
      {
        id: 'J6',
        label: 'J6 · Midtown East',
        x: 960,
        y: 415,
        initialOffset: 4,
        initialEwSplit: 0.45,
        initialMode: 'signal',
        nsDemand: 0.28,
        nsBusRatio: 0.15,
        idealWaveNote: '340px east of J5 (~3s travel). Sync offset +3s.'
      }
    ],
    segments: [
      { id: 'S1', label: 'BRT N1–2', fromId: 'J1', toId: 'J2', axis: 'H', initialBusLane: false },
      { id: 'S2', label: 'BRT N2–3', fromId: 'J2', toId: 'J3', axis: 'H', initialBusLane: false },
      { id: 'S3', label: 'BRT S4–5', fromId: 'J4', toId: 'J5', axis: 'H', initialBusLane: false },
      { id: 'S4', label: 'BRT S5–6', fromId: 'J5', toId: 'J6', axis: 'H', initialBusLane: false }
    ],
    corridors: [
      {
        id: 'C_NORTH',
        axis: 'H',
        coord: 205,
        junctionIds: ['J1', 'J2', 'J3'],
        demandForward: 0.62,
        demandBackward: 0.54,
        busRatio: 0.3
      },
      {
        id: 'C_SOUTH',
        axis: 'H',
        coord: 415,
        junctionIds: ['J4', 'J5', 'J6'],
        demandForward: 0.62,
        demandBackward: 0.54,
        busRatio: 0.3
      }
    ]
  }
];
