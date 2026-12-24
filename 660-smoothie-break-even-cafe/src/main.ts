import { cafeAudio } from './audio';
import {
  BULK_TIER_ORDER,
  MAX_DAYS,
  MAX_PRICE,
  MIN_PRICE,
  PRICE_STEP,
  STARTING_RAINY_DAY_FUND,
  computeEconomics,
  formatMoney,
  formatMoneyExact,
  getMarketEventForDay,
  getStarRating,
  roundCents,
  simulateDayOutcome,
} from './econ';
import { BreakEvenGraphRenderer } from './graphRenderer';
import { KioskSceneRenderer } from './kioskScene';
import type {
  BulkTierId,
  DayRecord,
  GameHandle,
  GameStateSnapshot,
  LocationId,
  ScreenState,
} from './types';

class SmoothieBreakEvenGame {
  private screen: ScreenState = 'title';
  private day = 1;
  private price = 5.0;
  private bulkTier: BulkTierId = 'standard';
  private locationId: LocationId = 'sidewalk';
  private rainyDayFund = STARTING_RAINY_DAY_FUND;
  private cumulativeProfit = 0;
  private history: DayRecord[] = [];
  private shownEvents = new Set<string>();
  private won = false;
  private bankrupt = false;
  private paused = false;

  private elapsedTime = 0;
  private lastRafMs = 0;
  private hoverCups: number | null = null;
  private simSweepTimer = 0;
  private simSweepTargetCups = 0;
  private multiSimRemaining = 0;
  private multiSimDelay = 0;

  // Gamepad polling state
  private gpCooldown = 0;

  private graphRenderer: BreakEvenGraphRenderer;
  private kioskRenderer: KioskSceneRenderer;

  // DOM references
  private elDay = document.getElementById('hud-day') as HTMLElement;
  private elEvent = document.getElementById('hud-event') as HTMLElement;
  private elFund = document.getElementById('hud-fund') as HTMLElement;
  private elProfit = document.getElementById('hud-profit') as HTMLElement;
  private elMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private elFormula = document.getElementById('formula-chip') as HTMLElement;

  private elGaugeNet = document.getElementById('gauge-net') as HTMLElement;
  private elGaugeMargin = document.getElementById('gauge-margin') as HTMLElement;
  private elGaugeNeedle = document.getElementById('gauge-needle') as HTMLElement;
  private elStatRev = document.getElementById('stat-rev') as HTMLElement;
  private elStatCost = document.getElementById('stat-cost') as HTMLElement;
  private elStatCm = document.getElementById('stat-cm') as HTMLElement;

  private elPriceDisplay = document.getElementById('price-display') as HTMLElement;
  private elPriceSlider = document.getElementById('price-slider') as HTMLInputElement;
  private elBtnPriceDown = document.getElementById('btn-price-down') as HTMLButtonElement;
  private elBtnPriceUp = document.getElementById('btn-price-up') as HTMLButtonElement;
  private elDemandReadout = document.getElementById('demand-readout') as HTMLElement;
  private elMoodChip = document.getElementById('mood-chip') as HTMLElement;
  private elVarCostReadout = document.getElementById('var-cost-readout') as HTMLElement;
  private elFixedCostReadout = document.getElementById('fixed-cost-readout') as HTMLElement;

  private elLedger = document.getElementById('ledger-ticker') as HTMLElement;
  private elBtnRunDay = document.getElementById('btn-run-day') as HTMLButtonElement;
  private elBtnSimMulti = document.getElementById('btn-sim-multi') as HTMLButtonElement;

  private elTitleOverlay = document.getElementById('title-overlay') as HTMLElement;
  private elBtnStart = document.getElementById('btn-start') as HTMLButtonElement;

  private elEventOverlay = document.getElementById('event-overlay') as HTMLElement;
  private elEventTitle = document.getElementById('event-modal-title') as HTMLElement;
  private elEventBody = document.getElementById('event-modal-body') as HTMLElement;
  private elEventIcon = document.getElementById('event-modal-icon') as HTMLImageElement;
  private elBtnEventOk = document.getElementById('btn-event-ok') as HTMLButtonElement;

  private elEndOverlay = document.getElementById('end-overlay') as HTMLElement;
  private elEndTitle = document.getElementById('end-modal-title') as HTMLElement;
  private elEndStars = document.getElementById('end-stars') as HTMLElement;
  private elEndBody = document.getElementById('end-modal-body') as HTMLElement;
  private elEndProfit = document.getElementById('end-profit') as HTMLElement;
  private elEndFund = document.getElementById('end-fund') as HTMLElement;
  private elEndCups = document.getElementById('end-cups') as HTMLElement;
  private elEndBest = document.getElementById('end-best') as HTMLElement;
  private elBtnRestart = document.getElementById('btn-restart') as HTMLButtonElement;

  private tierButtons: HTMLButtonElement[] = [];
  private locButtons: HTMLButtonElement[] = [];

  constructor() {
    const graphCanvas = document.getElementById('graph-canvas') as HTMLCanvasElement;
    const kioskCanvas = document.getElementById('kiosk-canvas') as HTMLCanvasElement;

    this.graphRenderer = new BreakEvenGraphRenderer(graphCanvas);
    this.kioskRenderer = new KioskSceneRenderer(kioskCanvas);

    this.tierButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#tier-grid .tier-btn'));
    this.locButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#loc-grid .loc-btn'));

    this.bindEvents(graphCanvas);
    this.registerWindowHandle();
    this.resizeAll();
    this.syncUI();

    void cafeAudio.init();
    this.updateMuteIcon();

    this.lastRafMs = performance.now();
    requestAnimationFrame((now) => this.loop(now));
  }

  private bindEvents(graphCanvas: HTMLCanvasElement): void {
    window.addEventListener('resize', () => this.resizeAll());

    // WebGL/canvas resilience & first-gesture audio unlock
    const unlockOnce = () => {
      cafeAudio.unlockAndStartBgm();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });

    this.elBtnStart.addEventListener('click', () => {
      cafeAudio.unlockAndStartBgm();
      cafeAudio.play('click');
      this.startGame();
    });

    this.elBtnEventOk.addEventListener('click', () => {
      cafeAudio.play('click');
      this.elEventOverlay.classList.add('hidden');
    });

    this.elBtnRestart.addEventListener('click', () => {
      cafeAudio.play('click');
      this.restart();
    });

    this.elMute.addEventListener('click', () => {
      cafeAudio.toggleMute();
      this.updateMuteIcon();
    });

    // Cup price slider & steppers
    this.elPriceSlider.addEventListener('input', () => {
      const val = parseFloat(this.elPriceSlider.value);
      this.setPrice(val, true);
    });

    this.elBtnPriceDown.addEventListener('click', () => {
      this.setPrice(this.price - PRICE_STEP, true);
    });

    this.elBtnPriceUp.addEventListener('click', () => {
      this.setPrice(this.price + PRICE_STEP, true);
    });

    // Bulk tier cards
    for (const btn of this.tierButtons) {
      btn.addEventListener('click', () => {
        const tier = btn.dataset.tier as BulkTierId;
        if (tier && tier !== this.bulkTier) {
          this.setBulkTier(tier, true);
        }
      });
    }

    // Location / rent cards
    for (const btn of this.locButtons) {
      btn.addEventListener('click', () => {
        const loc = btn.dataset.loc as LocationId;
        if (loc && loc !== this.locationId) {
          this.setLocation(loc, true);
        }
      });
    }

    // Run Day / Sim 3 Days
    this.elBtnRunDay.addEventListener('click', () => {
      this.multiSimRemaining = 0;
      this.runDay();
    });

    this.elBtnSimMulti.addEventListener('click', () => {
      if (this.screen !== 'playing' || !this.elEventOverlay.classList.contains('hidden')) return;
      cafeAudio.play('click');
      this.multiSimRemaining = 3;
      this.multiSimDelay = 0;
    });

    // Graph hover / touch inspection
    const updateHover = (e: PointerEvent) => {
      this.hoverCups = this.graphRenderer.clientToCups(e.clientX, e.clientY);
    };
    graphCanvas.addEventListener('pointermove', updateHover);
    graphCanvas.addEventListener('pointerdown', updateHover);
    graphCanvas.addEventListener('pointerleave', () => {
      this.hoverCups = null;
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (this.screen === 'title') {
          e.preventDefault();
          cafeAudio.unlockAndStartBgm();
          cafeAudio.play('click');
          this.startGame();
          return;
        }
        if (!this.elEventOverlay.classList.contains('hidden')) {
          e.preventDefault();
          cafeAudio.play('click');
          this.elEventOverlay.classList.add('hidden');
          return;
        }
        if (this.screen === 'gameover') {
          e.preventDefault();
          cafeAudio.play('click');
          this.restart();
          return;
        }
        if (this.screen === 'playing' && document.activeElement?.tagName !== 'BUTTON') {
          e.preventDefault();
          this.runDay();
          return;
        }
      }
      if (this.screen === 'playing' && this.elEventOverlay.classList.contains('hidden')) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          this.setPrice(this.price - PRICE_STEP, true);
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          this.setPrice(this.price + PRICE_STEP, true);
        } else if (e.key === '1') {
          this.setBulkTier('standard', true);
        } else if (e.key === '2') {
          this.setBulkTier('crate', true);
        } else if (e.key === '3') {
          this.setBulkTier('coop', true);
        }
      }
    });
  }

  private resizeAll(): void {
    this.graphRenderer.resize();
    this.kioskRenderer.resize();
  }

  private updateMuteIcon(): void {
    const muted = cafeAudio.isMuted();
    this.elMute.textContent = muted ? '🔇' : '🔊';
    this.elMute.setAttribute('aria-pressed', String(muted));
  }

  startGame(): void {
    this.screen = 'playing';
    document.body.classList.remove('is-title');
    this.elTitleOverlay.classList.add('hidden');
    this.elEndOverlay.classList.add('hidden');
    this.elEventOverlay.classList.add('hidden');
    this.resizeAll();
    this.syncUI();
  }

  restart(): void {
    this.day = 1;
    this.price = 5.0;
    this.bulkTier = 'standard';
    this.locationId = 'sidewalk';
    this.rainyDayFund = STARTING_RAINY_DAY_FUND;
    this.cumulativeProfit = 0;
    this.history = [];
    this.shownEvents.clear();
    this.won = false;
    this.bankrupt = false;
    this.multiSimRemaining = 0;
    this.simSweepTimer = 0;
    this.screen = 'playing';

    document.body.classList.remove('is-title');
    this.elTitleOverlay.classList.add('hidden');
    this.elEndOverlay.classList.add('hidden');
    this.elEventOverlay.classList.add('hidden');
    this.elLedger.textContent = 'Fresh 14-day run! Find the sweet spot & build your fund.';
    this.elLedger.className = 'ledger-ticker';
    this.resizeAll();
    this.syncUI();
  }

  setPrice(nextPrice: number, withSfx = false): void {
    const clamped = Math.max(MIN_PRICE, Math.min(MAX_PRICE, Math.round(nextPrice * 4) / 4));
    if (clamped === this.price) return;
    this.price = clamped;
    if (withSfx) {
      cafeAudio.play('tick', { volume: 0.45, jitter: 0.08 });
    }
    this.syncUI();
  }

  setBulkTier(tier: BulkTierId, withSfx = false): void {
    this.bulkTier = tier;
    if (withSfx) {
      cafeAudio.play('deal', { volume: 0.55 });
    }
    this.syncUI();
  }

  setLocation(loc: LocationId, withSfx = false): void {
    this.locationId = loc;
    if (withSfx) {
      cafeAudio.play('click', { volume: 0.6 });
    }
    this.syncUI();
  }

  runDay(): DayRecord | null {
    if (this.screen !== 'playing') return null;
    if (!this.elEventOverlay.classList.contains('hidden')) return null;

    const record = simulateDayOutcome(
      this.day,
      this.price,
      this.bulkTier,
      this.locationId,
      this.rainyDayFund
    );

    this.history.push(record);
    this.rainyDayFund = record.rainyDayAfter;
    this.cumulativeProfit = roundCents(this.cumulativeProfit + record.netProfit);

    // Visual & audio feedback
    this.simSweepTimer = 0.6;
    this.simSweepTargetCups = record.cupsSold;
    this.kioskRenderer.triggerDayBurst(record.netProfit, record.cupsSold);

    if (record.netProfit >= 0) {
      cafeAudio.play('cash', { volume: 0.65 });
      this.elLedger.textContent = `Day ${record.day}: Sold ${record.cupsSold} cups · Rev ${formatMoney(record.revenue)} · Profit ${formatMoneyExact(record.netProfit, true)}`;
      this.elLedger.className = 'ledger-ticker pos';
    } else {
      cafeAudio.play('loss', { volume: 0.65 });
      this.elLedger.textContent = `Day ${record.day}: Sold ${record.cupsSold} cups · Loss ${formatMoneyExact(record.netProfit, true)} (Rainy-Day cushioned!)`;
      this.elLedger.className = 'ledger-ticker neg';
    }

    // Check bankruptcy
    if (this.rainyDayFund < 0) {
      this.bankrupt = true;
      this.won = false;
      this.multiSimRemaining = 0;
      this.finishRun();
      return record;
    }

    // Advance day or complete 14-day run
    if (this.day >= MAX_DAYS) {
      this.won = true;
      this.bankrupt = false;
      this.multiSimRemaining = 0;
      this.finishRun();
      return record;
    }

    this.day += 1;

    // Check if entering a mid-run market event (Day 6 Supply Chain Hike, Day 11 Festival)
    const nextEvent = getMarketEventForDay(this.day);
    if (nextEvent.id !== 'normal' && !this.shownEvents.has(nextEvent.id)) {
      this.shownEvents.add(nextEvent.id);
      this.multiSimRemaining = 0; // Pause multi-day sim so player can adapt!
      this.showEventModal(nextEvent.title, nextEvent.description, nextEvent.severity);
    }

    this.syncUI();
    return record;
  }

  private showEventModal(title: string, body: string, severity: 'info' | 'warning' | 'bonus'): void {
    this.elEventTitle.textContent = title;
    this.elEventTitle.className = `modal-title ${severity === 'warning' ? 'warn' : 'win'}`;
    this.elEventBody.textContent = body;
    this.elEventIcon.src =
      severity === 'warning'
        ? 'assets/sprites/fruit_crate.png'
        : 'assets/sprites/smoothie_cup.png';
    this.elEventOverlay.classList.remove('hidden');
    cafeAudio.play(severity === 'warning' ? 'alert' : 'deal', { volume: 0.72 });
  }

  private finishRun(): void {
    this.screen = 'gameover';
    const stars = getStarRating(this.cumulativeProfit, this.bankrupt);
    const totalCups = this.history.reduce((sum, r) => sum + r.cupsSold, 0);
    const bestDay = this.history.reduce((best, r) => Math.max(best, r.netProfit), -Infinity);

    if (this.bankrupt) {
      this.elEndTitle.textContent = 'Rainy-Day Fund Empty!';
      this.elEndTitle.className = 'modal-title warn';
      this.elEndStars.textContent = '☆☆☆';
      this.elEndBody.textContent =
        `Your kiosk closed on Day ${this.day} after negative margins drained your cushion. Try keeping daily demand to the right of the Break-Even intersection and using Bulk Deals during supply hikes!`;
      cafeAudio.play('loss', { volume: 0.75 });
    } else {
      this.elEndTitle.textContent = '14-Day Cafe Complete!';
      this.elEndTitle.className = 'modal-title win';
      this.elEndStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      this.elEndBody.textContent =
        stars === 3
          ? 'Master Unit-Economics Entrepreneur! You weathered the supply chain hike and maximized profit margins!'
          : stars >= 1
            ? 'Great job steering the kiosk through the supply hike! Can you tune your pricing & bulk deals to reach $950+ profit for 3 stars?'
            : 'You survived all 14 days! Next run, raise your contribution margin and switch to Bulk Deals when demand is high.';
      cafeAudio.play('win', { volume: 0.72 });
    }

    this.elEndProfit.textContent = formatMoneyExact(this.cumulativeProfit, true);
    this.elEndFund.textContent = formatMoneyExact(Math.max(0, this.rainyDayFund));
    this.elEndCups.textContent = `${totalCups}`;
    this.elEndBest.textContent = bestDay > -Infinity ? formatMoneyExact(bestDay, true) : '$0.00';

    this.elEndOverlay.classList.remove('hidden');
    this.syncUI();
  }

  private syncUI(): void {
    const econ = computeEconomics(this.price, this.bulkTier, this.locationId, this.day);
    const event = getMarketEventForDay(this.day);
    const week = this.day <= 7 ? 1 : 2;

    // Topbar
    this.elDay.textContent = `Day ${this.day} / ${MAX_DAYS} · Wk ${week}`;
    this.elEvent.textContent = event.badge;
    this.elEvent.className = `event-pill${event.severity === 'warning' ? ' warning' : event.severity === 'bonus' ? ' bonus' : ''}`;

    this.elFund.textContent = formatMoney(this.rainyDayFund);
    this.elFund.className = `hud-metric-val ${this.rainyDayFund < 60 ? 'neg' : this.rainyDayFund < 110 ? 'warn' : 'pos'}`;

    this.elProfit.textContent = formatMoney(this.cumulativeProfit, true);
    this.elProfit.className = `hud-metric-val ${this.cumulativeProfit > 0 ? 'pos' : this.cumulativeProfit < 0 ? 'neg' : ''}`;

    // Formula readout
    if (econ.breakEvenCups !== null) {
      this.elFormula.textContent = `BE = $${econ.dailyFixedCost} ÷ ($${econ.price.toFixed(2)} − $${econ.variableCostPerCup.toFixed(2)}) = ${Math.ceil(econ.breakEvenCups)} cups`;
    } else {
      this.elFormula.textContent = `BE = Unreachable (Price $${econ.price.toFixed(2)} ≤ Cost $${econ.variableCostPerCup.toFixed(2)})`;
    }

    // Live Profit Gauge
    this.elGaugeNet.textContent = `${formatMoneyExact(econ.projectedProfit, true)}/day`;
    this.elGaugeNet.className = `gauge-main-num ${econ.projectedProfit >= 0 ? 'pos' : 'neg'}`;

    const marginLabel =
      econ.projectedRevenue > 0
        ? `Margin ${econ.profitMarginPct >= 0 ? '+' : ''}${econ.profitMarginPct.toFixed(1)}%`
        : 'Margin 0.0%';
    this.elGaugeMargin.textContent = marginLabel;

    // Needle maps -$120..+$120 onto 4%..96%
    const normalized = Math.max(-1, Math.min(1, econ.projectedProfit / 120));
    const pct = 50 + normalized * 46;
    this.elGaugeNeedle.style.left = `${pct.toFixed(1)}%`;

    this.elStatRev.textContent = formatMoney(econ.projectedRevenue);
    this.elStatCost.textContent = formatMoney(econ.projectedTotalCost);
    this.elStatCm.textContent = formatMoneyExact(econ.contributionMargin, true);

    // Price & Demand controls
    this.elPriceDisplay.textContent = `$${this.price.toFixed(2)}`;
    this.elPriceSlider.value = this.price.toFixed(2);
    this.elDemandReadout.innerHTML = `Elastic Demand: <strong>${econ.projectedDemand} cups/day</strong>`;
    this.elMoodChip.textContent = econ.customerMood;
    this.elMoodChip.className = `mood-chip ${econ.moodTone}`;

    this.elVarCostReadout.textContent = `Var Cost: $${econ.variableCostPerCup.toFixed(2)}/cup`;
    this.elFixedCostReadout.textContent = `Fixed: $${econ.dailyFixedCost}/day`;

    // Active tier & location highlights
    for (const btn of this.tierButtons) {
      btn.classList.toggle('active', btn.dataset.tier === this.bulkTier);
    }
    for (const btn of this.locButtons) {
      btn.classList.toggle('active', btn.dataset.loc === this.locationId);
    }

    this.elBtnRunDay.textContent = `Run Day ${this.day}`;
    const remaining = MAX_DAYS - this.day + 1;
    this.elBtnSimMulti.textContent = remaining >= 3 ? 'Sim 3 Days' : `Sim ${remaining}d`;
  }

  private pollGamepad(dt: number): void {
    if (this.gpCooldown > 0) {
      this.gpCooldown = Math.max(0, this.gpCooldown - dt);
      return;
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (!pad) return;

    const btnA = pad.buttons[0]?.pressed;
    const dLeft = pad.buttons[14]?.pressed || (pad.axes[0] ?? 0) < -0.5;
    const dRight = pad.buttons[15]?.pressed || (pad.axes[0] ?? 0) > 0.5;
    const lb = pad.buttons[4]?.pressed;
    const rb = pad.buttons[5]?.pressed;

    if (btnA) {
      this.gpCooldown = 0.28;
      if (this.screen === 'title') {
        this.startGame();
      } else if (!this.elEventOverlay.classList.contains('hidden')) {
        this.elEventOverlay.classList.add('hidden');
      } else if (this.screen === 'gameover') {
        this.restart();
      } else {
        this.runDay();
      }
      return;
    }

    if (this.screen === 'playing' && this.elEventOverlay.classList.contains('hidden')) {
      if (dLeft) {
        this.gpCooldown = 0.14;
        this.setPrice(this.price - PRICE_STEP, true);
      } else if (dRight) {
        this.gpCooldown = 0.14;
        this.setPrice(this.price + PRICE_STEP, true);
      } else if (lb || rb) {
        this.gpCooldown = 0.24;
        const idx = BULK_TIER_ORDER.indexOf(this.bulkTier);
        const nextIdx = (idx + (rb ? 1 : -1) + BULK_TIER_ORDER.length) % BULK_TIER_ORDER.length;
        this.setBulkTier(BULK_TIER_ORDER[nextIdx], true);
      }
    }
  }

  step(dt: number): void {
    if (this.paused) return;
    this.elapsedTime += dt;

    if (this.simSweepTimer > 0) {
      this.simSweepTimer = Math.max(0, this.simSweepTimer - dt);
    }

    // Multi-day brisk auto-stepper
    if (this.multiSimRemaining > 0 && this.screen === 'playing') {
      this.multiSimDelay -= dt;
      if (this.multiSimDelay <= 0) {
        this.multiSimRemaining -= 1;
        this.multiSimDelay = 0.42;
        this.runDay();
      }
    }

    this.pollGamepad(dt);

    const econ = computeEconomics(this.price, this.bulkTier, this.locationId, this.day);
    const event = getMarketEventForDay(this.day);
    const supplyHikeActive = event.id === 'supply_hike';

    const simProgressCups =
      this.simSweepTimer > 0
        ? this.simSweepTargetCups * (1 - this.simSweepTimer / 0.6)
        : null;

    this.graphRenderer.render(
      {
        econ,
        time: this.elapsedTime,
        hoverCups: this.hoverCups,
        simProgressCups,
        supplyHikeActive,
      },
      dt
    );

    this.kioskRenderer.render(this.elapsedTime, dt, econ, this.bulkTier, supplyHikeActive);
  }

  private loop(nowMs: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastRafMs) / 1000));
    this.lastRafMs = nowMs;
    this.step(dt);
    requestAnimationFrame((t) => this.loop(t));
  }

  getStateSnapshot(): GameStateSnapshot {
    const econ = computeEconomics(this.price, this.bulkTier, this.locationId, this.day);
    const event = getMarketEventForDay(this.day);
    return {
      screen: this.screen,
      score: Math.round(this.cumulativeProfit),
      lives: Math.max(0, Math.round(this.rainyDayFund)),
      day: this.day,
      maxDays: MAX_DAYS,
      rainyDayFund: this.rainyDayFund,
      cumulativeProfit: this.cumulativeProfit,
      price: this.price,
      bulkTier: this.bulkTier,
      locationId: this.locationId,
      supplyHikeActive: event.id === 'supply_hike',
      festivalActive: event.id === 'festival',
      breakEvenCups: econ.breakEvenCups !== null ? Math.ceil(econ.breakEvenCups) : null,
      projectedDemand: econ.projectedDemand,
      projectedDailyProfit: econ.projectedProfit,
      profitMarginPct: Math.round(econ.profitMarginPct * 10) / 10,
      won: this.won,
      bankrupt: this.bankrupt,
      player: {
        price: this.price,
        bulkTier: this.bulkTier,
        locationId: this.locationId,
      },
    };
  }

  private registerWindowHandle(): void {
    const self = this;
    const handle: GameHandle = {
      get state() {
        return self.getStateSnapshot();
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.step(dt);
        }
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      startGame() {
        self.startGame();
      },
      restart() {
        self.restart();
      },
      runDay() {
        return self.runDay();
      },
      setPrice(p: number) {
        self.setPrice(p, false);
      },
      setBulkTier(tier: BulkTierId) {
        self.setBulkTier(tier, false);
      },
      setLocation(loc: LocationId) {
        self.setLocation(loc, false);
      },
    };
    window.game = handle;
  }
}

async function boot(): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue even if font readiness rejects
    }
  }
  new SmoothieBreakEvenGame();
}

void boot();
