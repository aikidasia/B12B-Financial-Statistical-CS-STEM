export interface Vec2 {
  x: number;
  y: number;
}

export type PanelType = 'fabric' | 'diffuser' | 'baffle' | 'basstrap';

export interface PanelSpec {
  type: PanelType;
  name: string;
  shortName: string;
  alpha: number;           // Mid/high frequency absorption coefficient [0..1]
  lowAlpha: number;        // Low-frequency rumble absorption [0..1]
  scatterCount: number;    // 1 = specular, 3 = diffuse scatter
  lengthM: number;         // Physical length in meters
  thicknessM: number;      // Visual thickness in meters
  surfaceSnap: boolean;    // True for wall/ceiling mounted; false for suspended baffles
  rotatable: boolean;      // True for angled baffles
  color: string;
  accentColor: string;
  badge: string;
  summary: string;
}

export interface WallSegment {
  id: string;
  a: Vec2;
  b: Vec2;
  alpha: number;           // Raw surface absorption coefficient
  material: 'concrete' | 'stage' | 'seating' | 'balcony' | 'bleed';
  mountable: boolean;      // Can wall panels snap to this segment?
}

export interface RumbleSource {
  id: string;
  wallId: string;
  pos: Vec2;               // Center on bleed wall
  normal: Vec2;            // Direction pointing into auditorium
  strengthDb: number;      // Raw unmitigated low-end bleed in dB
  label: string;           // e.g. "HVAC MECHANICAL ROOM"
  roomRect: { x: number; y: number; w: number; h: number };
}

export interface ListenerZone {
  id: string;
  name: string;
  pos: Vec2;
  radiusM: number;
  minDb: number;
}

export interface VenueTargets {
  rt60Min: number;
  rt60Max: number;
  clarityMin: number;      // Percentage 0..100
  maxRumbleDb: number;
  maxSlapBack: number;     // Usually 0
  maxDeadSpots: number;    // Usually 0
}

export interface VenueConfig {
  id: string;
  index: number;
  code: string;
  name: string;
  bookingTitle: string;
  goalSummary: string;
  description: string;
  widthM: number;          // Auditorium cross-section width in meters
  heightM: number;         // Cross-section height in meters
  depthExtrusionM: number; // Hall width perpendicular to section (for Sabine volume)
  polygon: Vec2[];         // Interior polygon for heat map clipping & volume
  walls: WallSegment[];
  stageSource: Vec2;
  emitAngleMinDeg: number; // Emission arc in degrees (0 = +X right, -90 = up)
  emitAngleMaxDeg: number;
  listeners: ListenerZone[];
  rumbleSources: RumbleSource[];
  budgetPanels: number;
  parPanels: number;       // For 3-star efficiency bonus
  targets: VenueTargets;
  seatingTiers: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  balconySlab?: Vec2[];
}

export interface PlacedPanel {
  id: string;
  type: PanelType;
  x: number;
  y: number;
  angleRad: number;        // Orientation of panel line segment
  lengthM: number;
  wallId?: string;         // Attached wall if snapped
}

export interface RaySegment {
  a: Vec2;
  b: Vec2;
  startDistM: number;
  endDistM: number;
  energy: number;          // 0..1
  bounce: number;
  diffused: boolean;
  hitType: 'wall' | 'fabric' | 'diffuser' | 'baffle' | 'basstrap' | 'none';
  slapBackFlag: boolean;   // True if this ray causes a >50ms high-energy arrival at a listener
  arrivalDelayMs?: number;
}

export interface ImpulseSpike {
  delayMs: number;
  energy: number;
  isDirect: boolean;
  isSlapBack: boolean;
  diffused: boolean;
  zoneId: string;
}

export interface ZoneMetrics {
  zoneId: string;
  name: string;
  directDistM: number;
  directTimeMs: number;
  db: number;
  earlyEnergy: number;
  lateEnergy: number;
  c50Db: number;
  clarityPct: number;
  slapBackCount: number;
  maxSlapDelayMs: number;
  isDeadSpot: boolean;
  status: 'optimal' | 'dead' | 'slapback';
}

export interface HeatMapGrid {
  cols: number;
  rows: number;
  widthM: number;
  heightM: number;
  db: Float32Array;
  lateRatio: Float32Array;
  inside: Uint8Array;
}

export interface AcousticAnalysis {
  rays: RaySegment[];
  zones: ZoneMetrics[];
  impulses: ImpulseSpike[];
  rt60: number;
  avgClarityPct: number;
  avgC50Db: number;
  avgDb: number;
  rumbleDb: number;
  slapBackZones: number;
  deadSpotZones: number;
  rt60Ok: boolean;
  clarityOk: boolean;
  zonesOk: boolean;
  rumbleOk: boolean;
  allTargetsMet: boolean;
  overallScore: number;    // 0..100
  starsEarned: number;     // 0..3
  heatMap: HeatMapGrid;
}

export interface ActivePulse {
  id: number;
  elapsedSec: number;
  waveDistM: number;
  maxDistM: number;
  active: boolean;
}

export interface SaveData {
  schemaVersion: number;
  unlockedVenues: number;          // 1..4
  venueStars: Record<string, number>;
  bestScores: Record<string, number>;
  lastVenueId: string;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    score: number;
    lives: number;
    venueId: string;
    venueIndex: number;
    panelCount: number;
    rt60: number;
    clarityPct: number;
    rumbleDb: number;
    slapBackZones: number;
    deadSpotZones: number;
    allTargetsMet: boolean;
    heatMapVisible: boolean;
    pulseActive: boolean;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  firePulse(): void;
  loadVenue(index: number): void;
  placePanel(type: PanelType, xM: number, yM: number, angleDeg?: number): boolean;
  clearPanels(): void;
  certify(): boolean;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
