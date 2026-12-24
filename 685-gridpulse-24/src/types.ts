export type ScreenState = 'title' | 'playing' | 'gameover' | 'victory';
export type StorageMode = 'charge' | 'hold' | 'discharge';
export type CityFeederMode = 'full' | 'eco' | 'off';

export interface SwitchState {
  solarToGrid: boolean;
  windToGrid: boolean;
  backupToGrid: boolean;
  storageMode: StorageMode;
  cityFeeder: CityFeederMode;
  emergencyTie: boolean;
}

export interface UpgradeState {
  aiUnlocked: boolean;
  aiEnabled: boolean;
  inverterUnlocked: boolean;
  capBankUnlocked: boolean;
}

export interface CloudEvent {
  startHour: number;
  endHour: number;
  severity: number; // 0.55 to 0.78 solar drop
  label: string;
}

export interface NodeStrains {
  solar: boolean;
  wind: boolean;
  backup: boolean;
  storage: boolean;
  hub: boolean;
  hospital: boolean;
  city: boolean;
}

export interface PipeFlows {
  solarToHub: number;
  windToHub: number;
  backupToHub: number;
  hubToStorage: number; // >0 charging, <0 discharging
  hubToHospital: number;
  hubToCity: number;
  storageToHospital: number;
}

export interface SimSnapshot {
  screen: ScreenState;
  day: number;
  hour: number; // 0..24 (starts at 06:00 -> runs 24h elapsed to 06:00 next day, or 00:00..24:00!)
  elapsedHours: number; // 0..24
  speed: 0 | 1 | 2;
  score: number;
  gridPoints: number;

  // Instantaneous Power (kW)
  solarPotentialKw: number;
  solarActiveKw: number;
  windPotentialKw: number;
  windActiveKw: number;
  backupKw: number;
  storageFlowKw: number; // + discharging to grid, - charging from grid
  totalSupplyKw: number;
  hospitalDemandKw: number;
  hospitalSuppliedKw: number;
  cityDemandKw: number;
  citySuppliedKw: number;
  totalDemandKw: number;
  netBalanceKw: number;
  curtailedKw: number;
  hubThroughputKw: number;

  // Cumulative Energy (kWh)
  storedKwh: number;
  storageCapacityKwh: number;
  storageEfficiency: number; // 0.88 or 0.95
  maxChargeKw: number;
  maxDischargeKw: number;
  curtailedKwh: number;
  backupUsedKwh: number;
  renewableDeliveredKwh: number;
  totalDeliveredKwh: number;

  // Stability & Health
  hospitalStability: number; // 0..100
  cityStability: number; // 0..100
  gridStability: number; // weighted 0..100
  renewableEfficiencyPct: number; // 0..100

  // Weather & Events
  cloudFactor: number; // 0..0.8
  activeEventText: string | null;
  activeEventType: 'storm' | 'danger' | 'info' | null;
  cloudEvents: CloudEvent[];

  switches: SwitchState;
  upgrades: UpgradeState;
  strains: NodeStrains;
  flows: PipeFlows;
}

export interface SaveData {
  bestScore: number;
  highestDay: number;
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    score: number;
    lives: number;
    day: number;
    hour: number;
    storedKwh: number;
    hospitalStability: number;
    curtailedKwh: number;
    totalSupplyKw: number;
    totalDemandKw: number;
    player: { x: number; y: number };
    switches: SwitchState;
    upgrades: UpgradeState;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  toggleSwitch(name: keyof SwitchState): void;
  buyUpgrade(name: 'ai' | 'inverter' | 'capbank'): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
