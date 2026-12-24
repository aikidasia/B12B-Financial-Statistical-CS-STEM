import { classifySeries, computeLimit, formatValueWithFraction } from './math';
import { Challenge, GameMode, ScreenState, VisualStyle } from './types';

export interface UIHandlers {
  onStartChallenge: () => void;
  onStartSandbox: () => void;
  onSwitchMode: (mode: GameMode) => void;
  onToggleMute: () => void;
  onChangeA1: (val: number) => void;
  onChangeR: (val: number) => void;
  onChangeN: (val: number) => void;
  onChangeStyle: (style: VisualStyle) => void;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
  onSelectPreset: (preset: string) => void;
}

export class StudioUI {
  private els: {
    titleOverlay: HTMLElement;
    gameoverOverlay: HTMLElement;
    btnStartChallenge: HTMLButtonElement;
    btnStartSandbox: HTMLButtonElement;
    btnRetryChallenge: HTMLButtonElement;
    btnGoSandbox: HTMLButtonElement;
    btnModeChallenge: HTMLButtonElement;
    btnModeSandbox: HTMLButtonElement;
    btnMute: HTMLButtonElement;
    challengeHudChips: HTMLElement;
    sandboxHudChip: HTMLElement;
    hudScore: HTMLElement;
    hudStreak: HTMLElement;
    hudLives: HTMLElement;
    feedbackBanner: HTMLElement;
    challengeCard: HTMLElement;
    sandboxPresetsCard: HTMLElement;
    challengeStageLbl: HTMLElement;
    challengeTargetLbl: HTMLElement;
    challengeTitle: HTMLElement;
    challengePrompt: HTMLElement;
    sigmaUpper: HTMLElement;
    sigmaLower: HTMLElement;
    sigmaTerm: HTMLElement;
    convergenceBadge: HTMLElement;
    partialSumLbl: HTMLElement;
    partialSumVal: HTMLElement;
    limitSumVal: HTMLElement;
    sliderA1: HTMLInputElement;
    sliderR: HTMLInputElement;
    sliderN: HTMLInputElement;
    a1Dec: HTMLButtonElement;
    a1Inc: HTMLButtonElement;
    rDec: HTMLButtonElement;
    rInc: HTMLButtonElement;
    nDec: HTMLButtonElement;
    nInc: HTMLButtonElement;
    valA1: HTMLElement;
    valR: HTMLElement;
    valN: HTMLElement;
    lockA1Tag: HTMLElement;
    lockRTag: HTMLElement;
    termsControlGroup: HTMLElement;
    btnStyleSquares: HTMLButtonElement;
    btnStyleSnowflake: HTMLButtonElement;
    btnPrimaryAction: HTMLButtonElement;
    btnSecondaryAction: HTMLButtonElement;
    goScore: HTMLElement;
    goStreak: HTMLElement;
    goHigh: HTMLElement;
    gameoverReason: HTMLElement;
  };

  private bannerTimer: number | null = null;

  constructor(handlers: UIHandlers) {
    const q = <T extends HTMLElement>(id: string): T => {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing DOM element #${id}`);
      return el as T;
    };

    this.els = {
      titleOverlay: q('title-overlay'),
      gameoverOverlay: q('gameover-overlay'),
      btnStartChallenge: q('btn-start-challenge'),
      btnStartSandbox: q('btn-start-sandbox'),
      btnRetryChallenge: q('btn-retry-challenge'),
      btnGoSandbox: q('btn-go-sandbox'),
      btnModeChallenge: q('btn-mode-challenge'),
      btnModeSandbox: q('btn-mode-sandbox'),
      btnMute: q('btn-mute'),
      challengeHudChips: q('challenge-hud-chips'),
      sandboxHudChip: q('sandbox-hud-chip'),
      hudScore: q('hud-score'),
      hudStreak: q('hud-streak'),
      hudLives: q('hud-lives'),
      feedbackBanner: q('feedback-banner'),
      challengeCard: q('challenge-card'),
      sandboxPresetsCard: q('sandbox-presets-card'),
      challengeStageLbl: q('challenge-stage-lbl'),
      challengeTargetLbl: q('challenge-target-lbl'),
      challengeTitle: q('challenge-title'),
      challengePrompt: q('challenge-prompt'),
      sigmaUpper: q('sigma-upper'),
      sigmaLower: q('sigma-lower'),
      sigmaTerm: q('sigma-term'),
      convergenceBadge: q('convergence-badge'),
      partialSumLbl: q('partial-sum-lbl'),
      partialSumVal: q('partial-sum-val'),
      limitSumVal: q('limit-sum-val'),
      sliderA1: q('slider-a1'),
      sliderR: q('slider-r'),
      sliderN: q('slider-n'),
      a1Dec: q('a1-dec'),
      a1Inc: q('a1-inc'),
      rDec: q('r-dec'),
      rInc: q('r-inc'),
      nDec: q('n-dec'),
      nInc: q('n-inc'),
      valA1: q('val-a1'),
      valR: q('val-r'),
      valN: q('val-n'),
      lockA1Tag: q('lock-a1-tag'),
      lockRTag: q('lock-r-tag'),
      termsControlGroup: q('terms-control-group'),
      btnStyleSquares: q('btn-style-squares'),
      btnStyleSnowflake: q('btn-style-snowflake'),
      btnPrimaryAction: q('btn-primary-action'),
      btnSecondaryAction: q('btn-secondary-action'),
      goScore: q('go-score'),
      goStreak: q('go-streak'),
      goHigh: q('go-high'),
      gameoverReason: q('gameover-reason'),
    };

    this.els.btnStartChallenge.addEventListener('click', () => handlers.onStartChallenge());
    this.els.btnStartSandbox.addEventListener('click', () => handlers.onStartSandbox());
    this.els.btnRetryChallenge.addEventListener('click', () => handlers.onStartChallenge());
    this.els.btnGoSandbox.addEventListener('click', () => handlers.onStartSandbox());

    this.els.btnModeChallenge.addEventListener('click', () => handlers.onSwitchMode('challenge'));
    this.els.btnModeSandbox.addEventListener('click', () => handlers.onSwitchMode('sandbox'));
    this.els.btnMute.addEventListener('click', () => handlers.onToggleMute());

    this.els.sliderA1.addEventListener('input', () => {
      handlers.onChangeA1(Number(this.els.sliderA1.value));
    });
    this.els.sliderR.addEventListener('input', () => {
      handlers.onChangeR(Number(this.els.sliderR.value));
    });
    this.els.sliderN.addEventListener('input', () => {
      handlers.onChangeN(Number(this.els.sliderN.value));
    });

    this.els.a1Dec.addEventListener('click', () => {
      const next = Math.max(0.05, Math.round((Number(this.els.sliderA1.value) - 0.05) * 100) / 100);
      handlers.onChangeA1(next);
    });
    this.els.a1Inc.addEventListener('click', () => {
      const next = Math.min(1.0, Math.round((Number(this.els.sliderA1.value) + 0.05) * 100) / 100);
      handlers.onChangeA1(next);
    });
    this.els.rDec.addEventListener('click', () => {
      const next = Math.max(-0.95, Math.round((Number(this.els.sliderR.value) - 0.05) * 100) / 100);
      handlers.onChangeR(next);
    });
    this.els.rInc.addEventListener('click', () => {
      const next = Math.min(1.25, Math.round((Number(this.els.sliderR.value) + 0.05) * 100) / 100);
      handlers.onChangeR(next);
    });
    this.els.nDec.addEventListener('click', () => {
      const next = Math.max(1, Number(this.els.sliderN.value) - 1);
      handlers.onChangeN(next);
    });
    this.els.nInc.addEventListener('click', () => {
      const next = Math.min(20, Number(this.els.sliderN.value) + 1);
      handlers.onChangeN(next);
    });

    this.els.btnStyleSquares.addEventListener('click', () => handlers.onChangeStyle('squares'));
    this.els.btnStyleSnowflake.addEventListener('click', () => handlers.onChangeStyle('snowflake'));
    this.els.btnPrimaryAction.addEventListener('click', () => handlers.onPrimaryAction());
    this.els.btnSecondaryAction.addEventListener('click', () => handlers.onSecondaryAction());

    document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        if (key) handlers.onSelectPreset(key);
      });
    });
  }

  public syncScreen(screen: ScreenState): void {
    const app = document.getElementById('app');
    if (app) {
      app.classList.toggle('screen-title', screen === 'title');
    }
    this.els.titleOverlay.classList.toggle('hidden', screen !== 'title');
    this.els.gameoverOverlay.classList.toggle('hidden', screen !== 'gameover');
  }

  public syncMode(mode: GameMode, isAnimatingSandbox: boolean): void {
    const isChallenge = mode === 'challenge';
    this.els.btnModeChallenge.classList.toggle('active', isChallenge);
    this.els.btnModeChallenge.setAttribute('aria-selected', String(isChallenge));
    this.els.btnModeSandbox.classList.toggle('active', !isChallenge);
    this.els.btnModeSandbox.setAttribute('aria-selected', String(!isChallenge));

    this.els.challengeCard.classList.toggle('hidden-el', !isChallenge);
    this.els.sandboxPresetsCard.classList.toggle('hidden-el', isChallenge);
    this.els.challengeHudChips.classList.toggle('hidden-el', !isChallenge);
    this.els.sandboxHudChip.classList.toggle('hidden-el', isChallenge);
    this.els.termsControlGroup.classList.toggle('hidden-el', isChallenge);

    this.els.btnPrimaryAction.textContent = isChallenge
      ? 'Tile & Verify'
      : isAnimatingSandbox
        ? 'Pause Tiling'
        : 'Animate Series';
    this.els.btnSecondaryAction.textContent = isChallenge ? 'Reset' : 'Reset';
  }

  public syncStyle(style: VisualStyle): void {
    this.els.btnStyleSquares.classList.toggle('active', style === 'squares');
    this.els.btnStyleSnowflake.classList.toggle('active', style === 'snowflake');
  }

  public syncMute(muted: boolean): void {
    this.els.btnMute.textContent = muted ? '🔇' : '🔊';
  }

  public syncChallenge(challenge: Challenge, index: number, totalHandcrafted: number): void {
    const stageStr =
      index < totalHandcrafted ? `Challenge ${index + 1} / ${totalHandcrafted}` : `Endless #${index + 1}`;
    this.els.challengeStageLbl.textContent = stageStr;
    this.els.challengeTargetLbl.textContent = `Target S∞ = ${challenge.targetLimit.toFixed(2)}`;
    this.els.challengeTitle.textContent = challenge.title;
    this.els.challengePrompt.textContent = challenge.prompt;

    const a1Locked = challenge.lockedA1 !== undefined;
    const rLocked = challenge.lockedR !== undefined;

    this.els.sliderA1.disabled = a1Locked;
    this.els.a1Dec.disabled = a1Locked;
    this.els.a1Inc.disabled = a1Locked;
    this.els.lockA1Tag.textContent = a1Locked ? '(Locked)' : '';

    this.els.sliderR.disabled = rLocked;
    this.els.rDec.disabled = rLocked;
    this.els.rInc.disabled = rLocked;
    this.els.lockRTag.textContent = rLocked ? '(Locked)' : '';
  }

  public unlockAllSliders(): void {
    this.els.sliderA1.disabled = false;
    this.els.a1Dec.disabled = false;
    this.els.a1Inc.disabled = false;
    this.els.lockA1Tag.textContent = '';

    this.els.sliderR.disabled = false;
    this.els.rDec.disabled = false;
    this.els.rInc.disabled = false;
    this.els.lockRTag.textContent = '';
  }

  public syncHud(score: number, streak: number, lives: number): void {
    this.els.hudScore.textContent = String(score);
    const mult = Math.min(5, 1 + Math.floor(streak / 2));
    this.els.hudStreak.textContent = streak > 0 ? `×${mult} (${streak})` : '×1';

    const gems = this.els.hudLives.querySelectorAll('.life-gem');
    gems.forEach((gem, i) => {
      gem.classList.toggle('lost', i >= lives);
    });
  }

  public syncParams(
    a1: number,
    r: number,
    n: number,
    partialSum: number,
    mode: GameMode,
    indexBase: 0 | 1 = 1,
  ): void {
    this.els.sliderA1.value = a1.toFixed(2);
    this.els.sliderR.value = r.toFixed(2);
    this.els.sliderN.value = String(n);

    this.els.valA1.textContent = formatValueWithFraction(a1);
    this.els.valR.textContent = formatValueWithFraction(r);
    this.els.valN.textContent = String(n);

    const status = classifySeries(a1, r);
    const limit = computeLimit(a1, r);

    this.els.valR.classList.toggle('danger', Math.abs(r) >= 1 - 1e-6);

    // Sigma notation display
    this.els.sigmaUpper.textContent = mode === 'sandbox' ? String(n) : '∞';
    this.els.sigmaLower.textContent = indexBase === 0 ? 'k=0' : 'n=1';
    const rStr = r < 0 ? `−${Math.abs(r).toFixed(2)}` : r.toFixed(2);
    const expStr = indexBase === 0 ? 'ᵏ' : 'ⁿ⁻¹';
    this.els.sigmaTerm.textContent = `${a1.toFixed(2)} · (${rStr})${expStr}`;

    // Convergence badge
    this.els.convergenceBadge.classList.toggle('danger', status !== 'converges');
    if (status === 'diverges') {
      this.els.convergenceBadge.textContent = 'DIVERGES';
    } else if (status === 'overflow') {
      this.els.convergenceBadge.textContent = 'OVERFLOW';
    } else {
      this.els.convergenceBadge.textContent = 'CONVERGES';
    }

    // Partial & Limit readouts
    this.els.partialSumLbl.textContent = `Partial Sum S${this.toSubscript(n)}`;
    this.els.partialSumVal.textContent =
      Math.abs(partialSum) > 999 ? '∞' : partialSum.toFixed(4);
    this.els.partialSumVal.className = `readout-value ${status !== 'converges' ? 'crimson' : ''}`;

    if (limit === null) {
      this.els.limitSumVal.textContent = '∞ (Diverges)';
      this.els.limitSumVal.className = 'readout-value crimson';
    } else {
      this.els.limitSumVal.textContent = limit.toFixed(4);
      this.els.limitSumVal.className = `readout-value ${status === 'overflow' ? 'crimson' : 'gold'}`;
    }
  }

  public showBanner(message: string, tone: 'neutral' | 'success' | 'danger' = 'neutral', durationMs = 2800): void {
    const el = this.els.feedbackBanner;
    el.textContent = message;
    el.classList.remove('success', 'danger', 'visible');
    if (tone === 'success') el.classList.add('success');
    if (tone === 'danger') el.classList.add('danger');
    void el.offsetWidth;
    el.classList.add('visible');

    if (this.bannerTimer !== null) {
      window.clearTimeout(this.bannerTimer);
    }
    this.bannerTimer = window.setTimeout(() => {
      el.classList.remove('visible');
      this.bannerTimer = null;
    }, durationMs);
  }

  public syncGameOver(score: number, bestStreak: number, highScore: number, reason: string): void {
    this.els.goScore.textContent = String(score);
    this.els.goStreak.textContent = String(bestStreak);
    this.els.goHigh.textContent = String(highScore);
    this.els.gameoverReason.textContent = reason;
  }

  private toSubscript(num: number): string {
    const subs = '₀₁₂₃₄₅₆₇₈₉';
    return String(num)
      .split('')
      .map((ch) => subs[Number(ch)] ?? ch)
      .join('');
  }
}
