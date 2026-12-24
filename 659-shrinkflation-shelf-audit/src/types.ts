export type ProductSpriteKey =
  | 'cereal'
  | 'pasta'
  | 'juice'
  | 'snacks'
  | 'detergent'
  | 'coffee';

export type UnitType = 'g' | 'ml';

export type TrapType = 'none' | 'bulk_trap' | 'shrinkflation' | 'small_markup';

export interface ProductOption {
  id: string;
  label: string;
  price: number;
  amount: number; // grams or ml
  unit: UnitType;
  spriteKey: ProductSpriteKey;
  /** Visual scale multiplier to create realistic / sneaky box size illusions */
  visualScale: number;
  /** Optional shelf sticker shown before scanning */
  shelfBadge?: string;
  /** Optional shrinkflation previous weight revealed on scan */
  previousAmount?: number;
  trapType: TrapType;
  explanation: string;
}

export interface AisleRound {
  id: string;
  aisleName: string;
  categoryLabel: string;
  unit: UnitType;
  options: ProductOption[];
}

export interface CouponDef {
  id: string;
  kind: 'percent' | 'dollar';
  value: number; // e.g., 20 for 20%, or 2.00 for $2.00
  label: string;
  sublabel: string;
}

export interface CouponChallenge {
  id: string;
  title: string;
  kicker: string;
  coupons: [CouponDef, CouponDef];
  taxRate: number; // 0 for mid-cart, e.g. 0.08 for checkout
}

export interface WeekPlan {
  weekNumber: number;
  budget: number;
  timeLimitSeconds: number;
  aisles: AisleRound[];
  midCoupon: CouponChallenge;
  finalCoupon: CouponChallenge;
}

export interface AuditRecord {
  aisleName: string;
  pickedLabel: string;
  pickedPrice: number;
  pickedUnitCost: number;
  bestUnitCost: number;
  unit: UnitType;
  wasBest: boolean;
  trapType: TrapType;
  penalty: number;
}

export type ScreenMode = 'title' | 'playing' | 'coupon' | 'gameover';
export type SavingsGrade = 'S' | 'A' | 'B' | 'C';

export interface SaveData {
  schemaVersion: number;
  highScore: number;
  bestGrade: SavingsGrade | null;
  weeksCompleted: number;
}

export interface GameStateSnapshot {
  screen: ScreenMode;
  week: number;
  aisleIndex: number;
  totalAisles: number;
  budget: number;
  budgetStart: number;
  spent: number;
  timeLeft: number;
  score: number;
  grade: SavingsGrade;
  trapsAvoided: number;
  trapsHit: number;
  lives: number;
  player: {
    scannedCount: number;
    couponsOptimal: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startAudit(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
