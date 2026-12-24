import {
  AisleRound,
  AuditRecord,
  CouponChallenge,
  CouponDef,
  GameStateSnapshot,
  ProductOption,
  SaveData,
} from '../types';
import {
  formatMoney,
  formatUnitPrice,
  getBestOption,
  getUnitPricePer100,
} from '../data/aisles';

export interface HudCallbacks {
  onStartAudit: () => void;
  onScanOption: (optionId: string) => void;
  onPickOption: (optionId: string) => void;
  onToggleHint: () => void;
  onToggleMute: () => void;
  onApplyCoupon: (couponId: string) => void;
  onCouponContinue: () => void;
  onNextWeek: () => void;
}

export class HudController {
  private topHud: HTMLElement;
  private hudAisle: HTMLElement;
  private hudBudgetVal: HTMLElement;
  private hudBudgetBar: HTMLElement;
  private hudTimer: HTMLElement;
  private hudRating: HTMLElement;
  private btnHint: HTMLButtonElement;
  private btnMute: HTMLButtonElement;

  private hintStrip: HTMLElement;
  private feedbackToast: HTMLElement;
  private shelfDock: HTMLElement;

  private titleModal: HTMLElement;
  private titleHighscore: HTMLElement;
  private btnStart: HTMLButtonElement;

  private couponModal: HTMLElement;
  private couponKicker: HTMLElement;
  private couponTitle: HTMLElement;
  private couponSub: HTMLElement;
  private couponGrid: HTMLElement;
  private couponReceipt: HTMLElement;
  private couponResult: HTMLElement;
  private btnCouponContinue: HTMLButtonElement;

  private summaryModal: HTMLElement;
  private summaryKicker: HTMLElement;
  private summaryHeadline: HTMLElement;
  private summaryGrade: HTMLElement;
  private statSaved: HTMLElement;
  private statTraps: HTMLElement;
  private statScore: HTMLElement;
  private summaryLog: HTMLElement;
  private btnNextWeek: HTMLButtonElement;

  private toastTimer: number | null = null;
  private callbacks: HudCallbacks;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;

    this.topHud = document.getElementById('top-hud')!;
    this.hudAisle = document.getElementById('hud-aisle')!;
    this.hudBudgetVal = document.getElementById('hud-budget-val')!;
    this.hudBudgetBar = document.getElementById('hud-budget-bar')!;
    this.hudTimer = document.getElementById('hud-timer')!;
    this.hudRating = document.getElementById('hud-rating')!;
    this.btnHint = document.getElementById('btn-hint') as HTMLButtonElement;
    this.btnMute = document.getElementById('btn-mute') as HTMLButtonElement;

    this.hintStrip = document.getElementById('hint-strip')!;
    this.feedbackToast = document.getElementById('feedback-toast')!;
    this.shelfDock = document.getElementById('shelf-dock')!;

    this.titleModal = document.getElementById('title-modal')!;
    this.titleHighscore = document.getElementById('title-highscore')!;
    this.btnStart = document.getElementById('btn-start') as HTMLButtonElement;

    this.couponModal = document.getElementById('coupon-modal')!;
    this.couponKicker = document.getElementById('coupon-kicker')!;
    this.couponTitle = document.getElementById('coupon-title')!;
    this.couponSub = document.getElementById('coupon-sub')!;
    this.couponGrid = document.getElementById('coupon-grid')!;
    this.couponReceipt = document.getElementById('coupon-receipt')!;
    this.couponResult = document.getElementById('coupon-result')!;
    this.btnCouponContinue = document.getElementById('btn-coupon-continue') as HTMLButtonElement;

    this.summaryModal = document.getElementById('summary-modal')!;
    this.summaryKicker = document.getElementById('summary-kicker')!;
    this.summaryHeadline = document.getElementById('summary-headline')!;
    this.summaryGrade = document.getElementById('summary-grade')!;
    this.statSaved = document.getElementById('stat-saved')!;
    this.statTraps = document.getElementById('stat-traps')!;
    this.statScore = document.getElementById('stat-score')!;
    this.summaryLog = document.getElementById('summary-log')!;
    this.btnNextWeek = document.getElementById('btn-next-week') as HTMLButtonElement;

    this.btnStart.addEventListener('click', () => this.callbacks.onStartAudit());
    this.btnHint.addEventListener('click', () => this.callbacks.onToggleHint());
    this.btnMute.addEventListener('click', () => this.callbacks.onToggleMute());
    this.btnCouponContinue.addEventListener('click', () => this.callbacks.onCouponContinue());
    this.btnNextWeek.addEventListener('click', () => this.callbacks.onNextWeek());
  }

  public setMuted(muted: boolean): void {
    this.btnMute.textContent = muted ? 'MUTED' : 'SFX ON';
  }

  public showTitle(save: SaveData): void {
    this.topHud.classList.add('hidden');
    this.shelfDock.classList.add('hidden');
    this.hintStrip.classList.add('hidden');
    this.feedbackToast.classList.add('hidden');
    this.couponModal.classList.add('hidden');
    this.summaryModal.classList.add('hidden');
    this.titleModal.classList.remove('hidden');

    if (save.highScore > 0) {
      this.titleHighscore.classList.remove('hidden');
      this.titleHighscore.innerHTML = `<span>Best Audit: <strong class="mono">${save.highScore}</strong></span> · <span>Grade <strong>${save.bestGrade ?? 'A'}</strong></span> · <span>Weeks: <strong>${save.weeksCompleted}</strong></span>`;
    } else {
      this.titleHighscore.classList.add('hidden');
    }
  }

  public showPlaying(): void {
    this.titleModal.classList.add('hidden');
    this.couponModal.classList.add('hidden');
    this.summaryModal.classList.add('hidden');
    this.topHud.classList.remove('hidden');
    this.shelfDock.classList.remove('hidden');
  }

  public updateHud(state: GameStateSnapshot, aisleName: string): void {
    this.hudAisle.textContent = `AISLE ${state.aisleIndex + 1}/${state.totalAisles} · ${aisleName.toUpperCase()}`;

    const pct = Math.max(0, Math.min(100, (state.budget / state.budgetStart) * 100));
    this.hudBudgetVal.textContent = formatMoney(Math.max(0, state.budget));
    this.hudBudgetVal.classList.toggle('low', pct < 25);

    this.hudBudgetBar.style.width = `${pct}%`;
    this.hudBudgetBar.classList.remove('warn', 'danger');
    if (pct < 25) this.hudBudgetBar.classList.add('danger');
    else if (pct < 50) this.hudBudgetBar.classList.add('warn');

    const secs = Math.max(0, Math.ceil(state.timeLeft));
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    this.hudTimer.textContent = `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    this.hudTimer.classList.toggle('urgent', secs <= 20);

    this.hudRating.textContent = state.grade;
    this.hudRating.className = `rating-badge grade-${state.grade}`;
  }

  public setHint(visible: boolean, aisle: AisleRound | null, scannedOpt: ProductOption | null): void {
    this.btnHint.classList.toggle('active', visible);
    if (!visible || !aisle) {
      this.hintStrip.classList.add('hidden');
      return;
    }
    this.hintStrip.classList.remove('hidden');
    const unit = aisle.unit;
    if (scannedOpt) {
      const unitsOf100 = scannedOpt.amount / 100;
      const uCost = getUnitPricePer100(scannedOpt);
      this.hintStrip.innerHTML = `<strong>Math Tip:</strong> ${scannedOpt.label}: <span class="mono">${formatMoney(scannedOpt.price)} ÷ ${unitsOf100} = $${uCost.toFixed(2)}/100${unit}</span>. Lower cost per 100${unit} wins!`;
    } else {
      this.hintStrip.innerHTML = `<strong>Math Tip:</strong> Divide price by (weight ÷ 100) to find cost per 100${unit} — or tap <strong>SCAN</strong> to weigh packs on the fulcrum!`;
    }
  }

  public showToast(message: string, kind: 'good' | 'bad' | 'info', durationMs = 2300): void {
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.feedbackToast.textContent = message;
    this.feedbackToast.className = kind === 'info' ? '' : kind;
    this.feedbackToast.classList.remove('hidden');
    this.toastTimer = window.setTimeout(() => {
      this.feedbackToast.classList.add('hidden');
      this.toastTimer = null;
    }, durationMs);
  }

  public renderShelf(
    aisle: AisleRound,
    scannedIds: Set<string>,
    locked: boolean
  ): void {
    this.shelfDock.innerHTML = '';
    const best = getBestOption(aisle.options);
    const maxUnit = Math.max(...aisle.options.map(getUnitPricePer100), 0.01);
    const minUnit = Math.min(...aisle.options.map(getUnitPricePer100));

    aisle.options.forEach((opt, idx) => {
      const isScanned = scannedIds.has(opt.id);
      const uPrice = getUnitPricePer100(opt);
      const barPct = Math.round((uPrice / maxUnit) * 100);

      let cardClass = 'product-card';
      if (isScanned) {
        cardClass += ' scanned';
        if (scannedIds.size >= 2) {
          if (opt.id === best.id) cardClass += ' best-scanned';
          else if (opt.trapType === 'shrinkflation' || opt.trapType === 'bulk_trap') {
            cardClass += ' trap-scanned';
          }
        }
      }

      const card = document.createElement('div');
      card.className = cardClass;
      card.dataset.optionId = opt.id;

      // Badge HTML: reveal shrinkflation drop when scanned!
      let badgeHtml = '';
      if (isScanned && opt.previousAmount) {
        badgeHtml = `<span class="promo-tag shrink-revealed">SHRUNK: ${opt.previousAmount}${opt.unit} → ${opt.amount}${opt.unit}</span>`;
      } else if (opt.shelfBadge) {
        badgeHtml = `<span class="promo-tag">${opt.shelfBadge}</span>`;
      }

      // Unit bar fill class
      let fillClass = 'unit-bar-fill';
      if (isScanned) {
        if (Math.abs(uPrice - minUnit) < 0.001) fillClass += ' best';
        else if (uPrice >= maxUnit - 0.001) fillClass += ' worst';
        else fillClass += ' mid';
      }

      card.innerHTML = `
        <div class="card-top">
          <div class="card-thumb-wrap">
            <img src="assets/sprites/${opt.spriteKey}.png" alt="${opt.label}" style="transform: scale(${0.86 + (opt.visualScale - 0.9) * 0.65}); transform-origin: bottom center;" />
          </div>
          <div class="card-meta">
            <div class="card-badge-row">${badgeHtml}</div>
            <div class="card-name">${idx + 1}. ${opt.label}</div>
          </div>
        </div>
        <div class="price-weight-row">
          <span class="card-price">${formatMoney(opt.price)}</span>
          <span class="card-weight">${opt.amount}${opt.unit}</span>
        </div>
        <div class="unit-bar-box">
          <div class="unit-bar-label">
            <span>Unit Cost</span>
            <span class="unit-val">${isScanned ? formatUnitPrice(opt) : 'Tap Scan'}</span>
          </div>
          <div class="unit-bar-track">
            <div class="${fillClass}" style="width: ${isScanned ? barPct : 0}%"></div>
          </div>
        </div>
        <div class="card-actions">
          <button class="btn-scan" type="button" ${locked ? 'disabled' : ''}>${isScanned ? 'WEIGH' : 'SCAN'}</button>
          <button class="btn-pick" type="button" ${locked ? 'disabled' : ''}>PICK</button>
        </div>
      `;

      const btnScan = card.querySelector('.btn-scan') as HTMLButtonElement;
      const btnPick = card.querySelector('.btn-pick') as HTMLButtonElement;

      btnScan.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onScanOption(opt.id);
      });
      btnPick.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onPickOption(opt.id);
      });
      card.addEventListener('click', () => {
        if (!locked) this.callbacks.onScanOption(opt.id);
      });

      this.shelfDock.appendChild(card);
    });
  }

  public showCouponChallenge(
    challenge: CouponChallenge,
    subtotal: number,
    appliedOrder: CouponDef[],
    resultInfo: {
      done: boolean;
      optimal: boolean;
      finalTotal: number;
      savedAmount: number;
      missedSavings: number;
      taxAmount: number;
    }
  ): void {
    this.couponModal.classList.remove('hidden');
    this.couponKicker.textContent = challenge.kicker;
    this.couponTitle.textContent = challenge.title;
    this.couponSub.textContent =
      appliedOrder.length === 0
        ? 'Choose which coupon to scan FIRST to maximize your savings!'
        : appliedOrder.length === 1
          ? 'Now tap your 2nd coupon to finish stacking!'
          : 'Receipt calculated!';

    // Render 2 coupon buttons
    this.couponGrid.innerHTML = '';
    challenge.coupons.forEach((c) => {
      const usedIdx = appliedOrder.findIndex((a) => a.id === c.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `coupon-ticket${usedIdx >= 0 ? ' used' : ''}`;
      btn.disabled = usedIdx >= 0;
      btn.innerHTML = `
        <div class="coupon-big">${c.label}</div>
        <div class="coupon-desc">${usedIdx >= 0 ? `Applied #${usedIdx + 1}` : c.sublabel}</div>
      `;
      btn.addEventListener('click', () => this.callbacks.onApplyCoupon(c.id));
      this.couponGrid.appendChild(btn);
    });

    // Live receipt breakdown
    let running = subtotal;
    const lines: string[] = [
      `<div class="receipt-line"><span>Basket Subtotal</span><span>${formatMoney(subtotal)}</span></div>`,
    ];

    appliedOrder.forEach((c, i) => {
      let disc = 0;
      if (c.kind === 'percent') {
        disc = running * (c.value / 100);
      } else {
        disc = Math.min(running, c.value);
      }
      running = Math.max(0, running - disc);
      lines.push(
        `<div class="receipt-line discount"><span>#${i + 1} ${c.label}</span><span>-${formatMoney(disc)}</span></div>`
      );
    });

    if (challenge.taxRate > 0 && appliedOrder.length === 2) {
      lines.push(
        `<div class="receipt-line"><span>Sales Tax (${Math.round(challenge.taxRate * 100)}%)</span><span>+${formatMoney(resultInfo.taxAmount)}</span></div>`
      );
    }

    const displayTotal = appliedOrder.length === 2 ? resultInfo.finalTotal : running;
    lines.push(
      `<div class="receipt-line total"><span>${appliedOrder.length === 2 ? 'FINAL TOTAL' : 'CURRENT TOTAL'}</span><span>${formatMoney(displayTotal)}</span></div>`
    );
    this.couponReceipt.innerHTML = lines.join('');

    if (resultInfo.done) {
      this.couponResult.classList.remove('hidden', 'good', 'suboptimal');
      if (resultInfo.optimal) {
        this.couponResult.classList.add('good');
        this.couponResult.textContent = `SMART STACK! Applying % OFF before $ OFF saved you ${formatMoney(resultInfo.savedAmount)} (+250 bonus pts)!`;
      } else {
        this.couponResult.classList.add('suboptimal');
        this.couponResult.textContent = `SUBOPTIMAL ORDER! Applying % OFF first would have saved ${formatMoney(resultInfo.missedSavings)} more!`;
      }
      this.btnCouponContinue.classList.remove('hidden');
    } else {
      this.couponResult.classList.add('hidden');
      this.btnCouponContinue.classList.add('hidden');
    }
  }

  public showSummary(
    state: GameStateSnapshot,
    records: AuditRecord[],
    reason: 'completed' | 'timeout' | 'overbudget'
  ): void {
    this.couponModal.classList.add('hidden');
    this.shelfDock.classList.add('hidden');
    this.hintStrip.classList.add('hidden');
    this.summaryModal.classList.remove('hidden');

    this.summaryKicker.textContent = `WEEK ${state.week} AUDIT RECEIPT`;
    if (reason === 'timeout') {
      this.summaryHeadline.textContent = 'Checkout Closed!';
    } else if (reason === 'overbudget') {
      this.summaryHeadline.textContent = 'Budget Blown!';
    } else if (state.grade === 'S') {
      this.summaryHeadline.textContent = 'Master Auditor!';
    } else if (state.grade === 'A') {
      this.summaryHeadline.textContent = 'Savvy Shopper!';
    } else {
      this.summaryHeadline.textContent = 'Audit Complete!';
    }

    this.summaryGrade.textContent = state.grade;
    this.summaryGrade.className = `summary-grade-big grade-${state.grade}`;

    this.statSaved.textContent = formatMoney(Math.max(0, state.budget));
    this.statTraps.textContent = `${state.trapsAvoided}/${state.totalAisles}`;
    this.statScore.textContent = String(state.score);

    this.summaryLog.innerHTML = records
      .map(
        (r) => `
      <div class="audit-log-row">
        <span><strong>${r.aisleName}:</strong> ${r.pickedLabel} (${formatMoney(r.pickedPrice)})</span>
        <span class="${r.wasBest ? 'log-ok' : 'log-trap'}">
          ${r.wasBest ? `✓ $${r.pickedUnitCost.toFixed(2)}/100${r.unit}` : `✗ Trap (-$${r.penalty.toFixed(2)})`}
        </span>
      </div>`
      )
      .join('');

    this.btnNextWeek.textContent = reason === 'completed' ? `START WEEK ${state.week + 1}` : 'TRY AGAIN';
  }
}
