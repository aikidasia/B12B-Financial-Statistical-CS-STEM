import type { LevelDef } from './types';

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    name: 'PINECREST ATOLL',
    subtitle: 'Introductory shortest-path relaxation & 0-odd Euler circuit',
    startBattery: 100,
    nodes: [
      { id: 'A', label: 'A', name: 'Med Hub', x: 0.16, y: 0.50, isHub: true },
      { id: 'B', label: 'B', name: 'Pine Cove', x: 0.38, y: 0.26 },
      { id: 'C', label: 'C', name: 'Mid Ridge', x: 0.48, y: 0.64 },
      { id: 'D', label: 'D', name: 'East Bluff', x: 0.70, y: 0.28 },
      { id: 'E', label: 'E', name: 'Haven Bay', x: 0.84, y: 0.54, isTarget: true },
    ],
    edges: [
      { id: 'e1', from: 'A', to: 'B', weight: 2 },
      { id: 'e2', from: 'A', to: 'C', weight: 5 },
      { id: 'e3', from: 'B', to: 'C', weight: 2 },
      { id: 'e4', from: 'C', to: 'D', weight: 3 },
      { id: 'e5', from: 'C', to: 'E', weight: 6, crosswindCost: 45 },
      { id: 'e6', from: 'D', to: 'E', weight: 2, crosswindCost: 35 },
    ],
    // Degrees: A:2, B:2, C:4, D:2, E:2 => 0 odd vertices (Euler Circuit Possible!)
    // Shortest path A->B(2)->C(4)->D(7)->E(9) by clearing D-E (35% battery)
  },
  {
    id: 2,
    name: 'KESTREL RIDGE',
    subtitle: 'Crosswind bypass & 2-odd Euler path',
    startBattery: 95,
    nodes: [
      { id: 'A', label: 'A', name: 'Med Hub', x: 0.15, y: 0.48, isHub: true },
      { id: 'B', label: 'B', name: 'North Crag', x: 0.36, y: 0.24 },
      { id: 'C', label: 'C', name: 'Basin', x: 0.38, y: 0.68 },
      { id: 'D', label: 'D', name: 'Wind Pass', x: 0.62, y: 0.30 },
      { id: 'E', label: 'E', name: 'South Dell', x: 0.64, y: 0.72 },
      { id: 'F', label: 'F', name: 'Kestrel Peak', x: 0.85, y: 0.50, isTarget: true },
    ],
    edges: [
      { id: 'e1', from: 'A', to: 'B', weight: 3 },
      { id: 'e2', from: 'A', to: 'C', weight: 2 },
      { id: 'e3', from: 'B', to: 'D', weight: 2, crosswindCost: 35 },
      { id: 'e4', from: 'C', to: 'D', weight: 4 },
      { id: 'e5', from: 'C', to: 'E', weight: 2 },
      { id: 'e6', from: 'D', to: 'F', weight: 3 },
      { id: 'e7', from: 'E', to: 'F', weight: 5, crosswindCost: 45 },
    ],
    // Degrees: A:2, B:2, C:3(odd), D:3(odd), E:2, F:2 => 2 odd vertices (Euler Path Possible!)
    // Shortest path A->B(3)->D(5)->F(8) by clearing B-D (35% battery)
  },
  {
    id: 3,
    name: 'SHATTERPEAK ISLES',
    subtitle: 'Tight battery budget & 4-odd Euler impossibility proof',
    startBattery: 85,
    nodes: [
      { id: 'A', label: 'A', name: 'Med Hub', x: 0.15, y: 0.50, isHub: true },
      { id: 'B', label: 'B', name: 'Slate Point', x: 0.36, y: 0.24 },
      { id: 'C', label: 'C', name: 'Drift Hollow', x: 0.38, y: 0.72 },
      { id: 'D', label: 'D', name: 'Frost Spire', x: 0.62, y: 0.26 },
      { id: 'E', label: 'E', name: 'Gale Arch', x: 0.62, y: 0.72 },
      { id: 'F', label: 'F', name: 'Summit Camp', x: 0.85, y: 0.50, isTarget: true },
    ],
    edges: [
      { id: 'e1', from: 'A', to: 'B', weight: 2 },
      { id: 'e2', from: 'A', to: 'C', weight: 4 },
      { id: 'e3', from: 'B', to: 'C', weight: 1 },
      { id: 'e4', from: 'B', to: 'D', weight: 6, crosswindCost: 45 },
      { id: 'e5', from: 'C', to: 'E', weight: 3 },
      { id: 'e6', from: 'D', to: 'E', weight: 2 },
      { id: 'e7', from: 'D', to: 'F', weight: 2, crosswindCost: 40 },
      { id: 'e8', from: 'E', to: 'F', weight: 6 },
    ],
    // Degrees: A:2, B:3(odd), C:3(odd), D:3(odd), E:3(odd), F:2 => 4 odd vertices (Euler IMPOSSIBLE!)
    // Clearing both B-D(45) + D-F(40) = 85 -> Signal Loss! Must only clear D-F (40%)!
  },
  {
    id: 4,
    name: 'CLOUDSPIRE CHAIN',
    subtitle: 'Multi-branch relaxation & 7-village Euler path',
    startBattery: 90,
    nodes: [
      { id: 'A', label: 'A', name: 'Med Hub', x: 0.13, y: 0.50, isHub: true },
      { id: 'B', label: 'B', name: 'Mist Shelf', x: 0.30, y: 0.24 },
      { id: 'C', label: 'C', name: 'Cedar Cove', x: 0.30, y: 0.74 },
      { id: 'D', label: 'D', name: 'Granite Pass', x: 0.52, y: 0.24 },
      { id: 'E', label: 'E', name: 'Cloud Relay', x: 0.52, y: 0.64 },
      { id: 'F', label: 'F', name: 'Spire Terrace', x: 0.72, y: 0.34 },
      { id: 'G', label: 'G', name: 'Outpost 7', x: 0.87, y: 0.56, isTarget: true },
    ],
    edges: [
      { id: 'e1', from: 'A', to: 'B', weight: 2 },
      { id: 'e2', from: 'A', to: 'C', weight: 3 },
      { id: 'e3', from: 'B', to: 'D', weight: 4 },
      { id: 'e4', from: 'C', to: 'E', weight: 2, crosswindCost: 35 },
      { id: 'e5', from: 'D', to: 'E', weight: 2 },
      { id: 'e6', from: 'D', to: 'F', weight: 5, crosswindCost: 45 },
      { id: 'e7', from: 'E', to: 'F', weight: 1 },
      { id: 'e8', from: 'E', to: 'G', weight: 6, crosswindCost: 45 },
      { id: 'e9', from: 'F', to: 'G', weight: 2 },
    ],
    // Degrees: A:2, B:2, C:2, D:3(odd), E:4, F:3(odd), G:2 => 2 odd vertices (D, F) -> Euler Path Possible!
    // Shortest path A->C(3)->E(5)->F(6)->G(8) by clearing C-E (35% battery).
  },
  {
    id: 5,
    name: 'AETHER SUMMIT',
    subtitle: 'Grand archipelago dispatch & full Euler circuit',
    startBattery: 95,
    nodes: [
      { id: 'A', label: 'A', name: 'Med Hub', x: 0.13, y: 0.50, isHub: true },
      { id: 'B', label: 'B', name: 'North Watch', x: 0.32, y: 0.22 },
      { id: 'C', label: 'C', name: 'Tide Basin', x: 0.34, y: 0.72 },
      { id: 'D', label: 'D', name: 'High Col', x: 0.58, y: 0.22 },
      { id: 'E', label: 'E', name: 'Echo Mesa', x: 0.56, y: 0.78 },
      { id: 'F', label: 'F', name: 'Beacon Crest', x: 0.72, y: 0.52 },
      { id: 'G', label: 'G', name: 'Aether Clinic', x: 0.87, y: 0.34, isTarget: true },
    ],
    edges: [
      { id: 'e1', from: 'A', to: 'B', weight: 2 },
      { id: 'e2', from: 'A', to: 'C', weight: 4 },
      { id: 'e3', from: 'B', to: 'D', weight: 3, crosswindCost: 35 },
      { id: 'e4', from: 'D', to: 'G', weight: 7, crosswindCost: 45 },
      { id: 'e5', from: 'G', to: 'F', weight: 2 },
      { id: 'e6', from: 'F', to: 'E', weight: 2, crosswindCost: 35 },
      { id: 'e7', from: 'E', to: 'C', weight: 3 },
      { id: 'e8', from: 'C', to: 'D', weight: 4 },
      { id: 'e9', from: 'D', to: 'F', weight: 2 },
      { id: 'e10', from: 'C', to: 'F', weight: 6 },
    ],
    // Degrees: A:2, B:2, C:4, D:4, E:2, F:4, G:2 => 0 odd vertices (Euler Circuit Possible!)
    // Shortest path A->B(2)->D(5)->F(7)->G(9) by clearing B-D (35% battery).
  },
];
