import Phaser from 'phaser';
import EventEmitter from 'eventemitter3';
import { loadState, saveState, registerAutoSave } from '@pillowfort/web-kit/platform';
import { MarketScene } from './scenes/MarketScene';
import { HudController } from './ui/HudController';
import { MarketAudio } from './audio';
import {
  AuditRecord,
  CouponChallenge,
  CouponDef,
  GameStateSnapshot,
  ProductOption,
  SaveData,
  SavingsGrade,
  ScreenMode,
  WeekPlan,
} from './types';
import {
  formatMoney,
  getBestOption,
  getUnitPricePer100,
  getWeekPlan,
} from './data/aisles';

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  highScore: 0,
  bestGrade: null,
  weeksCompleted: 0,
};

const TRAP_PENALTY = 2.0;

class AuditGameController {
  private bus = new EventEmitter();
  private audio = new MarketAudio();
  private hud: HudController;
  private phaserGame: Phaser.Game;

  private save: SaveData = { ...DEFAULT_SAVE };
  private weekNumber = 1;
  private plan: WeekPlan = getWeekPlan(1);

  private screen: ScreenMode = 'title';
  private paused = false;
  private aisleIndex = 0;
  private budget = 34.0;
  private spent = 0;
  private basketSubtotal = 0;
  private timeLeft = 120;
  private score = 0;
  private trapsAvoided = 0;
  private trapsHit = 0;
  private couponsOptimal = 0;
  private scannedCount = 0;
  private hintVisible = false;
  private pickLocked = false;

  private records: AuditRecord[] = [];
  private scannedIds = new Set<string>();
  private scaleLeft: ProductOption | null = null;
  private scaleRight: ProductOption | null = null;
  private lastScanned: ProductOption | null = null;

  // Active coupon challenge state
  private activeCouponChallenge: CouponChallenge | null = null;
  private activeCouponOrder: CouponDef[] = [];
  private couponPhase: 'mid' | 'final' | null = null;

  private lastTickMs = performance.now();
  private rafId = 0;
  private endReason: 'completed' | 'timeout' | 'overbudget' = 'completed';

  constructor() {
    this.hud = new HudController({
      onStartAudit: () => this.startAudit(1),
      onScanOption: (id) => this.scanOption(id),
      onPickOption: (id) => this.pickOption(id),
      onToggleHint: () => this.toggleHint(),
      onToggleMute: () => this.toggleMute(),
      onApplyCoupon: (id) => this.applyCoupon(id),
      onCouponContinue: () => this.finishCouponPhase(),
      onNextWeek: () => {
        const nextW = this.endReason === 'completed' ? this.weekNumber + 1 : this.weekNumber;
        this.startAudit(nextW);
      },
    });

    this.phaserGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'phaser-container',
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#e6f4ef',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.NO_CENTER,
      },
      render: {
        antialias: true,
        mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
      },
      scene: [new MarketScene(this.bus)],
    });

    // Handle WebGL context loss gracefully
    this.phaserGame.canvas?.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.hud.setMuted(this.audio.isMuted());
    this.bindKeyboard();
    this.registerWindowHandle();
    void this.hydrateSave();

    this.lastTickMs = performance.now();
    this.rafId = requestAnimationFrame((now) => this.tick(now));
  }

  private async hydrateSave(): Promise<void> {
    try {
      const loaded = await loadState<Partial<SaveData>>('shrinkflation_audit_save', DEFAULT_SAVE);
      if (loaded && typeof loaded === 'object') {
        this.save = {
          ...DEFAULT_SAVE,
          ...loaded,
          highScore: Number.isFinite(loaded.highScore) ? Number(loaded.highScore) : 0,
          weeksCompleted: Number.isFinite(loaded.weeksCompleted) ? Number(loaded.weeksCompleted) : 0,
        };
      }
    } catch {
      this.save = { ...DEFAULT_SAVE };
    }

    if (this.screen === 'title') {
      this.hud.showTitle(this.save);
    }

    registerAutoSave(() => ({ shrinkflation_audit_save: this.save }), { intervalMs: 15000 });
  }

  private persistSave(): void {
    void saveState('shrinkflation_audit_save', this.save);
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'm' || e.key === 'M') {
        this.toggleMute();
        return;
      }
      if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.startAudit(1);
        return;
      }
      if (this.screen === 'playing' && !this.pickLocked) {
        const aisle = this.plan.aisles[this.aisleIndex];
        if (!aisle) return;
        if (e.key === '1' && aisle.options[0]) this.scanOption(aisle.options[0].id);
        if (e.key === '2' && aisle.options[1]) this.scanOption(aisle.options[1].id);
        if (e.key === '3' && aisle.options[2]) this.scanOption(aisle.options[2].id);
        if (e.key === 'h' || e.key === 'H') this.toggleHint();
      }
    });
  }

  private computeGrade(): SavingsGrade {
    const totalChecked = this.trapsAvoided + this.trapsHit;
    if (this.budget < 0) return 'C';
    if (totalChecked === 0) return 'S';
    const acc = this.trapsAvoided / totalChecked;
    if (acc >= 0.99 && this.trapsHit === 0) return 'S';
    if (acc >= 0.78) return 'A';
    if (acc >= 0.5) return 'B';
    return 'C';
  }

  private getSnapshot(): GameStateSnapshot {
    return {
      screen: this.screen,
      week: this.weekNumber,
      aisleIndex: this.aisleIndex,
      totalAisles: this.plan.aisles.length,
      budget: Math.round(this.budget * 100) / 100,
      budgetStart: this.plan.budget,
      spent: Math.round(this.spent * 100) / 100,
      timeLeft: Math.round(this.timeLeft * 10) / 10,
      score: this.score,
      grade: this.computeGrade(),
      trapsAvoided: this.trapsAvoided,
      trapsHit: this.trapsHit,
      lives: Math.max(0, 3 - this.trapsHit),
      player: {
        scannedCount: this.scannedCount,
        couponsOptimal: this.couponsOptimal,
      },
    };
  }

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state() {
        return self.getSnapshot();
      },
      sim(seconds: number) {
        self.stepSimulation(seconds);
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      startAudit() {
        self.startAudit(1);
      },
    };
  }

  public startAudit(weekNum: number): void {
    void this.audio.unlockAndLoad();
    this.audio.play('ui_click');

    this.weekNumber = weekNum;
    this.plan = getWeekPlan(weekNum);
    this.screen = 'playing';
    this.paused = false;
    this.aisleIndex = 0;
    this.budget = this.plan.budget;
    this.spent = 0;
    this.basketSubtotal = 0;
    this.timeLeft = this.plan.timeLimitSeconds;
    this.score = 0;
    this.trapsAvoided = 0;
    this.trapsHit = 0;
    this.couponsOptimal = 0;
    this.scannedCount = 0;
    this.records = [];
    this.pickLocked = false;
    this.hintVisible = false;

    this.bus.emit('game:mode', 'playing');
    this.hud.showPlaying();
    this.loadCurrentAisle();
  }

  private loadCurrentAisle(): void {
    const aisle = this.plan.aisles[this.aisleIndex];
    if (!aisle) return;

    this.scannedIds.clear();
    this.scaleLeft = null;
    this.scaleRight = null;
    this.lastScanned = null;
    this.pickLocked = false;

    this.bus.emit('scale:compare', {
      left: null,
      right: null,
      laserSide: 'none',
    });

    this.hud.updateHud(this.getSnapshot(), aisle.aisleName);
    this.hud.setHint(this.hintVisible, aisle, null);
    this.hud.renderShelf(aisle, this.scannedIds, false);
  }

  private scanOption(optionId: string): void {
    if (this.screen !== 'playing' || this.pickLocked) return;
    const aisle = this.plan.aisles[this.aisleIndex];
    const opt = aisle?.options.find((o) => o.id === optionId);
    if (!opt) return;

    this.audio.play('scanner_beep');
    const isNewScan = !this.scannedIds.has(opt.id);
    if (isNewScan) {
      this.scannedIds.add(opt.id);
      this.scannedCount += 1;
      navigator.vibrate?.(12);
    }
    this.lastScanned = opt;

    // Place onto Balance Scale Fulcrum
    let laserSide: 'left' | 'right' = 'left';
    if (!this.scaleLeft) {
      this.scaleLeft = opt;
      laserSide = 'left';
    } else if (this.scaleLeft.id === opt.id) {
      laserSide = 'left';
    } else if (!this.scaleRight) {
      this.scaleRight = opt;
      laserSide = 'right';
      this.audio.play('scale_tip');
    } else if (this.scaleRight.id === opt.id) {
      laserSide = 'right';
    } else {
      // Keep the better-value item on the left pan and weigh the new item on the right!
      const uL = getUnitPricePer100(this.scaleLeft);
      const uR = getUnitPricePer100(this.scaleRight);
      this.scaleLeft = uL <= uR ? this.scaleLeft : this.scaleRight;
      this.scaleRight = opt;
      laserSide = 'right';
      this.audio.play('scale_tip');
    }

    this.bus.emit('scale:compare', {
      left: this.scaleLeft,
      right: this.scaleRight,
      laserSide,
    });

    if (opt.previousAmount && isNewScan) {
      this.hud.showToast(
        `SHRINKFLATION ALERT! ${opt.label} shrank from ${opt.previousAmount}${opt.unit} → ${opt.amount}${opt.unit}!`,
        'bad',
        2600
      );
    }

    this.hud.setHint(this.hintVisible, aisle, opt);
    this.hud.renderShelf(aisle, this.scannedIds, false);
  }

  private pickOption(optionId: string): void {
    if (this.screen !== 'playing' || this.pickLocked) return;
    const aisle = this.plan.aisles[this.aisleIndex];
    const opt = aisle?.options.find((o) => o.id === optionId);
    if (!opt) return;

    this.pickLocked = true;
    const best = getBestOption(aisle.options);
    const isBest = opt.id === best.id;
    const uPicked = getUnitPricePer100(opt);
    const uBest = getUnitPricePer100(best);

    const penalty = isBest ? 0 : TRAP_PENALTY;
    this.spent += opt.price + penalty;
    this.basketSubtotal += opt.price;
    this.budget -= opt.price + penalty;

    if (isBest) {
      this.trapsAvoided += 1;
      const scanBonus = this.scannedIds.size >= 2 ? 50 : 0;
      this.score += 200 + scanBonus;
      this.audio.play('cha_ching');
      navigator.vibrate?.(18);
      this.hud.showToast(`✓ SMART PICK! ${opt.explanation}`, 'good', 2100);
      this.bus.emit('audit:pick', {
        isBest: true,
        label: 'BEST UNIT VALUE!',
        sublabel: `+${200 + scanBonus} PTS`,
      });
    } else {
      this.trapsHit += 1;
      this.score = Math.max(0, this.score - 50);
      this.audio.play('trap_buzzer');
      navigator.vibrate?.([25, 30, 25]);
      const trapLabel =
        opt.trapType === 'shrinkflation'
          ? 'SHRINKFLATION TRAP!'
          : opt.trapType === 'bulk_trap'
            ? 'BULK TRAP!'
            : 'OVERPRICED PACK!';
      this.hud.showToast(`✗ ${opt.explanation} (-${formatMoney(penalty)} penalty)`, 'bad', 2500);
      this.bus.emit('audit:pick', {
        isBest: false,
        label: trapLabel,
        sublabel: `-${formatMoney(penalty)} PENALTY`,
      });
    }

    this.records.push({
      aisleName: aisle.aisleName,
      pickedLabel: opt.label,
      pickedPrice: opt.price,
      pickedUnitCost: uPicked,
      bestUnitCost: uBest,
      unit: opt.unit,
      wasBest: isBest,
      trapType: opt.trapType,
      penalty,
    });

    // Reveal all unit bars briefly before advancing
    aisle.options.forEach((o) => this.scannedIds.add(o.id));
    this.hud.renderShelf(aisle, this.scannedIds, true);
    this.hud.updateHud(this.getSnapshot(), aisle.aisleName);

    window.setTimeout(() => {
      if (this.screen !== 'playing') return;
      if (this.budget < 0) {
        this.endWeek('overbudget');
        return;
      }

      // Trigger Mid-Cart Coupon after Aisle 3 (index 2)
      if (this.aisleIndex === 2) {
        this.openCouponChallenge(this.plan.midCoupon, 'mid');
        return;
      }

      // Trigger Final Checkout Coupon after last aisle
      if (this.aisleIndex >= this.plan.aisles.length - 1) {
        this.openCouponChallenge(this.plan.finalCoupon, 'final');
        return;
      }

      this.aisleIndex += 1;
      this.loadCurrentAisle();
    }, 1050);
  }

  private openCouponChallenge(challenge: CouponChallenge, phase: 'mid' | 'final'): void {
    this.screen = 'coupon';
    this.couponPhase = phase;
    this.activeCouponChallenge = challenge;
    this.activeCouponOrder = [];
    this.bus.emit('game:mode', 'coupon');
    this.audio.play('ui_click');

    this.hud.showCouponChallenge(challenge, this.basketSubtotal, [], {
      done: false,
      optimal: false,
      finalTotal: this.basketSubtotal,
      savedAmount: 0,
      missedSavings: 0,
      taxAmount: 0,
    });
  }

  private computeCouponOutcome(
    subtotal: number,
    order: CouponDef[],
    taxRate: number
  ): { finalTotal: number; discountTotal: number; taxAmount: number } {
    let running = subtotal;
    for (const c of order) {
      const disc = c.kind === 'percent' ? running * (c.value / 100) : Math.min(running, c.value);
      running = Math.max(0, running - disc);
    }
    const discountTotal = subtotal - running;
    const taxAmount = running * taxRate;
    const finalTotal = running + taxAmount;
    return { finalTotal, discountTotal, taxAmount };
  }

  private applyCoupon(couponId: string): void {
    if (this.screen !== 'coupon' || !this.activeCouponChallenge) return;
    if (this.activeCouponOrder.some((c) => c.id === couponId)) return;

    const c = this.activeCouponChallenge.coupons.find((x) => x.id === couponId);
    if (!c) return;

    this.audio.play('coupon_snip');
    this.activeCouponOrder.push(c);

    const done = this.activeCouponOrder.length === 2;
    const ch = this.activeCouponChallenge;
    const sub = this.basketSubtotal;

    const playerOut = this.computeCouponOutcome(sub, this.activeCouponOrder, ch.taxRate);
    // Compare both orders
    const orderA: CouponDef[] = [ch.coupons[0], ch.coupons[1]];
    const orderB: CouponDef[] = [ch.coupons[1], ch.coupons[0]];
    const outA = this.computeCouponOutcome(sub, orderA, ch.taxRate);
    const outB = this.computeCouponOutcome(sub, orderB, ch.taxRate);
    const bestFinal = Math.min(outA.finalTotal, outB.finalTotal);

    const optimal = done && playerOut.finalTotal <= bestFinal + 0.005;
    const missedSavings = Math.max(0, playerOut.finalTotal - bestFinal);

    if (done) {
      // Credit coupon savings back into the player's weekly budget!
      const netBudgetDelta = playerOut.discountTotal - playerOut.taxAmount;
      this.budget += netBudgetDelta;
      this.basketSubtotal = 0; // Reset running subtotal for next half of aisles

      if (optimal) {
        this.couponsOptimal += 1;
        this.score += 250;
        this.audio.play('cha_ching');
      } else {
        this.audio.play('trap_buzzer');
      }
      const aisle = this.plan.aisles[this.aisleIndex];
      this.hud.updateHud(this.getSnapshot(), aisle?.aisleName ?? 'Checkout');
    }

    this.hud.showCouponChallenge(ch, sub, this.activeCouponOrder, {
      done,
      optimal,
      finalTotal: playerOut.finalTotal,
      savedAmount: playerOut.discountTotal,
      missedSavings,
      taxAmount: playerOut.taxAmount,
    });
  }

  private finishCouponPhase(): void {
    if (this.screen !== 'coupon') return;
    this.audio.play('ui_click');

    if (this.couponPhase === 'final') {
      this.endWeek('completed');
      return;
    }

    this.screen = 'playing';
    this.activeCouponChallenge = null;
    this.couponPhase = null;
    this.bus.emit('game:mode', 'playing');
    this.hud.showPlaying();
    this.aisleIndex += 1;
    this.loadCurrentAisle();
  }

  private endWeek(reason: 'completed' | 'timeout' | 'overbudget'): void {
    this.screen = 'gameover';
    this.endReason = reason;
    this.bus.emit('game:mode', 'gameover');

    if (reason === 'completed') {
      // Bonus points for remaining budget & time
      this.score += Math.round(Math.max(0, this.budget) * 20 + Math.max(0, this.timeLeft) * 2);
      this.audio.play('cha_ching');
      this.bus.emit('audit:pick', {
        isBest: true,
        label: 'WEEK AUDITED!',
        sublabel: `GRADE ${this.computeGrade()}`,
      });
    } else {
      this.audio.play('trap_buzzer');
    }

    const grade = this.computeGrade();
    const gradeRank: Record<SavingsGrade, number> = { S: 4, A: 3, B: 2, C: 1 };
    if (this.score > this.save.highScore) {
      this.save.highScore = this.score;
    }
    if (!this.save.bestGrade || gradeRank[grade] > gradeRank[this.save.bestGrade]) {
      this.save.bestGrade = grade;
    }
    if (reason === 'completed') {
      this.save.weeksCompleted += 1;
    }
    this.persistSave();

    this.hud.showSummary(this.getSnapshot(), this.records, reason);
  }

  private toggleHint(): void {
    this.audio.play('ui_click');
    this.hintVisible = !this.hintVisible;
    const aisle = this.plan.aisles[this.aisleIndex] ?? null;
    this.hud.setHint(this.hintVisible, aisle, this.lastScanned);
  }

  private toggleMute(): void {
    const muted = this.audio.toggleMute();
    this.hud.setMuted(muted);
  }

  private stepSimulation(dtSeconds: number): void {
    if (this.paused || this.screen !== 'playing') return;
    this.timeLeft = Math.max(0, this.timeLeft - dtSeconds);
    const aisle = this.plan.aisles[this.aisleIndex];
    this.hud.updateHud(this.getSnapshot(), aisle?.aisleName ?? 'Market');

    if (this.timeLeft <= 0) {
      this.endWeek('timeout');
    }
  }

  private tick(nowMs: number): void {
    const dt = Math.min((nowMs - this.lastTickMs) / 1000, 0.1);
    this.lastTickMs = nowMs;
    this.stepSimulation(dt);
    this.rafId = requestAnimationFrame((t) => this.tick(t));
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
  }
}

async function boot(): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 1200)),
    ]);
  }
  new AuditGameController();
}

void boot();
