export type GameScreen = 'title' | 'playing' | 'summary';
export type ThermalViewMode = 'arch' | 'hybrid' | 'ir';

export interface RoofTierConfig {
  id: number;
  name: string;
  albedo: number;
  cost: number;
  colorHex: string;
  desc: string;
}

export interface InsulationTierConfig {
  id: number;
  name: string;
  rValueWall: number; // Imperial R-value
  rValueRoof: number;
  cost: number;
  thicknessVisual: number;
  desc: string;
}

export interface DesignParams {
  overhangDepth: number; // meters: 0.25 .. 2.40
  overhangAngle: number; // degrees downward tilt: 0 .. 35
  roofTier: number; // 0: Dark Shingle, 1: Terracotta Ceramic, 2: Cool-Roof White
  insulationTier: number; // 0: R-11, 1: R-21, 2: R-38
  pcmEnabled: boolean; // Phase-Change Thermal Mass active
  louverOpenness: number; // 0..1 (0% closed .. 100% open)
  houseOrientation: number; // degrees 0..360 (0 = front/main windows facing South)
}

export interface HeatFlowMetrics {
  roofRadiationW: number; // Absorbed solar radiation on roof (W)
  windowRadiationW: number; // Transmitted solar radiation through windows (W)
  conductionW: number; // Net conductive heat gain through walls & roof (W)
  convectionW: number; // Net convective heat flow through louvers (W, negative = cooling!)
  pcmFlowW: number; // Heat absorbed by PCM (negative = cooling interior, positive = releasing)
  acCoolingW: number; // Active AC heat removal (W, >= 0)
  netHeatW: number; // Net heat gain/loss into interior air
  windowShadeFactor: number; // 0..1 average shading across sunlit windows
}

export interface SurfaceTemps {
  roof: number;
  wallSouth: number;
  wallWest: number;
  wallEast: number;
  wallNorth: number;
  windowSouth: number;
  windowWest: number;
  floor: number;
  indoor: number;
}

export interface AlarmBreach {
  id: 'roof' | 'window_south' | 'window_west' | 'wall' | 'louvers' | 'indoor';
  label: string;
  hint: string;
  severity: 'warn' | 'critical';
  localPos: [number, number, number]; // Position in house-local 3D space
}

export interface HeatwaveInfo {
  active: boolean;
  warning: boolean;
  countdownHours: number;
  intensityC: number;
  label: string;
}

export interface SimState {
  day: number; // 1..3 (or higher in sandbox)
  maxDays: number;
  sandbox: boolean;
  timeOfDay: number; // 0..24 hours
  simSpeed: number; // 0 (paused), 1, 2
  outdoorTemp: number; // °C
  indoorTemp: number; // °C
  pcmCharge: number; // 0..1 (0 = cool/ready to absorb, 1 = saturated/melted)
  solarIrradiance: number; // W/m^2
  sunElevationDeg: number; // degrees above horizon
  sunAzimuthDeg: number; // degrees clockwise from North
  sunDir: [number, number, number]; // unit vector toward sun in world space
  windSpeed: number; // m/s
  acPowerKw: number; // instant kW
  totalKwh: number; // cumulative kWh across run
  baselineKwh: number; // uninsulated baseline kWh for comparison
  peakIndoorTemp: number; // °C
  comfortBreachSeconds: number; // time spent > 26°C
  budget: number; // remaining engineering budget ($)
  spent: number;
  efficiencyScore: number; // 0..100
  stars: number; // 1..3
  surfaces: SurfaceTemps;
  flows: HeatFlowMetrics;
  heatwave: HeatwaveInfo;
  alarms: AlarmBreach[];
}

export interface GameHandle {
  state: {
    screen: GameScreen;
    score: number;
    lives: number;
    day: number;
    timeOfDay: number;
    outdoorTemp: number;
    indoorTemp: number;
    totalKwh: number;
    budget: number;
    thermalMode: ThermalViewMode;
    alarms: number;
    heatwaveActive: boolean;
    player: { x: number; y: number; z: number };
    [key: string]: unknown;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  setThermalMode(mode: ThermalViewMode): void;
  setDesign(partial: Partial<DesignParams>): void;
  startGame(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
