export type MessageCategory = 'bank' | 'sms' | 'crypto' | 'bnpl' | 'billing';

export type HotspotId = 'sender' | 'link' | 'fineprint';

export type ForensicVerdict = 'danger' | 'warning' | 'safe';

export type GameScreen = 'title' | 'playing' | 'gameover' | 'complete';

export interface UrlSegment {
  text: string;
  spoof?: boolean;
}

export interface HotspotInfo {
  id: HotspotId;
  label: string;
  verdict: ForensicVerdict;
  badge: string;
  headline: string;
  detail: string;
  urlSegments?: UrlSegment[];
  domainMeta?: string;
}

export interface MessageTemplate {
  id: string;
  tier: 1 | 2 | 3;
  category: MessageCategory;
  channelLabel: string;
  isScam: boolean;
  senderName: string;
  senderDisplay: string;
  subject: string;
  timestamp: string;
  body: string;
  actionLabel: string;
  actionUrlDisplay: string;
  finePrint: string;
  explanation: string;
  hotspots: Record<HotspotId, HotspotInfo>;
}

export interface ActiveMessage {
  uid: number;
  template: MessageTemplate;
  timeRemaining: number;
  maxTime: number;
  scanned: Record<HotspotId, boolean>;
  urgentAlerted: boolean;
}

export interface GameStats {
  score: number;
  highScore: number;
  trust: number;
  maxTrust: number;
  streak: number;
  bestStreak: number;
  scamsCaught: number;
  legitApproved: number;
  falsePositives: number;
  scamsMissed: number;
  expiredCount: number;
  hotspotsScanned: number;
  totalResolved: number;
}

export interface PersistedProgress {
  highScore: number;
  bestAccuracy: number;
  shiftsCompleted: number;
}

export interface GameStateSnapshot {
  screen: GameScreen;
  score: number;
  lives: number;
  trust: number;
  streak: number;
  workdayRemaining: number;
  phase: 1 | 2 | 3;
  queueCount: number;
  activeMessageId: string | null;
  magnifierEnabled: boolean;
  paused: boolean;
  player: {
    x: number;
    y: number;
    activeHotspot: HotspotId | null;
  };
  stats: GameStats;
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  selectMessage(uid: number): void;
  decide(action: 'quarantine' | 'approve'): void;
  scanHotspot(hotspotId: HotspotId): void;
  setWorkdayDuration(seconds: number): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
