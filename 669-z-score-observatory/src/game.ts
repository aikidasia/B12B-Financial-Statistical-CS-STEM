import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';
import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { BENCHMARK_CASES } from './cases';
import { CurveCanvas } from './curveCanvas';
import {
  arraysEqualSorted,
  computeStandingPercentile,
  computeZScore,
  formatOrdinalPercentile,
  formatZ,
  sumShadedPercent,
} from './math';
import type {
  BenchmarkCase,
  CasePhase,
  ContenderProgress,
  GameScreen,
  GameStateSnapshot,
  SaveData,
} from './types';

const SAVE_KEY = 'zscore_observatory_v1';

const DEFAULT_SAVE: SaveData = {
  bestScore: 0,
  bestAccuracy: 0,
  shiftsCompleted: 0,
};

export class ZScoreObservatoryGame {
  private curveCanvas: CurveCanvas;
  private audio: AudioManager;
  private audioLoaded = false;
  private bgmStarted = false;

  private screen: GameScreen = 'title';
  private phase: CasePhase = 'standardize';
  private paused = false;

  private caseIndex = 0;
  private score = 0;
  private streak = 0;
  private bestStreak = 0;
  private totalChecks = 0;
  private correctChecks = 0;
  private outliersFound = 0;
  private saveData: SaveData = { ...DEFAULT_SAVE };

  private progress: ContenderProgress[] = [];
  private selectedContenderIndex = 0;
  private shadedBands: number[] = [];
  private rankedOrder: string[] = [];
  private feedbackMessage = '';
  private feedbackType: 'neutral' | 'success' | 'error' | 'outlier' = 'neutral';
  private lastCaseBonus = 0;
  private isCoarsePointer = false;
  private lastTickZ = 999;

  // DOM Elements
  private elTitleOverlay!: HTMLElement;
  private elHudShell!: HTMLElement;
  private elSummaryOverlay!: HTMLElement;
  private elRefModal!: HTMLElement;
  private elCurveStage!: HTMLElement;
  private elCasePill!: HTMLElement;
  private elCaseTitle!: HTMLElement;
  private elScoreVal!: HTMLElement;
  private elStreakVal!: HTMLElement;
  private elAccVal!: HTMLElement;
  private elMuteBtn!: HTMLButtonElement;
  private elStepStandardize!: HTMLElement;
  private elStepShade!: HTMLElement;
  private elStepRank!: HTMLElement;
  private elContenderList!: HTMLElement;
  private elDirectionBadge!: HTMLElement;
  private elCaseBriefing!: HTMLElement;
  private elActionBar!: HTMLElement;
  private elFeedbackBanner!: HTMLElement;
  private elTitleBest!: HTMLElement;

  // Summary elements
  private elSumScore!: HTMLElement;
  private elSumAccuracy!: HTMLElement;
  private elSumOutliers!: HTMLElement;
  private elSumStreak!: HTMLElement;
  private elSumRank!: HTMLElement;
  private elSumBest!: HTMLElement;

  constructor(canvas: HTMLCanvasElement) {
    this.isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;

    this.audio = createAudio({
      bgmVolume: 0.28,
      sfxVolume: 0.65,
      muteStorageKey: 'zscore_observatory_muted',
      defaultSfxMinGapMs: 35,
    });

    this.curveCanvas = new CurveCanvas(canvas, {
      onScrubZ: (z) => this.handleCurveScrub(z),
      onToggleBand: (bandIndex) => this.handleToggleBand(bandIndex),
    });

    this.bindDom();
    this.curveCanvas.setStageElement(this.elCurveStage);
    this.loadSavedData();
    this.preloadAudio();
    this.setupCase(0);
    this.syncUi();
  }

  public getSnapshot(): GameStateSnapshot {
    const activeProg = this.progress[this.selectedContenderIndex];
    return {
      screen: this.screen,
      score: this.score,
      lives: 3,
      streak: this.streak,
      accuracy: this.getAccuracyPercent(),
      caseIndex: this.caseIndex,
      totalCases: BENCHMARK_CASES.length,
      phase: this.phase,
      player: {
        selectedContenderIndex: this.selectedContenderIndex,
        activeZ: activeProg ? activeProg.currentZ : 0,
        shadedBands: [...this.shadedBands],
        rankedOrder: [...this.rankedOrder],
      },
    };
  }

  public pause(): void {
    this.paused = true;
  }

  public resume(): void {
    this.paused = false;
  }

  public resize(): void {
    this.curveCanvas.resize();
  }

  public update(dt: number): void {
    if (this.paused) return;
    this.curveCanvas.setState({
      screen: this.screen,
      phase: this.phase,
      contenders: this.currentCase.contenders,
      progress: this.progress,
      selectedIndex: this.selectedContenderIndex,
      shadedBands: this.shadedBands,
      direction: this.currentCase.direction,
    });
    this.curveCanvas.update(dt);
  }

  public render(): void {
    this.curveCanvas.render();
  }

  private get currentCase(): BenchmarkCase {
    return BENCHMARK_CASES[this.caseIndex] || BENCHMARK_CASES[0];
  }

  private getAccuracyPercent(): number {
    if (this.totalChecks === 0) return 100;
    return Math.round((this.correctChecks / this.totalChecks) * 100);
  }

  private async loadSavedData(): Promise<void> {
    this.saveData = await loadState<SaveData>(SAVE_KEY, { ...DEFAULT_SAVE });
    this.updateTitleBest();
  }

  private async preloadAudio(): Promise<void> {
    try {
      await this.audio.load({
        bgm: 'assets/audio/observatory_bgm.mp3',
        click: 'assets/audio/click.wav',
        tick: 'assets/audio/tick.wav',
        band: 'assets/audio/band.wav',
        lock: 'assets/audio/lock.wav',
        error: 'assets/audio/error.wav',
        outlier: 'assets/audio/outlier.wav',
        case_complete: 'assets/audio/case_complete.wav',
        shift_complete: 'assets/audio/shift_complete.wav',
      });
      this.audioLoaded = true;
      if (this.screen === 'playing' && !this.bgmStarted) {
        this.startBgmIfReady();
      }
    } catch {
      // Audio failure must never block gameplay
    }
  }

  private unlockAndPlaySfx(key: string, opts?: { volume?: number; rate?: number }): void {
    this.audio.unlock();
    if (this.audioLoaded) {
      this.audio.playSfx(key, opts);
    }
  }

  private startBgmIfReady(): void {
    this.audio.unlock();
    if (this.audioLoaded && !this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.3, fadeMs: 900 });
    }
  }

  private bindDom(): void {
    const get = <T extends HTMLElement>(id: string): T => {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing required element #${id}`);
      return el as T;
    };

    this.elTitleOverlay = get('title-overlay');
    this.elHudShell = get('hud-shell');
    this.elSummaryOverlay = get('summary-overlay');
    this.elRefModal = get('reference-modal');
    this.elCurveStage = get('curve-stage');
    this.elCasePill = get('hud-case-pill');
    this.elCaseTitle = get('hud-case-title');
    this.elScoreVal = get('hud-score');
    this.elStreakVal = get('hud-streak');
    this.elAccVal = get('hud-accuracy');
    this.elMuteBtn = get<HTMLButtonElement>('btn-mute');
    this.elStepStandardize = get('step-standardize');
    this.elStepShade = get('step-shade');
    this.elStepRank = get('step-rank');
    this.elContenderList = get('contender-list');
    this.elDirectionBadge = get('direction-badge');
    this.elCaseBriefing = get('case-briefing');
    this.elActionBar = get('action-bar');
    this.elFeedbackBanner = get('feedback-banner');
    this.elTitleBest = get('title-best');

    this.elSumScore = get('sum-score');
    this.elSumAccuracy = get('sum-accuracy');
    this.elSumOutliers = get('sum-outliers');
    this.elSumStreak = get('sum-streak');
    this.elSumRank = get('sum-rank');
    this.elSumBest = get('sum-best');

    // Start button (title overlay)
    const startBtn = get<HTMLButtonElement>('btn-start');
    startBtn.addEventListener('click', () => this.startShift());

    // Replay button (summary overlay)
    const replayBtn = get<HTMLButtonElement>('btn-replay');
    replayBtn.addEventListener('click', () => this.startShift());

    // Reference modal toggle
    const refBtn = get<HTMLButtonElement>('btn-ref');
    const refCloseBtn = get<HTMLButtonElement>('btn-ref-close');
    refBtn.addEventListener('click', () => {
      this.unlockAndPlaySfx('click');
      this.toggleReferenceModal();
    });
    refCloseBtn.addEventListener('click', () => {
      this.unlockAndPlaySfx('click');
      this.toggleReferenceModal(false);
    });
    this.elRefModal.addEventListener('click', (e) => {
      if (e.target === this.elRefModal) {
        this.toggleReferenceModal(false);
      }
    });

    // Mute toggle
    this.elMuteBtn.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.toggleMute();
      this.updateMuteButton();
    });
    this.updateMuteButton();

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => this.handleKeyDown(e));
  }

  private updateMuteButton(): void {
    const muted = this.audio.isMuted();
    this.elMuteBtn.textContent = muted ? '🔇' : '🔊';
    this.elMuteBtn.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
    this.elMuteBtn.title = muted ? 'Unmute audio (M)' : 'Mute audio (M)';
  }

  private updateTitleBest(): void {
    if (this.saveData.bestScore > 0) {
      this.elTitleBest.textContent = `PERSONAL BEST: ${this.saveData.bestScore} PTS · ${this.saveData.bestAccuracy}% ACC`;
      this.elTitleBest.classList.remove('hidden');
    } else {
      this.elTitleBest.classList.add('hidden');
    }
  }

  private toggleReferenceModal(force?: boolean): void {
    const isOpen = !this.elRefModal.classList.contains('hidden');
    const next = force !== undefined ? force : !isOpen;
    this.elRefModal.classList.toggle('hidden', !next);
  }

  public startShift(): void {
    this.unlockAndPlaySfx('click');
    this.startBgmIfReady();
    this.screen = 'playing';
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.totalChecks = 0;
    this.correctChecks = 0;
    this.outliersFound = 0;
    this.setupCase(0);
    this.toggleReferenceModal(false);
    this.syncUi();
    // Ensure canvas measures the newly visible curve stage
    requestAnimationFrame(() => this.curveCanvas.resize());
  }

  private setupCase(index: number): void {
    this.caseIndex = index;
    this.phase = 'standardize';
    this.shadedBands = [];
    this.rankedOrder = [];
    this.selectedContenderIndex = 0;
    this.feedbackMessage = '';
    this.feedbackType = 'neutral';
    this.lastCaseBonus = 0;
    this.lastTickZ = 999;

    const c = this.currentCase;
    this.progress = c.contenders.map((contender) => {
      const targetZ = computeZScore(contender.rawScore, contender.mean, contender.sd);
      return {
        contenderId: contender.id,
        targetZ,
        currentZ: 0,
        locked: false,
        isOutlier: Math.abs(targetZ) >= 2.0,
        percentile: computeStandingPercentile(targetZ, c.direction),
        attempts: 0,
      };
    });
  }

  private handleCurveScrub(z: number): void {
    if (this.screen !== 'playing' || this.phase !== 'standardize') return;
    const prog = this.progress[this.selectedContenderIndex];
    if (!prog || prog.locked) return;

    if (Math.abs(z - prog.currentZ) >= 0.01) {
      prog.currentZ = z;
      if (Math.abs(z - this.lastTickZ) >= 0.15) {
        this.lastTickZ = z;
        this.unlockAndPlaySfx('tick', { volume: 0.35, rate: 0.9 + (z + 3.5) * 0.05 });
      }
      this.renderActionBar();
    }
  }

  private stepActiveZ(delta: number): void {
    if (this.screen !== 'playing' || this.phase !== 'standardize') return;
    const prog = this.progress[this.selectedContenderIndex];
    if (!prog || prog.locked) return;

    const next = Math.max(-3.5, Math.min(3.5, Math.round((prog.currentZ + delta) * 100) / 100));
    prog.currentZ = next;
    this.unlockAndPlaySfx('tick', { volume: 0.45, rate: 0.95 + (next + 3.5) * 0.04 });
    this.renderActionBar();
  }

  private setActiveZExact(val: number): void {
    if (this.screen !== 'playing' || this.phase !== 'standardize') return;
    const prog = this.progress[this.selectedContenderIndex];
    if (!prog || prog.locked) return;
    if (Number.isNaN(val)) return;
    prog.currentZ = Math.max(-3.5, Math.min(3.5, Math.round(val * 100) / 100));
    this.renderActionBar();
  }

  private lockActiveZ(): void {
    if (this.screen !== 'playing' || this.phase !== 'standardize') return;
    const prog = this.progress[this.selectedContenderIndex];
    const contender = this.currentCase.contenders[this.selectedContenderIndex];
    if (!prog || !contender || prog.locked) return;

    this.totalChecks++;
    prog.attempts++;

    if (Math.abs(prog.currentZ - prog.targetZ) <= 0.055) {
      // Correct!
      prog.currentZ = prog.targetZ;
      prog.locked = true;
      this.correctChecks++;
      this.streak++;
      if (this.streak > this.bestStreak) this.bestStreak = this.streak;

      const basePts = 100;
      const streakBonus = Math.min(50, (this.streak - 1) * 10);
      const outlierBonus = prog.isOutlier ? 60 : 0;
      const earned = basePts + streakBonus + outlierBonus;
      this.score += earned;

      if (prog.isOutlier) {
        this.outliersFound++;
        this.unlockAndPlaySfx('outlier', { volume: 0.78 });
        this.curveCanvas.triggerOutlierFlash(prog.targetZ, contender.color);
        this.setFeedback(
          `OUTLIER STANDARDIZED! ${contender.name} z = ${formatZ(prog.targetZ)} (${formatOrdinalPercentile(prog.percentile)}) · +${earned} pts`,
          'outlier'
        );
      } else {
        this.unlockAndPlaySfx('lock', { volume: 0.65 });
        this.curveCanvas.triggerLockSpark(prog.targetZ, contender.color);
        this.setFeedback(
          `${contender.name} locked at z = ${formatZ(prog.targetZ)} (${formatOrdinalPercentile(prog.percentile)}) · +${earned} pts`,
          'success'
        );
      }

      navigator.vibrate?.(prog.isOutlier ? [18, 25, 22] : 12);

      // Select next unlocked contender or advance to Empirical Rule shading
      const nextIdx = this.progress.findIndex((p) => !p.locked);
      if (nextIdx >= 0) {
        this.selectedContenderIndex = nextIdx;
      } else {
        this.phase = 'shade';
      }
      this.syncUi();
    } else {
      // Incorrect — give helpful math hint
      this.streak = 0;
      this.unlockAndPlaySfx('error', { volume: 0.55 });
      this.curveCanvas.triggerErrorPulse();
      const diff = Math.round((contender.rawScore - contender.mean) * 100) / 100;
      const diffStr = diff >= 0 ? `+${diff}` : `${diff}`;
      this.setFeedback(
        `Not quite (${formatZ(prog.currentZ)}). Hint: (x − μ) = ${diffStr}, now divide by σ = ${contender.sd}.`,
        'error'
      );
      this.syncUi();
    }
  }

  private handleToggleBand(bandIndex: number): void {
    if (this.screen !== 'playing' || this.phase !== 'shade') return;
    const pos = this.shadedBands.indexOf(bandIndex);
    if (pos >= 0) {
      this.shadedBands.splice(pos, 1);
    } else {
      this.shadedBands.push(bandIndex);
    }
    this.unlockAndPlaySfx('band', { volume: 0.45, rate: 0.88 + bandIndex * 0.04 });
    this.renderActionBar();
  }

  private verifyShading(): void {
    if (this.screen !== 'playing' || this.phase !== 'shade') return;
    const task = this.currentCase.empiricalTask;
    this.totalChecks++;

    if (arraysEqualSorted(this.shadedBands, task.targetBands)) {
      this.correctChecks++;
      this.streak++;
      if (this.streak > this.bestStreak) this.bestStreak = this.streak;
      const earned = 120 + Math.min(50, (this.streak - 1) * 10);
      this.score += earned;
      this.unlockAndPlaySfx('lock', { volume: 0.7 });
      this.curveCanvas.triggerLockSpark(0, '#38BDF8');
      this.setFeedback(
        `Empirical Rule region verified (${task.targetPercentLabel})! +${earned} pts — Now rank contenders.`,
        'success'
      );
      this.phase = 'rank';
      this.syncUi();
    } else {
      this.streak = 0;
      this.unlockAndPlaySfx('error', { volume: 0.55 });
      this.curveCanvas.triggerErrorPulse();
      this.setFeedback(
        `Shaded ${sumShadedPercent(this.shadedBands)}% instead of ${task.targetPercentLabel}. ${task.shortHint}`,
        'error'
      );
      this.syncUi();
    }
  }

  private handleContenderClick(index: number): void {
    if (this.screen !== 'playing') return;
    const contender = this.currentCase.contenders[index];
    if (!contender) return;

    if (this.phase === 'standardize') {
      if (!this.progress[index]?.locked) {
        this.selectedContenderIndex = index;
        this.unlockAndPlaySfx('click', { volume: 0.45 });
        this.syncUi();
      }
      return;
    }

    if (this.phase === 'rank') {
      const existingPos = this.rankedOrder.indexOf(contender.id);
      if (existingPos >= 0) {
        this.rankedOrder.splice(existingPos, 1);
      } else {
        this.rankedOrder.push(contender.id);
      }
      this.unlockAndPlaySfx('click', { volume: 0.5 });
      this.syncUi();
    }
  }

  private submitRanking(): void {
    if (this.screen !== 'playing' || this.phase !== 'rank') return;
    const c = this.currentCase;
    if (this.rankedOrder.length < c.contenders.length) return;

    this.totalChecks++;

    // Expected order: highest standing percentile first (highest z for 'higher', lowest z for 'lower')
    const expectedIds = [...this.progress]
      .sort((a, b) => (c.direction === 'higher' ? b.targetZ - a.targetZ : a.targetZ - b.targetZ))
      .map((p) => p.contenderId);

    const isCorrect = expectedIds.every((id, i) => this.rankedOrder[i] === id);

    if (isCorrect) {
      this.correctChecks++;
      this.streak++;
      if (this.streak > this.bestStreak) this.bestStreak = this.streak;
      const earned = 150 + Math.min(60, (this.streak - 1) * 15);
      this.score += earned;
      this.lastCaseBonus = earned;

      this.phase = 'case_complete';
      this.unlockAndPlaySfx('case_complete', { volume: 0.72 });
      this.curveCanvas.triggerCaseCelebration();
      navigator.vibrate?.([15, 30, 25]);

      const winner = c.contenders.find((x) => x.id === expectedIds[0]);
      const winProg = this.progress.find((p) => p.contenderId === expectedIds[0]);
      this.setFeedback(
        `Report Filed! #1 ${winner?.name ?? ''} (z = ${formatZ(winProg?.targetZ ?? 0)}, ${formatOrdinalPercentile(winProg?.percentile ?? 50)}) · +${earned} pts`,
        'success'
      );
      this.syncUi();
    } else {
      this.streak = 0;
      this.unlockAndPlaySfx('error', { volume: 0.55 });
      this.curveCanvas.triggerErrorPulse();
      const dirHint =
        c.direction === 'lower'
          ? 'Remember: for sprint times, a more NEGATIVE z-score is faster (#1)!'
          : 'Rank from HIGHEST Z-score / percentile (#1) down to lowest.';
      this.setFeedback(`Ranking mismatch. ${dirHint}`, 'error');
      this.rankedOrder = [];
      this.syncUi();
    }
  }

  private advanceCase(): void {
    this.unlockAndPlaySfx('click');
    if (this.caseIndex + 1 < BENCHMARK_CASES.length) {
      this.setupCase(this.caseIndex + 1);
      this.syncUi();
    } else {
      this.finishShift();
    }
  }

  private finishShift(): void {
    this.screen = 'gameover';
    this.unlockAndPlaySfx('shift_complete', { volume: 0.75 });
    this.curveCanvas.triggerCaseCelebration();

    const acc = this.getAccuracyPercent();
    const updated: SaveData = {
      bestScore: Math.max(this.saveData.bestScore, this.score),
      bestAccuracy: Math.max(this.saveData.bestAccuracy, acc),
      shiftsCompleted: this.saveData.shiftsCompleted + 1,
    };
    this.saveData = updated;
    void saveState(SAVE_KEY, updated);

    this.elSumScore.textContent = `${this.score}`;
    this.elSumAccuracy.textContent = `${acc}%`;
    this.elSumOutliers.textContent = `${this.outliersFound}`;
    this.elSumStreak.textContent = `${this.bestStreak}`;
    this.elSumRank.textContent =
      acc >= 92 ? 'CHIEF STATISTICIAN' : acc >= 80 ? 'SENIOR BENCHMARK ANALYST' : 'OBSERVATORY FELLOW';
    this.elSumBest.textContent = `PERSONAL BEST: ${this.saveData.bestScore} PTS`;

    this.syncUi();
  }

  private setFeedback(msg: string, type: 'neutral' | 'success' | 'error' | 'outlier'): void {
    this.feedbackMessage = msg;
    this.feedbackType = type;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'm' || e.key === 'M') {
      this.audio.unlock();
      this.audio.toggleMute();
      this.updateMuteButton();
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      if (this.screen === 'playing') {
        this.toggleReferenceModal();
      }
      return;
    }
    if (e.key === 'Escape') {
      this.toggleReferenceModal(false);
      return;
    }

    if (this.screen !== 'playing') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.startShift();
      }
      return;
    }

    // Do not intercept typing inside number input except Enter
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' && e.key !== 'Enter') return;

    if (this.phase === 'standardize') {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.stepActiveZ(e.shiftKey ? -0.5 : -0.1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.stepActiveZ(e.shiftKey ? 0.5 : 0.1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.lockActiveZ();
      } else if (e.key >= '1' && e.key <= '3') {
        const idx = Number(e.key) - 1;
        if (idx < this.currentCase.contenders.length) this.handleContenderClick(idx);
      }
    } else if (this.phase === 'shade') {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.verifyShading();
      }
    } else if (this.phase === 'rank') {
      if (e.key >= '1' && e.key <= '3') {
        const idx = Number(e.key) - 1;
        if (idx < this.currentCase.contenders.length) this.handleContenderClick(idx);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.submitRanking();
      }
    } else if (this.phase === 'case_complete') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.advanceCase();
      }
    }
  }

  private syncUi(): void {
    this.elTitleOverlay.classList.toggle('hidden', this.screen !== 'title');
    this.elHudShell.classList.toggle('hidden', this.screen !== 'playing');
    this.elSummaryOverlay.classList.toggle('hidden', this.screen !== 'gameover');

    if (this.screen !== 'playing') {
      this.updateTitleBest();
      return;
    }

    const c = this.currentCase;
    this.elCasePill.textContent = `CASE ${this.caseIndex + 1} / ${BENCHMARK_CASES.length}`;
    this.elCaseTitle.textContent = c.title;
    this.elScoreVal.textContent = `${this.score}`;
    this.elStreakVal.textContent = `${this.streak}`;
    this.elAccVal.textContent = `${this.getAccuracyPercent()}%`;

    // Update 3-step indicator
    const setStep = (el: HTMLElement, state: 'done' | 'active' | 'todo') => {
      el.classList.remove('step-done', 'step-active', 'step-todo');
      el.classList.add(`step-${state}`);
    };
    setStep(
      this.elStepStandardize,
      this.phase === 'standardize' ? 'active' : 'done'
    );
    setStep(
      this.elStepShade,
      this.phase === 'shade' ? 'active' : this.phase === 'standardize' ? 'todo' : 'done'
    );
    setStep(
      this.elStepRank,
      this.phase === 'rank' ? 'active' : this.phase === 'case_complete' ? 'done' : 'todo'
    );

    // Direction badge & briefing
    if (c.direction === 'lower') {
      this.elDirectionBadge.textContent = '⏱ LOWER TIME = FASTER (MORE NEGATIVE Z WINS)';
      this.elDirectionBadge.className = 'direction-badge direction-lower';
    } else {
      this.elDirectionBadge.textContent = '▲ HIGHER SCORE = BETTER STANDING';
      this.elDirectionBadge.className = 'direction-badge direction-higher';
    }
    this.elCaseBriefing.textContent = c.briefing;

    // Feedback banner
    if (this.feedbackMessage) {
      this.elFeedbackBanner.textContent = this.feedbackMessage;
      this.elFeedbackBanner.className = `feedback-banner fb-${this.feedbackType}`;
    } else {
      const defaultMsg =
        this.phase === 'standardize'
          ? this.isCoarsePointer
            ? 'Drag on the bell curve or tap steppers to compute z = (x − μ) / σ.'
            : 'Drag along the bell curve or use steppers / arrows to compute z = (x − μ) / σ.'
          : this.phase === 'shade'
            ? 'Tap σ-bands directly on the bell curve to shade the Empirical Rule region.'
            : 'Click contenders on the right in order from #1 (Best Standing) to last.';
      this.elFeedbackBanner.textContent = defaultMsg;
      this.elFeedbackBanner.className = 'feedback-banner fb-neutral';
    }

    this.renderContenderCards();
    this.renderActionBar();
  }

  private renderContenderCards(): void {
    const c = this.currentCase;
    this.elContenderList.innerHTML = '';

    c.contenders.forEach((contender, idx) => {
      const prog = this.progress[idx];
      const rankPos = this.rankedOrder.indexOf(contender.id);
      const isSelected = this.phase === 'standardize' && idx === this.selectedContenderIndex && !prog.locked;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'contender-card';
      if (isSelected) card.classList.add('is-selected');
      if (prog.locked) card.classList.add('is-locked');
      if (this.phase === 'rank') card.classList.add('is-rankable');
      if (rankPos >= 0) card.classList.add('is-ranked');
      card.style.setProperty('--accent', contender.color);

      const statusBadge =
        rankPos >= 0
          ? `<span class="rank-pill">#${rankPos + 1}</span>`
          : prog.locked
            ? `<span class="z-pill">${formatZ(prog.targetZ)}${prog.isOutlier ? ' ★' : ''}</span>`
            : `<span class="pending-pill">${isSelected ? 'ACTIVE' : 'PENDING'}</span>`;

      const bottomLine = prog.locked
        ? `<div class="card-result"><span>z = <strong>${formatZ(prog.targetZ)}</strong></span><span>${formatOrdinalPercentile(prog.percentile)}</span></div>`
        : `<div class="card-formula-mini">z = (${contender.rawScore} − ${contender.mean}) / ${contender.sd}</div>`;

      card.innerHTML = `
        <div class="card-head">
          <div class="card-title-wrap">
            <span class="color-dot" style="background:${contender.color}"></span>
            <span class="card-name">${contender.name}</span>
          </div>
          ${statusBadge}
        </div>
        <div class="card-stats">
          <span>x = <strong>${contender.rawScore}</strong> ${contender.unit}</span>
          <span>μ = <strong>${contender.mean}</strong></span>
          <span>σ = <strong>${contender.sd}</strong></span>
        </div>
        ${bottomLine}
      `;

      card.addEventListener('click', () => this.handleContenderClick(idx));
      this.elContenderList.appendChild(card);
    });
  }

  private renderActionBar(): void {
    const c = this.currentCase;

    if (this.phase === 'standardize') {
      const contender = c.contenders[this.selectedContenderIndex];
      const prog = this.progress[this.selectedContenderIndex];
      if (!contender || !prog) return;

      this.elActionBar.innerHTML = `
        <div class="action-row standardize-row">
          <div class="formula-block">
            <span class="formula-label" style="color:${contender.color}">${contender.name}</span>
            <span class="formula-eq">z = (${contender.rawScore} − ${contender.mean}) / ${contender.sd} =</span>
          </div>
          <div class="z-controls">
            <button type="button" class="btn-step" data-delta="-0.5">−0.5</button>
            <button type="button" class="btn-step" data-delta="-0.1">−0.1</button>
            <input type="number" id="z-number-input" class="z-input" step="0.05" min="-3.5" max="3.5" value="${prog.currentZ.toFixed(2)}" aria-label="Z-score value" />
            <button type="button" class="btn-step" data-delta="0.1">+0.1</button>
            <button type="button" class="btn-step" data-delta="0.5">+0.5</button>
            <button type="button" id="btn-lock-z" class="btn-primary">Lock Z</button>
          </div>
        </div>
      `;

      this.elActionBar.querySelectorAll<HTMLButtonElement>('.btn-step').forEach((btn) => {
        btn.addEventListener('click', () => {
          const delta = Number(btn.dataset.delta || '0');
          this.stepActiveZ(delta);
        });
      });

      const input = this.elActionBar.querySelector<HTMLInputElement>('#z-number-input');
      input?.addEventListener('change', () => {
        this.setActiveZExact(parseFloat(input.value));
      });

      const lockBtn = this.elActionBar.querySelector<HTMLButtonElement>('#btn-lock-z');
      lockBtn?.addEventListener('click', () => this.lockActiveZ());
      return;
    }

    if (this.phase === 'shade') {
      const task = c.empiricalTask;
      const shadedPct = sumShadedPercent(this.shadedBands);
      this.elActionBar.innerHTML = `
        <div class="action-row shade-row">
          <div class="shade-prompt-wrap">
            <span class="phase-tag">EMPIRICAL RULE</span>
            <span class="shade-prompt">${task.prompt}</span>
          </div>
          <div class="shade-actions">
            <span class="shaded-readout">Shaded: <strong>${shadedPct}%</strong></span>
            <button type="button" id="btn-clear-bands" class="btn-secondary">Clear</button>
            <button type="button" id="btn-verify-shade" class="btn-primary">Verify Shading</button>
          </div>
        </div>
      `;

      this.elActionBar.querySelector('#btn-clear-bands')?.addEventListener('click', () => {
        this.shadedBands = [];
        this.unlockAndPlaySfx('click');
        this.renderActionBar();
      });
      this.elActionBar.querySelector('#btn-verify-shade')?.addEventListener('click', () => this.verifyShading());
      return;
    }

    if (this.phase === 'rank') {
      const allRanked = this.rankedOrder.length === c.contenders.length;
      const orderText =
        this.rankedOrder.length === 0
          ? 'Tap contender cards on the right from #1 (best) to last.'
          : this.rankedOrder
              .map((id, i) => {
                const found = c.contenders.find((x) => x.id === id);
                return `#${i + 1} ${found?.name ?? ''}`;
              })
              .join('  →  ');

      this.elActionBar.innerHTML = `
        <div class="action-row rank-row">
          <div class="rank-prompt-wrap">
            <span class="phase-tag">FAIR RANKING</span>
            <span class="rank-preview">${orderText}</span>
          </div>
          <div class="rank-actions">
            <button type="button" id="btn-reset-rank" class="btn-secondary">Reset</button>
            <button type="button" id="btn-submit-rank" class="btn-primary" ${allRanked ? '' : 'disabled'}>Submit Report</button>
          </div>
        </div>
      `;

      this.elActionBar.querySelector('#btn-reset-rank')?.addEventListener('click', () => {
        this.rankedOrder = [];
        this.unlockAndPlaySfx('click');
        this.syncUi();
      });
      this.elActionBar.querySelector('#btn-submit-rank')?.addEventListener('click', () => this.submitRanking());
      return;
    }

    // phase === 'case_complete'
    const isLast = this.caseIndex + 1 >= BENCHMARK_CASES.length;
    this.elActionBar.innerHTML = `
      <div class="action-row complete-row">
        <div class="complete-wrap">
          <span class="phase-tag tag-complete">CASE CLEARED</span>
          <span class="complete-msg">Benchmark report verified (+${this.lastCaseBonus} pts). Ready for next dossier.</span>
        </div>
        <button type="button" id="btn-next-case" class="btn-primary">
          ${isLast ? 'Finish Shift →' : 'Next Case →'}
        </button>
      </div>
    `;
    this.elActionBar.querySelector('#btn-next-case')?.addEventListener('click', () => this.advanceCase());
  }
}
