import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { SoundController } from './audio';
import { BackdropRenderer } from './backdrop';
import {
  createInitialState,
  refreshMonthlyEstimates,
  stepSimulationMonth,
  triggerAprHike,
} from './simulation';
import type { SimState, StrategyId } from './types';
import { DashboardUI } from './ui';

interface SavedRecords {
  bestScore: number;
  bestMonths: number | null;
}

const DEFAULT_RECORDS: SavedRecords = { bestScore: 618, bestMonths: null };

class CreditHealthGame {
  private state: SimState;
  private backdrop: BackdropRenderer;
  private audio: SoundController;
  private ui: DashboardUI;
  private records: SavedRecords = { ...DEFAULT_RECORDS };
  private simAccumulator = 0;
  private lastTime = 0;
  private rafId = 0;
  private prevGamepadButtons: boolean[] = [];

  constructor() {
    this.state = createInitialState();
    const canvas = document.getElementById('bg-canvas') as HTMLCanvasElement;
    this.backdrop = new BackdropRenderer(canvas);
    this.audio = new SoundController();

    this.ui = new DashboardUI({
      onStart: () => this.startGame(),
      onTogglePlay: () => this.togglePlay(),
      onStepMonth: () => this.stepOneMonth(),
      onCycleSpeed: () => this.cycleSpeed(),
      onReset: () => this.resetGame(),
      onToggleMute: () => {
        this.audio.toggleMute();
        this.syncUI();
      },
      onSelectStrategy: (strat) => this.setStrategy(strat),
      onExtraBudgetChange: (amt) => this.setExtraBudget(amt),
      onPayFull: () => this.payFullStatement(),
      onHikeAvalanche: () => {
        this.dismissHike();
        this.setStrategy('avalanche');
        if (this.state.extraBudget < 250) this.setExtraBudget(250);
        this.state.running = true;
        this.syncUI();
      },
      onHikeBoost: () => {
        this.dismissHike();
        if (this.state.strategy === 'minimum') {
          this.state.strategy = 'avalanche';
        }
        this.setExtraBudget(Math.min(1200, this.state.extraBudget + 100));
        this.state.running = true;
        this.syncUI();
      },
      onHikeDismiss: () => {
        this.dismissHike();
        this.state.running = true;
        this.syncUI();
      },
    });

    this.bindKeyboard();
    this.registerWindowHandle();
    this.syncUI();

    void this.audio.init();
    void loadState<SavedRecords>('credit_health_records', DEFAULT_RECORDS).then((r) => {
      if (r && typeof r.bestScore === 'number') {
        this.records = r;
      }
    });

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  private dismissHike(): void {
    if (this.state.activeHike) {
      this.state.activeHike.active = false;
    }
    this.audio.playClick();
  }

  startGame(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick();
    if (this.state.screen === 'title') {
      this.state.screen = 'playing';
      this.state.running = false;
      this.syncUI();
    }
  }

  togglePlay(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick();
    if (this.state.screen === 'title') {
      this.state.screen = 'playing';
    }
    if (this.state.screen === 'gameover') return;
    if (this.state.activeHike?.active) {
      this.state.activeHike.active = false;
    }
    this.state.running = !this.state.running;
    this.syncUI();
  }

  cycleSpeed(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick();
    this.state.speed = this.state.speed === 1 ? 3 : this.state.speed === 3 ? 6 : 1;
    this.syncUI();
  }

  setStrategy(strategy: StrategyId): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick();
    if (this.state.screen === 'title') {
      this.state.screen = 'playing';
    }
    this.state.strategy = strategy;
    if (strategy === 'minimum') {
      this.state.extraBudget = 0;
      this.state.lastEventMessage =
        'Minimum-Only (2% / $25 floor): exposes the debt trap—most of your payment goes straight to APR interest!';
    } else if (strategy === 'snowball') {
      if (this.state.extraBudget < 200) this.state.extraBudget = 250;
      this.state.lastEventMessage =
        'Debt Snowball: directs extra budget to the smallest balance first (Metro Store $600) for fast wins & rollover momentum.';
    } else if (strategy === 'avalanche') {
      if (this.state.extraBudget < 200) this.state.extraBudget = 250;
      this.state.lastEventMessage =
        'Debt Avalanche: attacks the highest-APR card first (Apex Rewards 24.99%) to minimize total interest paid.';
    } else {
      if (this.state.extraBudget < 400) this.state.extraBudget = 500;
      this.state.lastEventMessage =
        'Full / Turbo Mode: slide your extra budget up or click "Pay Full" to wipe out balances and maximize your credit score!';
    }
    refreshMonthlyEstimates(this.state);
    this.syncUI();
  }

  setExtraBudget(amount: number): void {
    this.audio.unlockAndStartBgm();
    const clamped = Math.max(0, Math.min(1200, Math.round(amount / 25) * 25));
    if (clamped > 0 && this.state.strategy === 'minimum') {
      this.state.strategy = 'avalanche';
    }
    this.state.extraBudget = clamped;
    refreshMonthlyEstimates(this.state);
    this.syncUI();
  }

  payFullStatement(): void {
    this.audio.unlockAndStartBgm();
    if (this.state.screen === 'title') {
      this.state.screen = 'playing';
    }
    if (this.state.screen === 'gameover') return;
    this.state.strategy = 'custom';
    const res = stepSimulationMonth(this.state, true);
    this.handleStepFeedback(res);
    this.syncUI();
  }

  stepOneMonth(): void {
    this.audio.unlockAndStartBgm();
    if (this.state.screen === 'title') {
      this.state.screen = 'playing';
    }
    if (this.state.screen === 'gameover') return;
    if (this.state.activeHike?.active) {
      this.state.activeHike.active = false;
    }
    const res = stepSimulationMonth(this.state, false);
    this.handleStepFeedback(res);
    this.syncUI();
  }

  resetGame(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick();
    const prevScreen = this.state.screen;
    this.state = createInitialState();
    this.state.screen = prevScreen === 'title' ? 'title' : 'playing';
    this.simAccumulator = 0;
    this.syncUI();
  }

  private handleStepFeedback(res: ReturnType<typeof stepSimulationMonth>): void {
    if (res.victory) {
      this.audio.playCashRegister();
      this.backdrop.emitVictoryCelebration();
      this.persistRecords();
      if (navigator.vibrate) navigator.vibrate([25, 40, 60]);
    } else if (res.hikeTriggered) {
      this.audio.playAlert();
      this.backdrop.emitHikeShockwave();
      if (navigator.vibrate) navigator.vibrate([35, 30, 35]);
    } else if (res.paidOffCards.length > 0) {
      this.audio.playCardPaid();
      this.backdrop.emitPaymentBurst(true);
      if (navigator.vibrate) navigator.vibrate(20);
    } else {
      this.audio.playTick();
      this.backdrop.emitPaymentBurst(this.state.strategy !== 'minimum');
    }
  }

  private persistRecords(): void {
    let changed = false;
    if (this.state.creditScore > this.records.bestScore) {
      this.records.bestScore = this.state.creditScore;
      changed = true;
    }
    if (this.records.bestMonths === null || this.state.month < this.records.bestMonths) {
      this.records.bestMonths = this.state.month;
      changed = true;
    }
    if (changed) {
      void saveState('credit_health_records', this.records);
    }
  }

  private advance(dt: number): void {
    this.backdrop.setHeatLevel(Math.min(1, this.state.monthlyInterestBurn / 95));
    this.backdrop.updateAndDraw(dt);

    if (this.state.screen === 'playing' && this.state.running) {
      // 1x = 1 month per 1.05s, 3x = ~3 months/s, 6x = ~6 months/s
      const stepInterval = 1.05 / this.state.speed;
      this.simAccumulator += dt;
      while (this.simAccumulator >= stepInterval && this.state.running && this.state.screen === 'playing') {
        this.simAccumulator -= stepInterval;
        const res = stepSimulationMonth(this.state, false);
        this.handleStepFeedback(res);
        this.syncUI();
      }
    }
  }

  private pollGamepad(): void {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const pad = pads && pads[0];
    if (!pad) return;

    const pressed = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
    const justPressed = (idx: number) => pressed(idx) && !this.prevGamepadButtons[idx];

    if (justPressed(0) || justPressed(9)) {
      if (this.state.screen === 'title') this.startGame();
      else if (this.state.screen === 'gameover') this.resetGame();
      else this.togglePlay();
    } else if (justPressed(1) || justPressed(15)) {
      this.stepOneMonth();
    } else if (justPressed(2)) {
      this.cycleSpeed();
    } else if (justPressed(3)) {
      const order: StrategyId[] = ['minimum', 'snowball', 'avalanche', 'custom'];
      const next = order[(order.indexOf(this.state.strategy) + 1) % order.length];
      this.setStrategy(next);
    }

    this.prevGamepadButtons = pad.buttons.map((b) => b.pressed);
  }

  private loop(now: number): void {
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.pollGamepad();
    this.advance(dt);
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (this.state.screen === 'title') this.startGame();
        else if (this.state.screen === 'gameover') this.resetGame();
        else this.togglePlay();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyN') {
        e.preventDefault();
        this.stepOneMonth();
      } else if (e.code === 'KeyR') {
        this.resetGame();
      } else if (e.code === 'KeyM') {
        this.audio.toggleMute();
        this.syncUI();
      } else if (e.key === '1') {
        this.setStrategy('minimum');
      } else if (e.key === '2') {
        this.setStrategy('snowball');
      } else if (e.key === '3') {
        this.setStrategy('avalanche');
      } else if (e.key === '4') {
        this.setStrategy('custom');
      }
    });
  }

  private syncUI(): void {
    this.ui.render(this.state, this.audio.isMuted());
    this.syncWindowHandle();
  }

  private syncWindowHandle(): void {
    const cardsPaid = this.state.cards.filter((c) => c.balance <= 0.005).length;
    if (!window.game) return;
    window.game.state = {
      screen: this.state.screen,
      score: this.state.score,
      lives: this.state.lives,
      player: {
        month: this.state.month,
        strategy: this.state.strategy,
        extraBudget: this.state.extraBudget,
        creditScore: this.state.creditScore,
        utilization: Number((this.state.utilization * 100).toFixed(1)),
        totalBalance: this.state.totalBalance,
        totalInterestPaid: this.state.totalInterestPaid,
        cardsPaid,
      },
    };
  }

  private registerWindowHandle(): void {
    window.game = {
      state: {
        screen: this.state.screen,
        score: this.state.score,
        lives: this.state.lives,
        player: {
          month: 0,
          strategy: this.state.strategy,
          extraBudget: this.state.extraBudget,
          creditScore: this.state.creditScore,
          utilization: Number((this.state.utilization * 100).toFixed(1)),
          totalBalance: this.state.totalBalance,
          totalInterestPaid: 0,
          cardsPaid: 0,
        },
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.advance(dt);
        }
        this.syncUI();
      },
      pause: () => {
        this.state.running = false;
        this.syncUI();
      },
      resume: () => {
        if (this.state.screen === 'playing') {
          this.state.running = true;
          this.syncUI();
        }
      },
      start: () => this.startGame(),
      reset: () => this.resetGame(),
      stepMonth: () => this.stepOneMonth(),
      setStrategy: (s: StrategyId) => this.setStrategy(s),
      setExtraBudget: (amt: number) => this.setExtraBudget(amt),
      payFullStatement: () => this.payFullStatement(),
      triggerHike: () => {
        const evt = triggerAprHike(this.state, 4.5);
        if (evt) {
          this.audio.playAlert();
          this.backdrop.emitHikeShockwave();
          this.syncUI();
          return true;
        }
        return false;
      },
    };
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.backdrop.dispose();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new CreditHealthGame();
});
