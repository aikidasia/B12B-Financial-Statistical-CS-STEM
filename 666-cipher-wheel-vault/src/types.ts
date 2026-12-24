export type StationMode = 'wheel' | 'frequency' | 'diffie';
export type ScreenState = 'title' | 'playing' | 'gameover';

export interface WheelChallenge {
  id: string;
  cipherType: 'caesar' | 'vigenere';
  plaintext: string;
  ciphertext: string;
  keyShifts: number[]; // length 1 for Caesar, 2-3 for Vigenère
  keyWord: string;
  samplePlainIndex: number; // index of a clear letter to showcase in formula
  tag: string;
}

export interface FrequencyChallenge {
  id: string;
  plaintext: string;
  ciphertext: string;
  shift: number; // encryption shift: C = (P + shift) mod 26
  tag: string;
}

export interface PigmentOption {
  name: string;
  secret: number;
  hex: string;
}

export interface DiffieStepState {
  p: number;
  g: number;
  baseHex: string;
  baseName: string;
  options: PigmentOption[];
  selectedOptionIndex: number | null;
  playerSecretA: number | null;
  partnerSecretB: number;
  partnerHex: string;
  publicA: number | null; // g^a mod p
  publicB: number; // g^b mod p
  publicMixAHex: string | null;
  publicMixBHex: string;
  sharedSecret: number | null; // B^a mod p
  sharedHex: string | null;
  candidateSecrets: number[];
  stage: 'pick_secret' | 'exchange_sent' | 'verify_shared' | 'locked';
  eveAttempts: number;
  flowProgress: number; // 0..1 animation progress for liquid conduits
}

export interface VaultSaveData {
  schemaVersion: number;
  highScore: number;
  bestStreak: number;
  totalCracked: number;
  totalExchanges: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface GameStateSnapshot {
  screen: ScreenState;
  station: StationMode;
  score: number;
  highScore: number;
  streak: number;
  bestStreak: number;
  heat: number; // 0..100
  crackedCount: number;
  exchangesCount: number;
  secureFeedRemaining: number; // >0 grants 2x score bonus
  wheelShifts: number[];
  activeWheelIndex: number;
  freqShift: number;
  diffieStage: DiffieStepState['stage'];
  lives: number;
  player: {
    station: StationMode;
    streak: number;
    heat: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  setStation(station: StationMode): void;
  startGame(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
