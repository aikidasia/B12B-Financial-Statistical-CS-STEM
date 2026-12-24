export type ScreenState = 'title' | 'playing' | 'clear' | 'gameover';

export type JunctionMode = 'signal' | 'roundabout_std' | 'roundabout_turbo';

export type Direction = 'E' | 'W' | 'N' | 'S';

export type SignalPhase = 'EW_GREEN' | 'EW_YELLOW' | 'NS_GREEN' | 'NS_YELLOW';

export type VehicleKind = 'sedan' | 'compact' | 'bus';

export interface JunctionConfig {
  id: string;
  label: string;
  x: number;
  y: number;
  initialOffset: number; // seconds within cycle
  initialEwSplit: number; // 0.30..0.75
  initialMode: JunctionMode;
  nsDemand: number; // vehicles/sec spawning N/S through this junction
  nsBusRatio: number; // fraction of N/S vehicles that are buses
  idealWaveNote: string;
}

export interface SegmentConfig {
  id: string;
  label: string;
  fromId: string;
  toId: string;
  axis: 'H' | 'V';
  initialBusLane: boolean;
}

export interface CorridorConfig {
  id: string;
  axis: 'H' | 'V';
  coord: number; // y for H, x for V
  junctionIds: string[]; // ordered low->high coord
  demandForward: number; // E or S vehicles/sec
  demandBackward: number; // W or N vehicles/sec
  busRatio: number; // 0..1
}

export interface SectorConfig {
  index: number;
  code: string;
  name: string;
  subtitle: string;
  worldWidth: number;
  worldHeight: number;
  cycleDuration: number; // seconds (sim time)
  targetPph: number;
  targetRating: number;
  stabilizeSeconds: number;
  maxBusLanes: number;
  maxRoundabouts: number;
  gridlockThreshold: number; // queued vehicles at one junction to trigger gridlock
  junctions: JunctionConfig[];
  segments: SegmentConfig[];
  corridors: CorridorConfig[];
}

export interface JunctionState {
  id: string;
  label: string;
  x: number;
  y: number;
  mode: JunctionMode;
  offset: number;
  ewSplit: number;
  phase: SignalPhase;
  phaseProgress: number; // 0..1
  queueCount: number;
  queueEw: number;
  queueNs: number;
  gridlocked: boolean;
  gridlockTimer: number;
  isBottleneck: boolean;
  paxPerLaneMin: number;
  clearedPaxWindow: number;
  roundaboutCooldown: number;
  idealWaveNote: string;
}

export interface SegmentState {
  id: string;
  label: string;
  fromId: string;
  toId: string;
  axis: 'H' | 'V';
  busLane: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface VehicleEntity {
  id: number;
  kind: VehicleKind;
  passengers: number;
  dir: Direction;
  axis: 'H' | 'V';
  corridorCoord: number; // centerline y (for H) or x (for V)
  laneOffset: number; // perpendicular offset from centerline
  x: number;
  y: number;
  speed: number;
  maxSpeed: number;
  length: number;
  waiting: boolean;
  waitTime: number;
  inBusLane: boolean;
  orbitingJunctionId: string | null;
  orbitAngle: number;
  orbitProgress: number;
  exited: boolean;
  clearedJunctionIds: Set<string>;
}

export interface PulseEffect {
  id: number;
  x: number;
  y: number;
  color: number;
  text: string;
  age: number;
  duration: number;
}

export interface SimSnapshot {
  screen: ScreenState;
  sectorIndex: number;
  sectorCount: number;
  sectorName: string;
  pph: number;
  peakPph: number;
  targetPph: number;
  paxPerLaneMin: number;
  busPaxShare: number;
  rating: number;
  targetRating: number;
  stabilizeProgress: number; // 0..100
  gridlockCount: number;
  bottleneckJunctionId: string | null;
  usedBusLanes: number;
  maxBusLanes: number;
  usedRoundabouts: number;
  maxRoundabouts: number;
  simTime: number;
  paused: boolean;
  speedMult: number;
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    score: number;
    lives: number;
    player: {
      sectorIndex: number;
      selectedJunctionId: string;
      pph: number;
      rating: number;
      stabilizeProgress: number;
    };
    gridlockCount: number;
    paxPerLaneMin: number;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  selectSector(index: number): void;
  selectJunction(id: string): void;
  toggleBusLane(segId: string): void;
  setJunctionMode(id: string, mode: JunctionMode): void;
  setJunctionOffset(id: string, offset: number): void;
  setJunctionSplit(id: string, split: number): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
