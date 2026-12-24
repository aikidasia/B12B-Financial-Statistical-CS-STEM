import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { HydraulicsRenderer, type StageBounds } from './hydraulicsCanvas';
import { SoundController } from './sound';
import {
  calculateTaxBreakdown,
  evaluatePrediction,
  formatCompactCurrency,
  formatCurrency,
  formatPercent,
  HELPER_DEDUCTION_BOOST,
  MAX_GROSS_INCOME,
  RAISE_PUZZLES,
} from './taxModel';
import type {
  GameMode,
  GameScreen,
  GameStateSnapshot,
  PuzzlePhase,
  SavedProgress,
  TaxBreakdown,
} from './types';

const STORAGE_KEY = 'tax_bracket_cascade_v1';

class TaxBracketCascadeApp {
  private canvas: HTMLCanvasElement;
  private renderer: HydraulicsRenderer;
  private sound: SoundController;

  // Core game state
  private screen: GameScreen = 'title';
  private mode: GameMode = 'puzzle';
  private phase: PuzzlePhase = 'predicting';
  private paused = false;
  private score = 0;
  private bestScore = 0;
  private totalStars = 0;
  private puzzleIndex = 0;

  // Hydraulic simulation values
  private targetGross = 68000;
  private displayedGross = 68000;
  private explorerGross = 68000;
  private explorerBonusDeduction = 0;
  private predictedTakeHome = 50000;
  private lastActiveTierIndex = 0;

  // Deduction Helper & Surprise Bonus
  private deductionHelperUnlocked = false;
  private deductionHelperActive = false;
  private surpriseBonusDropped = false;
  private surpriseBonusElapsed = 0;
  private surpriseBonusCountdown = 0;
  private bonusDropFlash = 0;
  private bonusDropLabel = '';
  private titleDemoTime = 0;

  // Loop timing
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private gamepadCooldown = 0;

  // Cached DOM references
  private elHudLayer: HTMLElement;
  private elTopHud: HTMLElement;
  private elBottomDock: HTMLElement;
  private elTitleOverlay: HTMLElement;
  private elResultOverlay: HTMLElement;
  private elVictoryOverlay: HTMLElement;
  private elDockPuzzle: HTMLElement;
  private elDockExplorer: HTMLElement;
  private elBtnModePuzzle: HTMLButtonElement;
  private elBtnModeExplorer: HTMLButtonElement;
  private elBtnMute: HTMLButtonElement;
  private elLblPuzzleCount: HTMLElement;
  private elLblScore: HTMLElement;
  private elValGross: HTMLElement;
  private elValDeduction: HTMLElement;
  private elValTaxable: HTMLElement;
  private elValTax: HTMLElement;
  private elValTakeHome: HTMLElement;
  private elValMarginal: HTMLElement;
  private elValEffective: HTMLElement;

  // Puzzle dock elements
  private elPuzzleTag: HTMLElement;
  private elPuzzleCopy: HTMLElement;
  private elBonusAlert: HTMLElement;
  private elBonusAlertText: HTMLElement;
  private elBonusTimer: HTMLElement;
  private elPredictCaption: HTMLElement;
  private elPredictValue: HTMLElement;
  private elSliderPredict: HTMLInputElement;
  private elBtnHelper: HTMLButtonElement;
  private elBtnPour: HTMLButtonElement;

  // Explorer dock elements
  private elExplorerInsightCopy: HTMLElement;
  private elExplorerGrossValue: HTMLElement;
  private elSliderExplorer: HTMLInputElement;
  private elBtnExpDeduct: HTMLButtonElement;

  // Result & Victory elements
  private elResEyebrow: HTMLElement;
  private elResStars: HTMLElement;
  private elResPredicted: HTMLElement;
  private elResActual: HTMLElement;
  private elResMythNote: HTMLElement;
  private elBtnNextPuzzle: HTMLButtonElement;
  private elVicScore: HTMLElement;
  private elVicStars: HTMLElement;
  private elVicSummary: HTMLElement;

  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.renderer = new HydraulicsRenderer(this.canvas);
    this.sound = new SoundController(false);

    this.elHudLayer = document.getElementById('hud-layer')!;
    this.elTopHud = document.getElementById('top-hud')!;
    this.elBottomDock = document.getElementById('bottom-dock')!;
    this.elTitleOverlay = document.getElementById('title-overlay')!;
    this.elResultOverlay = document.getElementById('result-overlay')!;
    this.elVictoryOverlay = document.getElementById('victory-overlay')!;
    this.elDockPuzzle = document.getElementById('dock-puzzle')!;
    this.elDockExplorer = document.getElementById('dock-explorer')!;
    this.elBtnModePuzzle = document.getElementById('btn-mode-puzzle') as HTMLButtonElement;
    this.elBtnModeExplorer = document.getElementById('btn-mode-explorer') as HTMLButtonElement;
    this.elBtnMute = document.getElementById('btn-mute') as HTMLButtonElement;
    this.elLblPuzzleCount = document.getElementById('lbl-puzzle-count')!;
    this.elLblScore = document.getElementById('lbl-score')!;

    this.elValGross = document.getElementById('val-gross')!;
    this.elValDeduction = document.getElementById('val-deduction')!;
    this.elValTaxable = document.getElementById('val-taxable')!;
    this.elValTax = document.getElementById('val-tax')!;
    this.elValTakeHome = document.getElementById('val-takehome')!;
    this.elValMarginal = document.getElementById('val-marginal')!;
    this.elValEffective = document.getElementById('val-effective')!;

    this.elPuzzleTag = document.getElementById('puzzle-tag')!;
    this.elPuzzleCopy = document.getElementById('puzzle-copy')!;
    this.elBonusAlert = document.getElementById('bonus-alert')!;
    this.elBonusAlertText = document.getElementById('bonus-alert-text')!;
    this.elBonusTimer = document.getElementById('bonus-timer')!;
    this.elPredictCaption = document.getElementById('predict-caption')!;
    this.elPredictValue = document.getElementById('predict-value')!;
    this.elSliderPredict = document.getElementById('slider-predict') as HTMLInputElement;
    this.elBtnHelper = document.getElementById('btn-helper') as HTMLButtonElement;
    this.elBtnPour = document.getElementById('btn-pour') as HTMLButtonElement;

    this.elExplorerInsightCopy = document.getElementById('explorer-insight-copy')!;
    this.elExplorerGrossValue = document.getElementById('explorer-gross-value')!;
    this.elSliderExplorer = document.getElementById('slider-explorer') as HTMLInputElement;
    this.elBtnExpDeduct = document.getElementById('btn-exp-deduct') as HTMLButtonElement;

    this.elResEyebrow = document.getElementById('res-eyebrow')!;
    this.elResStars = document.getElementById('res-stars')!;
    this.elResPredicted = document.getElementById('res-predicted')!;
    this.elResActual = document.getElementById('res-actual')!;
    this.elResMythNote = document.getElementById('res-myth-note')!;
    this.elBtnNextPuzzle = document.getElementById('btn-next-puzzle') as HTMLButtonElement;

    this.elVicScore = document.getElementById('vic-score')!;
    this.elVicStars = document.getElementById('vic-stars')!;
    this.elVicSummary = document.getElementById('vic-summary')!;

    this.boundResize = () => this.renderer.resize();
    this.boundKeyDown = (e: KeyboardEvent) => this.handleKeyDown(e);

    this.bindEvents();
    this.exposeWindowHandle();
    void this.bootstrap();
  }

  private async bootstrap(): Promise<void> {
    await this.sound.init();
    const saved = await loadState<SavedProgress>(STORAGE_KEY, {
      bestScore: 0,
      puzzlesSolved: 0,
      muted: false,
    });
    this.bestScore = saved.bestScore ?? 0;
    this.updateMuteLabel();
    this.syncHud();
    this.startLoop();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);

    // Title buttons
    document.getElementById('btn-start-puzzles')!.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUiClick();
      this.startPuzzleRun();
    });

    document.getElementById('btn-start-explorer')!.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUiClick();
      this.switchMode('explorer');
      this.screen = 'playing';
      this.elTitleOverlay.classList.add('hidden');
      this.syncHud();
    });

    // Mode toggle pills
    this.elBtnModePuzzle.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUiClick();
      if (this.screen === 'title') {
        this.startPuzzleRun();
      } else {
        this.switchMode('puzzle');
      }
    });

    this.elBtnModeExplorer.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUiClick();
      if (this.screen === 'title') {
        this.screen = 'playing';
        this.elTitleOverlay.classList.add('hidden');
      }
      this.switchMode('explorer');
    });

    // Mute
    this.elBtnMute.addEventListener('click', () => {
      this.sound.toggleMute();
      this.updateMuteLabel();
      this.persistProgress();
    });

    // Prediction slider & nudge buttons
    this.elSliderPredict.addEventListener('input', () => {
      this.sound.unlockAndStartBgm();
      this.setPrediction(Number(this.elSliderPredict.value));
    });

    document.getElementById('btn-pred-minus')!.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUiClick();
      this.setPrediction(this.predictedTakeHome - 500);
    });

    document.getElementById('btn-pred-plus')!.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUiClick();
      this.setPrediction(this.predictedTakeHome + 500);
    });

    // Deduction Helper toggle
    this.elBtnHelper.addEventListener('click', () => {
      if (!this.deductionHelperUnlocked || this.phase !== 'predicting') return;
      this.sound.unlockAndStartBgm();
      this.deductionHelperActive = !this.deductionHelperActive;
      if (this.deductionHelperActive) {
        this.sound.playHelperActivate();
        this.renderer.triggerCascadeRipple('#34d399');
        this.renderer.spawnCallout('+$4,000 PRE-TAX SHIELD!', 0.22, 0.25, '#5eead4');
      } else {
        this.sound.playUiClick();
      }
      this.syncHud();
    });

    // Pour & Test CTA
    this.elBtnPour.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.triggerPour();
    });

    // Explorer slider & presets
    this.elSliderExplorer.addEventListener('input', () => {
      this.sound.unlockAndStartBgm();
      this.setExplorerGross(Number(this.elSliderExplorer.value));
    });

    document.getElementById('btn-exp-minus')!.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUiClick();
      this.setExplorerGross(this.explorerGross - 2000);
    });

    document.getElementById('btn-exp-plus')!.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sound.playUiClick();
      this.setExplorerGross(this.explorerGross + 2000);
    });

    document.querySelectorAll<HTMLButtonElement>('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUiClick();
        const val = Number(btn.dataset.gross ?? 65000);
        this.setExplorerGross(val);
      });
    });

    this.elBtnExpDeduct.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      if (this.explorerBonusDeduction === 0) {
        this.explorerBonusDeduction = 5000;
        this.sound.playHelperActivate();
        this.renderer.triggerCascadeRipple('#34d399');
      } else if (this.explorerBonusDeduction === 5000) {
        this.explorerBonusDeduction = 10000;
        this.sound.playHelperActivate();
        this.renderer.triggerCascadeRipple('#34d399');
      } else {
        this.explorerBonusDeduction = 0;
        this.sound.playUiClick();
      }
      this.syncHud();
    });

    // Result modal buttons
    document.getElementById('btn-retry-puzzle')!.addEventListener('click', () => {
      this.sound.playUiClick();
      this.elResultOverlay.classList.add('hidden');
      this.loadPuzzle(this.puzzleIndex);
    });

    this.elBtnNextPuzzle.addEventListener('click', () => {
      this.sound.playUiClick();
      this.elResultOverlay.classList.add('hidden');
      if (this.puzzleIndex + 1 < RAISE_PUZZLES.length) {
        this.loadPuzzle(this.puzzleIndex + 1);
      } else {
        this.showVictory();
      }
    });

    // Victory modal buttons
    document.getElementById('btn-play-again')!.addEventListener('click', () => {
      this.sound.playUiClick();
      this.elVictoryOverlay.classList.add('hidden');
      this.startPuzzleRun();
    });

    document.getElementById('btn-go-explorer')!.addEventListener('click', () => {
      this.sound.playUiClick();
      this.elVictoryOverlay.classList.add('hidden');
      this.screen = 'playing';
      this.switchMode('explorer');
    });
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'm' || e.key === 'M') {
      this.sound.toggleMute();
      this.updateMuteLabel();
      return;
    }

    if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      this.sound.unlockAndStartBgm();
      this.startPuzzleRun();
      return;
    }

    if (this.screen !== 'playing') return;

    if (this.mode === 'puzzle') {
      if (this.phase === 'predicting') {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          this.setPrediction(this.predictedTakeHome - 500);
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          this.setPrediction(this.predictedTakeHome + 500);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.triggerPour();
        }
      } else if (this.phase === 'result' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.elBtnNextPuzzle.click();
      }
    } else {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        this.setExplorerGross(this.explorerGross - 2000);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        this.setExplorerGross(this.explorerGross + 2000);
      }
    }
  }

  private pollGamepad(dt: number): void {
    if (this.gamepadCooldown > 0) {
      this.gamepadCooldown -= dt;
      return;
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (!pad) return;

    const axisX = pad.axes[0] ?? 0;
    const dpadLeft = pad.buttons[14]?.pressed;
    const dpadRight = pad.buttons[15]?.pressed;
    const btnA = pad.buttons[0]?.pressed;

    if (this.screen === 'title' && btnA) {
      this.sound.unlockAndStartBgm();
      this.startPuzzleRun();
      this.gamepadCooldown = 0.35;
      return;
    }

    if (this.screen !== 'playing') return;

    if (axisX < -0.45 || dpadLeft) {
      if (this.mode === 'puzzle' && this.phase === 'predicting') {
        this.setPrediction(this.predictedTakeHome - 500);
      } else if (this.mode === 'explorer') {
        this.setExplorerGross(this.explorerGross - 2000);
      }
      this.gamepadCooldown = 0.08;
    } else if (axisX > 0.45 || dpadRight) {
      if (this.mode === 'puzzle' && this.phase === 'predicting') {
        this.setPrediction(this.predictedTakeHome + 500);
      } else if (this.mode === 'explorer') {
        this.setExplorerGross(this.explorerGross + 2000);
      }
      this.gamepadCooldown = 0.08;
    } else if (btnA) {
      if (this.mode === 'puzzle' && this.phase === 'predicting') {
        this.triggerPour();
      } else if (this.mode === 'puzzle' && this.phase === 'result') {
        this.elBtnNextPuzzle.click();
      }
      this.gamepadCooldown = 0.35;
    }
  }

  public startPuzzleRun(): void {
    this.screen = 'playing';
    this.mode = 'puzzle';
    this.score = 0;
    this.totalStars = 0;
    this.deductionHelperUnlocked = false;
    this.deductionHelperActive = false;
    this.elTitleOverlay.classList.add('hidden');
    this.elResultOverlay.classList.add('hidden');
    this.elVictoryOverlay.classList.add('hidden');
    this.loadPuzzle(0);
  }

  private switchMode(newMode: GameMode): void {
    this.mode = newMode;
    this.elResultOverlay.classList.add('hidden');
    this.elVictoryOverlay.classList.add('hidden');
    if (newMode === 'puzzle') {
      this.loadPuzzle(this.puzzleIndex);
    } else {
      this.targetGross = this.explorerGross;
      this.displayedGross = this.explorerGross;
      this.syncHud();
    }
  }

  private loadPuzzle(index: number): void {
    this.puzzleIndex = Math.max(0, Math.min(RAISE_PUZZLES.length - 1, index));
    const puzzle = RAISE_PUZZLES[this.puzzleIndex];
    this.phase = 'predicting';
    this.deductionHelperActive = false;
    this.surpriseBonusDropped = false;
    this.surpriseBonusElapsed = 0;
    this.surpriseBonusCountdown = puzzle.surpriseBonus?.adjustWindowSec ?? 0;
    this.bonusDropFlash = 0;
    this.bonusDropLabel = '';

    // Show baseline old salary in the hydraulic tanks while predicting!
    this.targetGross = puzzle.oldGross;
    this.displayedGross = puzzle.oldGross;
    const oldBreakdown = calculateTaxBreakdown(puzzle.oldGross, 0);
    this.lastActiveTierIndex = oldBreakdown.activeTierIndex;
    this.renderer.snapFills(oldBreakdown);

    // Configure prediction slider range around old & new take-home
    const maxGrossPossible = puzzle.newGross + (puzzle.surpriseBonus?.amount ?? 0);
    const minSlider = Math.max(10000, Math.floor((oldBreakdown.takeHomePay - 6000) / 500) * 500);
    const maxSlider = Math.ceil((maxGrossPossible * 0.96) / 500) * 500;
    this.elSliderPredict.min = String(minSlider);
    this.elSliderPredict.max = String(maxSlider);

    // Start prediction at old take-home so player slides it UPWARD
    const startPred = Math.round(oldBreakdown.takeHomePay / 250) * 250;
    this.predictedTakeHome = startPred;
    this.elSliderPredict.value = String(startPred);

    this.syncHud();
  }

  private getCurrentPuzzleEffectiveGross(): number {
    const puzzle = RAISE_PUZZLES[this.puzzleIndex];
    return puzzle.newGross + (this.surpriseBonusDropped && puzzle.surpriseBonus ? puzzle.surpriseBonus.amount : 0);
  }

  private getCurrentBonusDeduction(): number {
    if (this.mode === 'explorer') return this.explorerBonusDeduction;
    return this.deductionHelperActive ? HELPER_DEDUCTION_BOOST : 0;
  }

  public setPrediction(amount: number): void {
    const min = Number(this.elSliderPredict.min);
    const max = Number(this.elSliderPredict.max);
    this.predictedTakeHome = Math.max(min, Math.min(max, Math.round(amount / 250) * 250));
    this.elSliderPredict.value = String(this.predictedTakeHome);
    this.elPredictValue.textContent = formatCurrency(this.predictedTakeHome);
  }

  public setExplorerGross(amount: number): void {
    const clamped = Math.max(0, Math.min(MAX_GROSS_INCOME, Math.round(amount / 500) * 500));
    this.explorerGross = clamped;
    this.targetGross = clamped;
    this.elSliderExplorer.value = String(clamped);

    const prevTier = this.lastActiveTierIndex;
    const bd = calculateTaxBreakdown(clamped, this.explorerBonusDeduction);
    if (bd.activeTierIndex > prevTier) {
      this.sound.playBracketChime(bd.activeTierIndex);
      this.renderer.flashTier(bd.activeTierIndex);
      this.renderer.spawnCallout(
        `Entered ${Math.round(bd.marginalRate * 100)}% Bracket (Overflow Only!)`,
        0.5,
        0.2,
        '#fbbf24',
      );
    } else {
      this.sound.playPourBubble(bd.tiers[bd.activeTierIndex]?.fillRatio ?? 0.5, bd.activeTierIndex);
    }
    this.lastActiveTierIndex = bd.activeTierIndex;
    this.syncHud();
  }

  public triggerPour(): void {
    if (this.mode !== 'puzzle' || this.phase !== 'predicting') return;
    this.sound.playUiClick();
    this.phase = 'pouring';
    this.targetGross = this.getCurrentPuzzleEffectiveGross();
    this.elBtnPour.disabled = true;
    this.syncHud();
  }

  private finishPourAndEvaluate(): void {
    this.phase = 'result';
    const puzzle = RAISE_PUZZLES[this.puzzleIndex];
    const finalGross = this.getCurrentPuzzleEffectiveGross();
    const actualBreakdown = calculateTaxBreakdown(finalGross, this.getCurrentBonusDeduction());
    const oldBreakdown = calculateTaxBreakdown(puzzle.oldGross, 0);

    const outcome = evaluatePrediction(
      this.predictedTakeHome,
      actualBreakdown.takeHomePay,
      puzzle.id,
      this.deductionHelperActive,
    );

    if (outcome.solved) {
      this.score += outcome.pointsEarned;
      this.totalStars += outcome.stars;
      this.deductionHelperUnlocked = true;
      this.sound.playPuzzleWin();
      this.sound.playRippleWhoosh();
      this.renderer.triggerCascadeRipple('#2dd4bf');
      this.renderer.spawnCallout('DEDUCTION HELPER UNLOCKED!', 0.5, 0.24, '#5eead4');
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
      }
      this.persistProgress();
    } else {
      this.sound.playPuzzleMiss();
    }

    const raiseGain = Math.round(actualBreakdown.takeHomePay - oldBreakdown.takeHomePay);
    this.elResEyebrow.textContent = outcome.solved
      ? `PUZZLE ${puzzle.id} SOLVED · +${outcome.pointsEarned} PTS`
      : `OFF BY ${formatCurrency(outcome.diff)} — TRY AGAIN!`;
    this.elResStars.textContent =
      outcome.stars === 3
        ? '★★★'
        : outcome.stars === 2
          ? '★★☆'
          : outcome.stars === 1
            ? '★☆☆'
            : '☆☆☆';
    this.elResPredicted.textContent = formatCurrency(outcome.predictedTakeHome);
    this.elResActual.textContent = formatCurrency(outcome.actualTakeHome);
    this.elResMythNote.textContent =
      `Take-home pay rose by +${formatCurrency(raiseGain)}! ${puzzle.mythNote}` +
      (outcome.solved && this.puzzleIndex + 1 < RAISE_PUZZLES.length
        ? ' Deduction Helper (+$4k shield) is ready for the next puzzle!'
        : '');

    this.elBtnNextPuzzle.classList.toggle('hidden', !outcome.solved);
    this.elBtnNextPuzzle.textContent =
      this.puzzleIndex + 1 < RAISE_PUZZLES.length ? 'Next Puzzle' : 'View Results';
    this.elResultOverlay.classList.remove('hidden');
    this.syncHud();
  }

  private showVictory(): void {
    this.screen = 'gameover';
    this.elVicScore.textContent = `${this.score} PTS`;
    this.elVicStars.textContent = `${this.totalStars} / ${RAISE_PUZZLES.length * 3}`;
    this.elVicSummary.textContent = `You busted the tax-bracket cliff myth across all ${RAISE_PUZZLES.length} raise cascades! Best Score: ${this.bestScore} PTS.`;
    this.elVictoryOverlay.classList.remove('hidden');
    this.syncHud();
  }

  private persistProgress(): void {
    void saveState<SavedProgress>(STORAGE_KEY, {
      bestScore: this.bestScore,
      puzzlesSolved: Math.min(RAISE_PUZZLES.length, this.puzzleIndex + 1),
      muted: this.sound.isMuted(),
    });
  }

  private updateMuteLabel(): void {
    this.elBtnMute.textContent = this.sound.isMuted() ? 'MUTE' : 'SFX';
  }

  private syncHud(): void {
    const modalOpen =
      !this.elTitleOverlay.classList.contains('hidden') ||
      !this.elResultOverlay.classList.contains('hidden') ||
      !this.elVictoryOverlay.classList.contains('hidden');
    this.elHudLayer.classList.toggle('hidden', modalOpen);

    // Mode buttons & dock visibility
    this.elBtnModePuzzle.classList.toggle('active', this.mode === 'puzzle');
    this.elBtnModeExplorer.classList.toggle('active', this.mode === 'explorer');
    this.elDockPuzzle.classList.toggle('hidden', this.mode !== 'puzzle');
    this.elDockExplorer.classList.toggle('hidden', this.mode !== 'explorer');

    // Progress pill
    if (this.mode === 'puzzle') {
      this.elLblPuzzleCount.textContent = `PUZZLE ${this.puzzleIndex + 1}/${RAISE_PUZZLES.length}`;
      this.elLblScore.textContent = `${this.score} PTS`;
    } else {
      this.elLblPuzzleCount.textContent = 'FREE EXPLORER';
      this.elLblScore.textContent = `BEST ${this.bestScore}`;
    }

    // Live telemetry from currently displayed hydraulic level
    const bd = calculateTaxBreakdown(this.displayedGross, this.getCurrentBonusDeduction());
    this.elValGross.textContent = formatCurrency(bd.grossIncome);
    this.elValDeduction.textContent = formatCurrency(bd.totalDeduction);
    this.elValTaxable.textContent = formatCurrency(bd.taxableIncome);
    this.elValTax.textContent = formatCurrency(bd.totalTax);
    this.elValTakeHome.textContent = formatCurrency(bd.takeHomePay);
    this.elValMarginal.textContent = `${Math.round(bd.marginalRate * 100)}%`;
    this.elValEffective.textContent = formatPercent(bd.effectiveRate, 1);

    if (this.mode === 'puzzle') {
      const puzzle = RAISE_PUZZLES[this.puzzleIndex];
      const oldBd = calculateTaxBreakdown(puzzle.oldGross, 0);
      const effGross = this.getCurrentPuzzleEffectiveGross();

      this.elPuzzleTag.textContent = `PUZZLE ${puzzle.id} · ${puzzle.character}`;
      this.elPuzzleCopy.textContent = this.surpriseBonusDropped && puzzle.surpriseBonus
        ? `${puzzle.oldGross / 1000}k → ${formatCompactCurrency(effGross)} (with ${puzzle.surpriseBonus.title})! Adjust & pour!`
        : puzzle.prompt;

      this.elPredictCaption.textContent = `Predict New Take-Home (Old: ${formatCurrency(oldBd.takeHomePay)} · Target Gross: ${formatCurrency(effGross)})`;
      this.elPredictValue.textContent = formatCurrency(this.predictedTakeHome);
      this.elBtnPour.disabled = this.phase !== 'predicting';
      this.elBtnPour.textContent = this.phase === 'pouring' ? 'Pouring...' : 'Pour & Test';

      // Bonus alert pill
      if (this.surpriseBonusDropped && puzzle.surpriseBonus && this.phase === 'predicting') {
        this.elBonusAlert.classList.add('visible');
        this.elBonusAlertText.textContent = `SURPRISE ${puzzle.surpriseBonus.title}`;
        this.elBonusTimer.textContent = `${Math.ceil(this.surpriseBonusCountdown)}s`;
      } else {
        this.elBonusAlert.classList.remove('visible');
      }

      // Deduction Helper button
      if (this.deductionHelperUnlocked) {
        this.elBtnHelper.classList.remove('hidden');
        this.elBtnHelper.classList.toggle('helper-active', this.deductionHelperActive);
        this.elBtnHelper.classList.toggle('helper-ready', !this.deductionHelperActive);
        this.elBtnHelper.textContent = this.deductionHelperActive
          ? 'Helper Active (+$4k)'
          : 'Use Deduction Helper (+$4k)';
      } else {
        this.elBtnHelper.classList.add('hidden');
      }
    } else {
      this.elExplorerGrossValue.textContent = formatCurrency(this.explorerGross);
      this.elSliderExplorer.value = String(this.explorerGross);
      const nextKeep = Math.round(1000 * (1 - bd.marginalRate));
      this.elExplorerInsightCopy.textContent = `At ${formatCurrency(bd.grossIncome)} gross (${Math.round(bd.marginalRate * 100)}% marginal), your next +$1,000 raise adds +${formatCurrency(nextKeep)} to Take-Home!`;
      this.elBtnExpDeduct.textContent =
        this.explorerBonusDeduction > 0
          ? `401(k)/HSA Boost: +${formatCompactCurrency(this.explorerBonusDeduction)}`
          : '401(k)/HSA Boost: OFF';
      this.elBtnExpDeduct.classList.toggle('helper-active', this.explorerBonusDeduction > 0);
    }
  }

  private getStageBounds(): StageBounds {
    if (this.elHudLayer.classList.contains('hidden')) {
      return {
        top: 28,
        bottom: window.innerHeight - 24,
        left: 20,
        right: window.innerWidth - 20,
      };
    }
    const topRect = this.elTopHud.getBoundingClientRect();
    const bottomRect = this.elBottomDock.getBoundingClientRect();
    return {
      top: topRect.bottom + 12,
      bottom: bottomRect.top - 10,
      left: 14,
      right: window.innerWidth - 14,
    };
  }

  public step(dt: number): void {
    const clampedDt = Math.min(dt, 0.1);
    this.pollGamepad(clampedDt);

    if (this.bonusDropFlash > 0) {
      this.bonusDropFlash = Math.max(0, this.bonusDropFlash - clampedDt * 0.7);
    }

    if (this.screen === 'title') {
      // Gently animate live hydraulic cascade behind title screen
      this.titleDemoTime += clampedDt;
      const demoGross = 88000 + Math.sin(this.titleDemoTime * 0.55) * 62000;
      this.displayedGross = demoGross;
      this.targetGross = demoGross;
    } else if (this.screen === 'playing') {
      if (this.mode === 'puzzle') {
        const puzzle = RAISE_PUZZLES[this.puzzleIndex];

        // Mid-puzzle Surprise Bonus Drop
        if (this.phase === 'predicting' && puzzle.surpriseBonus) {
          if (!this.surpriseBonusDropped) {
            this.surpriseBonusElapsed += clampedDt;
            if (this.surpriseBonusElapsed >= puzzle.surpriseBonus.triggerDelaySec) {
              this.surpriseBonusDropped = true;
              this.surpriseBonusCountdown = puzzle.surpriseBonus.adjustWindowSec;
              this.bonusDropFlash = 1.0;
              this.bonusDropLabel = puzzle.surpriseBonus.title;
              this.sound.playBonusDrop();
              this.renderer.spawnCallout(
                `SURPRISE ${puzzle.surpriseBonus.title}`,
                0.5,
                0.22,
                '#fbbf24',
              );
              this.syncHud();
            }
          } else {
            this.surpriseBonusCountdown = Math.max(0, this.surpriseBonusCountdown - clampedDt);
            this.elBonusTimer.textContent = `${Math.ceil(this.surpriseBonusCountdown)}s`;
            if (this.surpriseBonusCountdown <= 0) {
              this.triggerPour();
            }
          }
        }

        // Animated Pouring Phase
        if (this.phase === 'pouring') {
          const speed = Math.max(18000, (this.targetGross - puzzle.oldGross) * 0.85);
          const prevGross = this.displayedGross;
          this.displayedGross = Math.min(this.targetGross, this.displayedGross + speed * clampedDt);

          const prevBd = calculateTaxBreakdown(prevGross, this.getCurrentBonusDeduction());
          const curBd = calculateTaxBreakdown(this.displayedGross, this.getCurrentBonusDeduction());

          if (curBd.activeTierIndex > prevBd.activeTierIndex) {
            this.sound.playBracketChime(curBd.activeTierIndex);
            this.renderer.flashTier(curBd.activeTierIndex);
            this.renderer.spawnCallout(
              `Overflow → ${Math.round(curBd.marginalRate * 100)}% Tank`,
              0.52,
              0.24,
              '#fbbf24',
            );
          } else {
            this.sound.playPourBubble(
              curBd.tiers[curBd.activeTierIndex]?.fillRatio ?? 0.5,
              curBd.activeTierIndex,
            );
          }

          this.syncHud();

          if (this.displayedGross >= this.targetGross - 1) {
            this.displayedGross = this.targetGross;
            this.finishPourAndEvaluate();
          }
        }
      } else {
        // Explorer smooth hydraulic catch-up
        const diff = this.targetGross - this.displayedGross;
        if (Math.abs(diff) > 10) {
          this.displayedGross += diff * Math.min(1, clampedDt * 12);
          this.syncHud();
        } else {
          this.displayedGross = this.targetGross;
        }
      }
    }

    const breakdown: TaxBreakdown = calculateTaxBreakdown(
      this.displayedGross,
      this.getCurrentBonusDeduction(),
    );
    const baselineBreakdown =
      this.mode === 'puzzle' && this.screen === 'playing'
        ? calculateTaxBreakdown(RAISE_PUZZLES[this.puzzleIndex].oldGross, 0)
        : null;

    const renderState = {
      breakdown,
      baselineBreakdown,
      mode: this.mode,
      isPouring: this.phase === 'pouring' || this.screen === 'title',
      helperActive: this.deductionHelperActive || this.explorerBonusDeduction > 0,
      bonusDropFlash: this.bonusDropFlash,
      bonusDropLabel: this.bonusDropLabel,
    };

    this.renderer.step(clampedDt, renderState);
    this.renderer.render(renderState, this.getStageBounds());
  }

  private startLoop(): void {
    this.lastFrameMs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;
      if (!this.paused) {
        this.step(dt);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private getSnapshot(): GameStateSnapshot {
    const bd = calculateTaxBreakdown(this.displayedGross, this.getCurrentBonusDeduction());
    const targetBd = calculateTaxBreakdown(
      this.mode === 'puzzle' ? this.getCurrentPuzzleEffectiveGross() : this.explorerGross,
      this.getCurrentBonusDeduction(),
    );
    return {
      screen: this.screen,
      mode: this.mode,
      phase: this.phase,
      score: this.score,
      lives: 3,
      puzzleIndex: this.puzzleIndex,
      totalPuzzles: RAISE_PUZZLES.length,
      grossIncome: this.mode === 'puzzle' ? this.getCurrentPuzzleEffectiveGross() : this.explorerGross,
      displayedGross: Math.round(this.displayedGross),
      predictedTakeHome: this.predictedTakeHome,
      actualTakeHome: Math.round(targetBd.takeHomePay),
      marginalRate: bd.marginalRate,
      effectiveRate: bd.effectiveRate,
      deductionHelperUnlocked: this.deductionHelperUnlocked,
      deductionHelperActive: this.deductionHelperActive,
      surpriseBonusDropped: this.surpriseBonusDropped,
      player: {
        x: Math.round(this.displayedGross),
        y: Math.round(bd.takeHomePay),
        stars: this.totalStars,
      },
    };
  }

  private exposeWindowHandle(): void {
    const self = this;
    window.game = {
      get state(): GameStateSnapshot {
        return self.getSnapshot();
      },
      sim(seconds: number): void {
        const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.step(dt);
        }
      },
      pause(): void {
        self.paused = true;
      },
      resume(): void {
        self.paused = false;
      },
      startPuzzles(): void {
        self.startPuzzleRun();
      },
      startExplorer(): void {
        self.screen = 'playing';
        self.elTitleOverlay.classList.add('hidden');
        self.switchMode('explorer');
      },
      setGross(amount: number): void {
        self.setExplorerGross(amount);
      },
      setPrediction(amount: number): void {
        self.setPrediction(amount);
      },
      triggerPour(): void {
        self.triggerPour();
      },
    };
  }

  public dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    this.sound.dispose();
  }
}

async function boot(): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Fallback safely if fonts API rejects
    }
  }
  new TaxBracketCascadeApp();
}

void boot();
