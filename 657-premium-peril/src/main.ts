import Phaser from 'phaser';
import { SoundController } from './audio';
import {
  BASE_PLANNING_SCORE,
  INSURANCE_TIERS,
  STARTING_SAVINGS,
  TIER_ORDER,
  YEAR_SCENARIOS,
  calculateYearBreakdown,
  computeFinalSummary,
  formatMoney,
  getBudgetSplit,
} from './data';
import { WorkbenchScene } from './scenes/WorkbenchScene';
import {
  GameHandle,
  GamePhase,
  GameStateSnapshot,
  RiskLevel,
  TierId,
  YearBreakdown,
} from './types';
import { DashboardUI } from './ui';

class PremiumAndPerilApp {
  private sound = new SoundController();
  private ui: DashboardUI;
  private scene: WorkbenchScene;
  private game: Phaser.Game;

  private phase: GamePhase = 'title';
  private year: 1 | 2 | 3 = 1;
  private selectedTier: TierId = 'bronze';
  private maxAllowedTier: TierId = 'gold';
  private allocPct = 80;
  private forecast: RiskLevel = 'low';
  private savings = STARTING_SAVINGS;
  private debt = 0;
  private strain = 0;
  private score = BASE_PLANNING_SCORE;
  private history: YearBreakdown[] = [];

  // Active year simulation timeline state
  private simMonth = 0;
  private simPausedForMicro = false;
  private microTriggered = false;
  private majorTriggered = false;
  private microPaidFromSavings = true;
  private paused = false;

  constructor() {
    this.scene = new WorkbenchScene();
    this.scene.setReadyCallback(() => {
      this.syncSceneVisuals();
    });

    this.ui = new DashboardUI({
      onStart: () => this.startGame(),
      onSelectTier: (t) => this.selectTier(t),
      onChangeAlloc: (p) => this.setAllocation(p),
      onSelectForecast: (r) => this.setForecast(r),
      onSimulateYear: () => this.simulateYear(),
      onMicroChoice: (useSavings) => this.resolveMicroEvent(useSavings),
      onNextYear: () => this.nextYear(),
      onPlayAgain: () => this.restart(),
      onToggleMute: () => {
        const muted = this.sound.toggleMute();
        this.ui.setMutedLabel(muted);
      },
    });

    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-container',
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#0c1524',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.NO_CENTER,
      },
      render: {
        antialias: true,
        mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
      },
      scene: [this.scene],
    });

    this.game.events.on('step', (_time: number, delta: number) => {
      if (!this.paused) {
        this.tickSimulation(Math.min(0.05, delta / 1000));
      }
    });

    this.bindKeyboard();
    this.ui.setMutedLabel(this.sound.isMuted());
    this.renderAll();
    this.exposeHandle();
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'm' || e.key === 'M') {
        const muted = this.sound.toggleMute();
        this.ui.setMutedLabel(muted);
        return;
      }
      if (this.phase === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.startGame();
        return;
      }
      if (this.phase === 'planning') {
        if (e.key === '1') this.selectTier('bronze');
        else if (e.key === '2') this.selectTier('silver');
        else if (e.key === '3') this.selectTier('gold');
        else if (e.key === 'Enter') {
          e.preventDefault();
          this.simulateYear();
        }
      } else if (this.phase === 'year_summary' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.nextYear();
      } else if (this.phase === 'gameover' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.restart();
      }
    });
  }

  public getSnapshot(): GameStateSnapshot {
    const screen =
      this.phase === 'title'
        ? 'title'
        : this.phase === 'gameover'
        ? 'gameover'
        : 'playing';
    return {
      screen,
      phase: this.phase,
      year: this.year,
      selectedTier: this.selectedTier,
      maxAllowedTier: this.maxAllowedTier,
      allocPct: this.allocPct,
      forecast: this.forecast,
      savings: this.savings,
      debt: this.debt,
      strain: this.strain,
      score: this.score,
      lives: Math.max(0, 3 - Math.floor(this.strain / 35)),
      player: {
        tier: this.selectedTier,
        savings: this.savings,
        debt: this.debt,
        strain: this.strain,
      },
      history: [...this.history],
    };
  }

  private renderAll(): void {
    const snap = this.getSnapshot();
    this.ui.renderState(snap);
    this.syncSceneVisuals();
  }

  private syncSceneVisuals(): void {
    const tier = INSURANCE_TIERS[this.selectedTier];
    const split = getBudgetSplit(this.selectedTier, this.allocPct);
    this.scene.syncState({
      tierId: this.selectedTier,
      annualPremium: tier.annualPremium,
      deductible: tier.deductible,
      oopMax: tier.oopMax,
      projectedSavings: this.phase === 'planning' ? this.savings + split.deposit : this.savings,
      debt: this.debt,
      strain: this.strain,
      simulating: this.phase === 'simulating' || this.phase === 'micro_event',
      simMonth: this.simMonth,
      year: this.year,
    });
  }

  public startGame(): void {
    if (this.phase !== 'title') return;
    void this.sound.initAndUnlock();
    this.sound.play('select');
    this.phase = 'planning';
    this.renderAll();
  }

  public selectTier(tier: TierId): void {
    if (this.phase !== 'planning') return;
    if (TIER_ORDER.indexOf(tier) > TIER_ORDER.indexOf(this.maxAllowedTier)) {
      this.sound.play('strain');
      return;
    }
    this.selectedTier = tier;
    this.sound.play('scale');
    this.renderAll();
  }

  public setAllocation(pct: number): void {
    if (this.phase !== 'planning') return;
    const clamped = Math.max(0, Math.min(100, Math.round(pct / 5) * 5));
    if (clamped !== this.allocPct) {
      this.allocPct = clamped;
      this.sound.play('cash', { rate: 0.92 + (clamped / 100) * 0.2 });
      this.renderAll();
    }
  }

  public setForecast(risk: RiskLevel): void {
    if (this.phase !== 'planning') return;
    this.forecast = risk;
    this.sound.play('select');
    this.renderAll();
  }

  public simulateYear(): void {
    if (this.phase !== 'planning') return;
    void this.sound.initAndUnlock();
    this.sound.play('scale');

    this.phase = 'simulating';
    this.simMonth = 0;
    this.simPausedForMicro = false;
    this.microTriggered = false;
    this.majorTriggered = false;
    this.microPaidFromSavings = true;
    this.scene.clearTokens();

    const scenario = YEAR_SCENARIOS[this.year - 1];
    this.ui.setSimBanner(`Simulating Year ${this.year}: ${scenario.name}…`);
    this.renderAll();
  }

  private tickSimulation(dt: number): void {
    if (this.phase !== 'simulating' || this.simPausedForMicro) return;

    const scenario = YEAR_SCENARIOS[this.year - 1];
    // 12 months run over ~3.4 seconds (3.5 months/sec)
    this.simMonth += dt * 3.5;

    // Trigger pop-up micro-event at its scheduled month
    if (!this.microTriggered && this.simMonth >= scenario.microEvent.month) {
      this.microTriggered = true;
      this.simPausedForMicro = true;
      this.phase = 'micro_event';
      this.sound.play('alert');

      const split = getBudgetSplit(this.selectedTier, this.allocPct);
      const midYearCash = this.savings + split.deposit;
      this.scene.dropEventToken(
        scenario.microEvent.tokenFrame,
        `${scenario.microEvent.title.split(' ')[0]} ${formatMoney(scenario.microEvent.cost)}`,
        '#f59e0b',
        0.9
      );
      this.ui.setSimBanner(null);
      this.ui.showMicroEvent(scenario.microEvent, midYearCash, this.year);
      this.syncSceneVisuals();
      return;
    }

    // Trigger signature annual event
    if (!this.majorTriggered && this.simMonth >= scenario.majorEventMonth) {
      this.majorTriggered = true;
      if (scenario.majorClaimBilled > 0) {
        this.sound.play('shield');
        this.scene.dropEventToken(
          scenario.majorTokenFrame,
          `Billed ${formatMoney(scenario.majorClaimBilled)}`,
          '#f45b69',
          1.4
        );
        const tier = INSURANCE_TIERS[this.selectedTier];
        const absorbed = Math.max(0, scenario.majorClaimBilled - tier.oopMax);
        if (absorbed > 500) {
          this.scene.pulseShield(`Shield Absorbed ${formatMoney(absorbed)}!`);
        }
      } else {
        this.sound.play('cash');
        this.scene.dropEventToken(
          scenario.majorTokenFrame,
          `Routine Care ${formatMoney(scenario.routineBilled)}`,
          '#2dd4bf',
          0.35
        );
      }
    }

    if (this.simMonth >= 12) {
      this.simMonth = 12;
      this.finishYearSimulation();
    } else {
      this.syncSceneVisuals();
    }
  }

  public resolveMicroEvent(useSavings: boolean): void {
    if (this.phase !== 'micro_event') return;
    this.microPaidFromSavings = useSavings;
    this.simPausedForMicro = false;
    this.phase = 'simulating';

    if (useSavings) {
      this.sound.play('cash');
    } else {
      this.sound.play('strain');
      this.scene.flashStrain('+22% APR Debt');
    }

    const scenario = YEAR_SCENARIOS[this.year - 1];
    this.ui.renderState(this.getSnapshot());
    this.ui.setSimBanner(`Simulating Year ${this.year}: ${scenario.name}…`);
  }

  private finishYearSimulation(): void {
    const scenario = YEAR_SCENARIOS[this.year - 1];
    const breakdown = calculateYearBreakdown({
      scenario,
      tierId: this.selectedTier,
      allocPct: this.allocPct,
      forecast: this.forecast,
      startingSavings: this.savings,
      startingDebt: this.debt,
      microEventPaidFromSavings: this.microPaidFromSavings,
    });

    this.savings = breakdown.endingSavings;
    this.debt = breakdown.endingDebt;
    this.strain = Math.max(0, Math.min(100, this.strain + breakdown.strainDelta));
    this.history.push(breakdown);

    // Update running planning score
    const forecastDelta = breakdown.forecastCorrect ? 50 : 0;
    const debtPenalty = breakdown.endingDebt > 0 ? Math.min(90, Math.round(breakdown.endingDebt / 40)) : 0;
    const zeroDebtReward = breakdown.endingDebt === 0 ? 35 : 0;
    this.score = Math.max(100, Math.min(1000, this.score + forecastDelta + zeroDebtReward - debtPenalty));

    // Coverage gap enforcement if debt is high
    if (breakdown.coverageGapTriggered) {
      const currMaxIdx = TIER_ORDER.indexOf(this.maxAllowedTier);
      this.maxAllowedTier = TIER_ORDER[Math.max(0, currMaxIdx - 1)];
      if (TIER_ORDER.indexOf(this.selectedTier) > TIER_ORDER.indexOf(this.maxAllowedTier)) {
        this.selectedTier = this.maxAllowedTier;
      }
      this.sound.play('strain');
      this.scene.flashStrain('Coverage Gap!');
    } else {
      // Recover tier access when debt clears
      if (this.debt === 0) {
        this.maxAllowedTier = 'gold';
      }
      this.sound.play('complete');
      this.scene.pulseShield('Year Complete');
    }

    this.phase = 'year_summary';
    this.ui.setSimBanner(null);
    this.renderAll();
    this.ui.showYearBreakdown(breakdown);
  }

  public nextYear(): void {
    if (this.phase !== 'year_summary') return;
    this.sound.play('select');

    if (this.year < 3) {
      this.year = (this.year + 1) as 1 | 2 | 3;
      this.simMonth = 0;
      this.scene.clearTokens();
      // Default forecast suggestion neutral/contextual
      this.forecast = this.year === 2 ? 'moderate' : 'high';
      this.phase = 'planning';
      this.renderAll();
    } else {
      const summary = computeFinalSummary(this.history);
      this.score = summary.finalScore;
      this.phase = 'gameover';
      this.sound.play('complete');
      this.renderAll();
      this.ui.showEndSummary(this.history);
    }
  }

  public restart(): void {
    this.sound.play('select');
    this.year = 1;
    this.selectedTier = 'bronze';
    this.maxAllowedTier = 'gold';
    this.allocPct = 80;
    this.forecast = 'low';
    this.savings = STARTING_SAVINGS;
    this.debt = 0;
    this.strain = 0;
    this.score = BASE_PLANNING_SCORE;
    this.history = [];
    this.simMonth = 0;
    this.simPausedForMicro = false;
    this.microTriggered = false;
    this.majorTriggered = false;
    this.scene.clearTokens();
    this.phase = 'planning';
    this.renderAll();
  }

  public sim(seconds: number): void {
    const steps = Math.max(1, Math.round(seconds * 60));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      this.tickSimulation(dt);
      this.scene.stepVisuals(dt);
    }
  }

  private exposeHandle(): void {
    const app = this;
    const handle: GameHandle = {
      get state() {
        return app.getSnapshot();
      },
      sim(seconds: number) {
        app.sim(seconds);
      },
      pause() {
        app.paused = true;
      },
      resume() {
        app.paused = false;
      },
      startGame() {
        app.startGame();
      },
      selectTier(tier: TierId) {
        app.selectTier(tier);
      },
      setAllocation(pct: number) {
        app.setAllocation(pct);
      },
      setForecast(risk: RiskLevel) {
        app.setForecast(risk);
      },
      simulateYear() {
        app.simulateYear();
      },
      resolveMicroEvent(useSavings: boolean) {
        app.resolveMicroEvent(useSavings);
      },
      nextYear() {
        app.nextYear();
      },
      restart() {
        app.restart();
      },
    };
    window.game = handle;
  }
}

async function boot(): Promise<void> {
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness rejects
    }
  }
  new PremiumAndPerilApp();
}

void boot();
