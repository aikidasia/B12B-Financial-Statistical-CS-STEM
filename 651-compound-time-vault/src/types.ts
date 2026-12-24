export type CompoundingFrequency = 'annual' | 'quarterly' | 'monthly' | 'daily';

export type ScreenState = 'title' | 'playing' | 'gameover';

export interface VaultConfig {
  id: 'A' | 'B';
  name: string;
  subtitle: string;
  monthlyDeposit: number;
  apy: number;
  frequency: CompoundingFrequency;
  startAge: number;
  color: string;
  glowColor: string;
}

export interface MonthPoint {
  month: number;
  year: number;
  age: number;
  balance: number;
  principal: number;
  interest: number;
  simpleBalance: number;
  effectiveApy: number;
}

export type MilestoneType =
  | 'doubling'
  | 'interest_crossover'
  | 'vault_crossover'
  | 'rate_shock'
  | 'final';

export interface MilestoneEvent {
  id: string;
  month: number;
  year: number;
  age: number;
  vaultId: 'A' | 'B' | 'BOTH';
  type: MilestoneType;
  label: string;
  shortLabel: string;
  value: number;
  detail: string;
  color: string;
}

export interface SnapshotCard {
  id: string;
  title: string;
  badge: string;
  year: number;
  age: number;
  vaultABalance: number;
  vaultAPrincipal: number;
  vaultAInterest: number;
  vaultBBalance: number;
  vaultBPrincipal: number;
  vaultBInterest: number;
  rule72A: number;
  rule72B: number;
  note: string;
  accent: 'cyan' | 'amber' | 'emerald' | 'rose';
}

export interface RateShockEvent {
  id: string;
  year: number;
  deltaApy: number;
  headline: string;
  description: string;
  triggered: boolean;
  resolved: boolean;
}

export interface PresetScenario {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  vaultA: Partial<VaultConfig>;
  vaultB: Partial<VaultConfig>;
  showSimple: boolean;
  showPrincipal: boolean;
  rateShocksEnabled: boolean;
  targetWealth: number;
}

export interface HoverData {
  month: number;
  canvasX: number;
  canvasY: number;
  clientX: number;
  clientY: number;
}

export interface GameStateSnapshot {
  screen: ScreenState;
  score: number;
  lives: number;
  player: {
    vaultA: VaultConfig;
    vaultB: VaultConfig;
    currentYear: number;
    targetWealth: number;
  };
  playing: boolean;
  speed: number;
  currentMonth: number;
  currentYear: number;
  presetId: string;
  showSimple: boolean;
  showPrincipal: boolean;
  rateShocksEnabled: boolean;
  activeShock: RateShockEvent | null;
  snapshotCount: number;
  vaultABalance: number;
  vaultBBalance: number;
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  start(): void;
  reset(): void;
  selectPreset(id: string): void;
  captureSnapshot(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
