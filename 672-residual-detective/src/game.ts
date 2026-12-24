import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { LabAudio } from './audio';
import { CASES } from './cases';
import {
  computeOLS,
  evaluateLine,
  formatNumber,
  getRankForScore,
  lineFromEndpoints,
} from './math';
import {
  dataToPixel,
  getMainPlotRect,
  pixelToData,
  renderMainScatterplot,
  renderResidualPlot,
} from './renderer';
import type {
  CaseDefinition,
  CasePhase,
  DataPoint,
  FloatingCallout,
  GameStateSnapshot,
  LineEval,
  OLSResult,
  PulseWave,
  ResidualPattern,
  ScreenState,
} from './types';

interface DomRefs {
  titleOverlay: HTMLElement;
  startBtn: HTMLButtonElement;
  titleBestScore: HTMLElement;
  summaryOverlay: HTMLElement;
  summaryBadge: HTMLElement;
  summaryTitle: HTMLElement;
  summaryBody: HTMLElement;
  summaryStats: HTMLElement;
  summaryNextBtn: HTMLButtonElement;
  gameoverOverlay: HTMLElement;
  gameoverRank: HTMLElement;
  gameoverScore: HTMLElement;
  gameoverBest: HTMLElement;
  gameoverStats: HTMLElement;
  restartBtn: HTMLButtonElement;

  hudCaseBadge: HTMLElement;
  hudCaseTitle: HTMLElement;
  hudTimer: HTMLElement;
  hudStreak: HTMLElement;
  hudScore: HTMLElement;
  hudRank: HTMLElement;
  muteBtn: HTMLButtonElement;

  mainCanvas: HTMLCanvasElement;
  residualCanvas: HTMLCanvasElement;

  rValue: HTMLElement;
  rStrength: HTMLElement;
  rNeedle: HTMLElement;
  ssrValue: HTMLElement;
  fitPctValue: HTMLElement;
  fitBarFill: HTMLElement;
  eqValue: HTMLElement;
  residualBadge: HTMLElement;

  actionPrompt: HTMLElement;
  actionButtons: HTMLElement;
}

const INITIAL_TIME = 150; // 2m30s total console timer, extended by Data Drought bonuses

export class ResidualDetectiveGame {
  private dom: DomRefs;
  private audio: LabAudio;
  private mainCtx: CanvasRenderingContext2D;
  private resCtx: CanvasRenderingContext2D;

  private screen: ScreenState = 'title';
  private paused = false;
  private elapsed = 0;
  private lastRafMs = 0;
  private rafId = 0;

  private caseIndex = 0;
  private phase: CasePhase = 'fit_line';
  private score = 0;
  private highScore = 0;
  private lives = 3;
  private timeRemaining = INITIAL_TIME;
  private streak = 0;
  private caseStartTime = 0;
  private casesCleared = 0;
  private droughtBonuses = 0;
  private lastCaseScoreDelta = 0;
  private lastCaseTakeaway = '';

  // Active case state
  private workingPoints: DataPoint[] = [];
  private outlierActive = true;
  private outlierQuarantined = false;
  private yLeft = 0;
  private yRight = 0;
  private showSquares = true;

  // Optimal fit hold timer
  private optimalHoldTimer = 0;
  private readonly optimalHoldDuration = 0.45;
  private phaseLocked = false;

  // Interaction state
  private hoverHandle: 'left' | 'right' | 'line' | 'outlier' | null = null;
  private dragTarget: 'left' | 'right' | 'line' | 'outlier' | null = null;
  private dragOffsetY = 0;
  private activePointerId: number | null = null;

  // Data Drought state
  private droughtHoverY: number | null = null;
  private droughtEstimateY: number | null = null;
  private droughtRevealed = false;
  private droughtAdvanceTimer = 0;

  // Visual effects
  private pulseWave: PulseWave = {
    active: false,
    progress: 0,
    originXNorm: 0.5,
    originYNorm: 0.5,
    color: '#10b981',
  };
  private callouts: FloatingCallout[] = [];
  private nextCalloutId = 1;

  // Cached metrics
  private currentOls: OLSResult;
  private currentEval: LineEval;
  private mainWidth = 640;
  private mainHeight = 420;
  private resWidth = 260;
  private resHeight = 140;

  // Keyboard held state
  private keysDown = new Set<string>();
  private gamepadLockDebounce = false;

  constructor(dom: DomRefs, audio: LabAudio) {
    this.dom = dom;
    this.audio = audio;

    const mCtx = dom.mainCanvas.getContext('2d');
    const rCtx = dom.residualCanvas.getContext('2d');
    if (!mCtx || !rCtx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.mainCtx = mCtx;
    this.resCtx = rCtx;

    // Load initial case for title background animation
    this.loadCase(0, true);
    this.currentOls = computeOLS(this.getActivePoints());
    this.currentEval = this.recomputeEval();

    this.bindEvents();
    this.handleResize();
    this.hydrateStorage();
    this.registerWindowHandle();
  }

  private async hydrateStorage(): Promise<void> {
    try {
      const saved = await loadState<number>('high_score', 0);
      if (Number.isFinite(saved) && saved > 0) {
        this.highScore = saved;
        this.dom.titleBestScore.textContent = `BEST SCORE: ${Math.round(this.highScore).toLocaleString()}`;
        this.dom.titleBestScore.style.display = 'inline-block';
      }
    } catch {
      // ignore storage errors
    }
  }

  private persistHighScore(): void {
    if (this.score > this.highScore) {
      this.highScore = Math.round(this.score);
      void saveState('high_score', this.highScore);
    }
  }

  private getCurrentCase(): CaseDefinition {
    return CASES[Math.min(this.caseIndex, CASES.length - 1)];
  }

  private getActivePoints(): DataPoint[] {
    return this.workingPoints.filter((pt) => !pt.isOutlier || this.outlierActive);
  }

  private getOutlierPoint(): DataPoint | null {
    return this.workingPoints.find((pt) => pt.isOutlier) ?? null;
  }

  private getMultiplier(): number {
    return Math.min(3.0, 1 + this.streak * 0.25);
  }

  private recomputeEval(): LineEval {
    const c = this.getCurrentCase();
    const active = this.getActivePoints();
    this.currentOls = computeOLS(active);

    // During outlier_lab, evaluate against the OLS line so Residual Plot reflects the outlier's pull
    if (this.phase === 'outlier_lab') {
      const evalRes = evaluateLine(
        active,
        this.currentOls.slope,
        this.currentOls.intercept,
        this.currentOls,
      );
      this.currentEval = evalRes;
      return evalRes;
    }

    const { slope, intercept } = lineFromEndpoints(
      c.xRange[0],
      this.yLeft,
      c.xRange[1],
      this.yRight,
    );
    const evalRes = evaluateLine(active, slope, intercept, this.currentOls);
    this.currentEval = evalRes;
    return evalRes;
  }

  private loadCase(index: number, isTitleDemo = false): void {
    this.caseIndex = index;
    const c = this.getCurrentCase();
    this.workingPoints = c.points.map((pt) => ({ ...pt }));
    this.outlierActive = true;
    this.outlierQuarantined = false;
    this.yLeft = c.initialLine.yLeft;
    this.yRight = c.initialLine.yRight;
    this.optimalHoldTimer = 0;
    this.phaseLocked = false;
    this.droughtHoverY = null;
    this.droughtEstimateY = null;
    this.droughtRevealed = false;
    this.droughtAdvanceTimer = 0;
    this.caseStartTime = this.elapsed;

    this.phase = c.hasOutlierLab && !isTitleDemo ? 'outlier_lab' : 'fit_line';
    this.recomputeEval();
    this.syncActionUI();
    this.syncTelemetryUI();
  }

  public startGame(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick();
    this.screen = 'playing';
    this.score = 0;
    this.lives = 3;
    this.streak = 0;
    this.casesCleared = 0;
    this.droughtBonuses = 0;
    this.timeRemaining = INITIAL_TIME;
    this.callouts = [];
    this.dom.titleOverlay.classList.add('hidden');
    this.dom.summaryOverlay.classList.add('hidden');
    this.dom.gameoverOverlay.classList.add('hidden');
    document.getElementById('app')?.classList.remove('title-mode');
    this.handleResize();
    this.loadCase(0, false);
  }

  private triggerPulse(color = '#10b981'): void {
    this.pulseWave = {
      active: true,
      progress: 0,
      originXNorm: 0.5,
      originYNorm: 0.5,
      color,
    };
  }

  private addCallout(
    text: string,
    subtext: string | undefined,
    color: string,
    xNorm = 0.5,
    yNorm = 0.42,
  ): void {
    this.callouts.push({
      id: this.nextCalloutId++,
      text,
      subtext,
      xNorm,
      yNorm,
      color,
      age: 0,
      duration: 1.85,
    });
  }

  private setPhase(next: CasePhase): void {
    this.phase = next;
    this.optimalHoldTimer = 0;
    this.phaseLocked = false;
    this.dragTarget = null;
    this.hoverHandle = null;
    this.droughtHoverY = null;
    this.droughtEstimateY = null;
    this.droughtRevealed = false;
    this.droughtAdvanceTimer = 0;

    if (next === 'data_drought') {
      this.audio.playDroughtAlert();
      this.addCallout('DATA DROUGHT DETECTED', 'INTERPOLATE MISSING POINT', '#fbbf24', 0.5, 0.25);
    }

    this.recomputeEval();
    this.syncActionUI();
    this.syncTelemetryUI();
  }

  private lockTrendLine(forceAllowGood = false): void {
    if (this.phase !== 'fit_line' || this.phaseLocked) return;
    this.recomputeEval();

    if (!this.currentEval.isOptimal && (!forceAllowGood || this.currentEval.fitPct < 88)) {
      this.audio.playIncorrect();
      this.addCallout(
        'REFINE FIT',
        `Current fit ${this.currentEval.fitPct.toFixed(0)}% — shrink the boxes further!`,
        '#fbbf24',
        0.5,
        0.35,
      );
      return;
    }

    this.phaseLocked = true;
    // Snap cleanly to exact OLS once optimal is achieved
    const c = this.getCurrentCase();
    this.yLeft = this.currentOls.slope * c.xRange[0] + this.currentOls.intercept;
    this.yRight = this.currentOls.slope * c.xRange[1] + this.currentOls.intercept;
    this.recomputeEval();

    const elapsedCase = Math.max(1, this.elapsed - this.caseStartTime);
    const speedBonus = Math.max(1.0, Math.min(2.0, 2.1 - elapsedCase / 32));
    this.streak += 1;
    const mult = this.getMultiplier() * speedBonus;
    const basePts = this.currentEval.isOptimal ? 650 : 420;
    const gained = Math.round(basePts * mult);
    this.score += gained;
    this.lastCaseScoreDelta = gained;
    this.persistHighScore();

    this.audio.playOptimalPulse();
    this.triggerPulse('#10b981');
    this.addCallout(
      this.currentEval.isOptimal ? 'OPTIMAL OLS FIT!' : 'GOOD FIT LOCKED',
      `+${gained.toLocaleString()} PTS · ${mult.toFixed(1)}x MULTIPLIER`,
      '#34d399',
      0.5,
      0.42,
    );

    // Advance to Data Drought or Residual Diagnosis after brief celebration
    const nextPhase: CasePhase = c.dataDrought ? 'data_drought' : 'diagnose_residual';
    this.droughtAdvanceTimer = 0.85;
    this.pendingNextPhase = nextPhase;
    this.syncTelemetryUI();
    this.syncActionUI();
  }

  private pendingNextPhase: CasePhase | null = null;

  private handleDroughtPlacement(yVal: number): void {
    const c = this.getCurrentCase();
    if (this.phase !== 'data_drought' || !c.dataDrought || this.droughtRevealed) return;

    this.droughtEstimateY = yVal;
    this.droughtRevealed = true;

    const ySpan = c.yRange[1] - c.yRange[0];
    const errNorm = Math.abs(yVal - c.dataDrought.trueY) / ySpan;

    if (errNorm <= 0.085) {
      this.streak += 1;
      this.droughtBonuses += 1;
      const bonusPts = Math.round(500 * this.getMultiplier());
      this.score += bonusPts;
      this.lastCaseScoreDelta += bonusPts;
      this.timeRemaining = Math.min(240, this.timeRemaining + 12);
      this.persistHighScore();
      this.audio.playOptimalPulse();
      this.triggerPulse('#10b981');
      this.addCallout(
        'PRECISION INTERPOLATION!',
        `+${bonusPts} PTS · +12s TIME BONUS`,
        '#34d399',
        0.5,
        0.35,
      );
    } else if (errNorm <= 0.18) {
      const bonusPts = Math.round(250 * this.getMultiplier());
      this.score += bonusPts;
      this.lastCaseScoreDelta += bonusPts;
      this.timeRemaining = Math.min(240, this.timeRemaining + 6);
      this.persistHighScore();
      this.audio.playCorrect();
      this.addCallout(
        'CLOSE ESTIMATE',
        `+${bonusPts} PTS · +6s TIME`,
        '#38bdf8',
        0.5,
        0.35,
      );
    } else {
      this.streak = 0;
      this.audio.playIncorrect();
      this.addCallout(
        'ESTIMATE OFF-TREND',
        `True value: ${formatNumber(c.dataDrought.trueY, 2)} ${c.yUnit}`,
        '#fb7185',
        0.5,
        0.35,
      );
    }

    this.pendingNextPhase = 'diagnose_residual';
    this.droughtAdvanceTimer = 1.25;
    this.syncTelemetryUI();
    this.syncActionUI();
  }

  private handleResidualDiagnosis(choice: ResidualPattern): void {
    if (this.phase !== 'diagnose_residual') return;
    const c = this.getCurrentCase();
    const correct = choice === c.residualPattern;

    if (correct) {
      this.streak += 1;
      const pts = Math.round(450 * this.getMultiplier());
      this.score += pts;
      this.lastCaseScoreDelta += pts;
      this.persistHighScore();
      this.audio.playCorrect();
      this.triggerPulse('#10b981');
      this.addCallout(
        'RESIDUAL DIAGNOSIS CONFIRMED',
        `+${pts} PTS`,
        '#34d399',
        0.5,
        0.35,
      );
    } else {
      this.streak = 0;
      this.lives = Math.max(0, this.lives - 1);
      this.audio.playIncorrect();
      this.addCallout(
        'MISDIAGNOSED PATTERN',
        c.residualPattern === 'nonlinear'
          ? 'Look for the curve in the Residual Plot!'
          : 'Residuals are randomly scattered around 0.',
        '#fb7185',
        0.5,
        0.35,
      );
      if (this.lives <= 0) {
        this.endGame(false);
        return;
      }
    }

    this.lastCaseTakeaway = c.residualExplanation;
    this.syncTelemetryUI();

    if (c.extrapolation) {
      this.setPhase('extrapolation_check');
    } else {
      this.completeCase();
    }
  }

  private handleExtrapolationChoice(choseReckless: boolean): void {
    if (this.phase !== 'extrapolation_check') return;
    const c = this.getCurrentCase();
    if (!c.extrapolation) {
      this.completeCase();
      return;
    }

    const correct = choseReckless === c.extrapolation.isReckless;
    if (correct) {
      this.streak += 1;
      const pts = Math.round(450 * this.getMultiplier());
      this.score += pts;
      this.lastCaseScoreDelta += pts;
      this.persistHighScore();
      this.audio.playCorrect();
      this.triggerPulse('#10b981');
      this.addCallout('EXTRAPOLATION HAZARD FLAGGED!', `+${pts} PTS`, '#34d399', 0.5, 0.35);
    } else {
      this.streak = 0;
      this.lives = Math.max(0, this.lives - 1);
      this.audio.playIncorrect();
      this.addCallout('EXTRAPOLATION WARNING MISSED', '-1 INTEGRITY', '#fb7185', 0.5, 0.35);
      if (this.lives <= 0) {
        this.endGame(false);
        return;
      }
    }

    this.lastCaseTakeaway = `${c.residualExplanation} ${c.extrapolation.explanation}`;
    this.syncTelemetryUI();
    this.completeCase();
  }

  private completeCase(): void {
    this.casesCleared += 1;
    this.persistHighScore();
    this.audio.playCaseComplete();

    const c = this.getCurrentCase();
    const isLast = this.caseIndex >= CASES.length - 1;

    this.screen = 'case_summary';
    this.dom.summaryBadge.textContent = `CASE ${c.number}/${CASES.length} COMPLETE · ${c.category}`;
    this.dom.summaryTitle.textContent = c.title;
    this.dom.summaryBody.textContent = this.lastCaseTakeaway || c.residualExplanation;
    this.dom.summaryStats.innerHTML = `
      <div class="stat-pill"><span>CASE PTS</span><strong>+${this.lastCaseScoreDelta.toLocaleString()}</strong></div>
      <div class="stat-pill"><span>CORRELATION r</span><strong>${this.currentOls.r >= 0 ? '+' : ''}${this.currentOls.r.toFixed(2)}</strong></div>
      <div class="stat-pill"><span>RANK</span><strong>${getRankForScore(this.score)}</strong></div>
    `;
    this.dom.summaryNextBtn.textContent = isLast ? 'VIEW FINAL REPORT' : 'NEXT CASE FILE →';
    this.dom.summaryOverlay.classList.remove('hidden');
  }

  private advanceAfterSummary(): void {
    this.audio.playClick();
    this.dom.summaryOverlay.classList.add('hidden');
    if (this.caseIndex >= CASES.length - 1) {
      this.endGame(true);
    } else {
      this.screen = 'playing';
      this.lastCaseScoreDelta = 0;
      this.loadCase(this.caseIndex + 1, false);
    }
  }

  private endGame(completedAll: boolean): void {
    this.screen = 'gameover';
    this.persistHighScore();
    this.dom.summaryOverlay.classList.add('hidden');
    this.dom.gameoverRank.textContent = completedAll
      ? getRankForScore(this.score)
      : 'CONSOLE OFFLINE';
    this.dom.gameoverScore.textContent = Math.round(this.score).toLocaleString();
    this.dom.gameoverBest.textContent = Math.round(this.highScore).toLocaleString();
    this.dom.gameoverStats.innerHTML = `
      <div class="stat-pill"><span>CASES SOLVED</span><strong>${this.casesCleared}/${CASES.length}</strong></div>
      <div class="stat-pill"><span>DROUGHT BONUSES</span><strong>${this.droughtBonuses}</strong></div>
      <div class="stat-pill"><span>TIME LEFT</span><strong>${Math.ceil(this.timeRemaining)}s</strong></div>
    `;
    this.dom.gameoverOverlay.classList.remove('hidden');
  }

  private syncActionUI(): void {
    const c = this.getCurrentCase();
    const btns = this.dom.actionButtons;
    btns.innerHTML = '';

    if (this.phase === 'outlier_lab') {
      this.dom.actionPrompt.textContent =
        c.outlierHint ??
        'Drag or toggle the magenta outlier to see how it yanks r and slope m, then quarantine it.';

      const toggleBtn = document.createElement('button');
      toggleBtn.className = 'btn btn-secondary';
      toggleBtn.textContent = this.outlierActive ? 'OUTLIER: INCLUDED' : 'OUTLIER: EXCLUDED';
      toggleBtn.onclick = () => {
        this.audio.unlockAndStartBgm();
        this.outlierActive = !this.outlierActive;
        this.audio.playOutlierToggle(this.outlierActive);
        this.recomputeEval();
        this.syncActionUI();
        this.syncTelemetryUI();
      };

      const quarantineBtn = document.createElement('button');
      quarantineBtn.className = 'btn btn-primary';
      quarantineBtn.textContent = 'QUARANTINE & FIT LINE';
      quarantineBtn.onclick = () => {
        this.audio.unlockAndStartBgm();
        this.outlierActive = false;
        this.outlierQuarantined = true;
        this.audio.playCorrect();
        this.addCallout('OUTLIER QUARANTINED', 'Now fit the clean trend line!', '#34d399', 0.5, 0.32);
        this.setPhase('fit_line');
      };

      btns.append(toggleBtn, quarantineBtn);
      return;
    }

    if (this.phase === 'fit_line') {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      this.dom.actionPrompt.textContent = this.currentEval.isOptimal
        ? 'OPTIMAL FIT ACHIEVED — Hold steady or tap LOCK FIT!'
        : coarse
          ? 'Drag handles A & B to shrink the glowing squared-residual boxes.'
          : 'Drag handles A & B (or arrow keys) to minimize squared-residual boxes.';

      const sqBtn = document.createElement('button');
      sqBtn.className = 'btn btn-secondary';
      sqBtn.textContent = this.showSquares ? 'SQUARES: ON' : 'SQUARES: OFF';
      sqBtn.onclick = () => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick();
        this.showSquares = !this.showSquares;
        this.syncActionUI();
      };

      const lockBtn = document.createElement('button');
      lockBtn.className = this.currentEval.isOptimal
        ? 'btn btn-emerald'
        : 'btn btn-primary';
      lockBtn.textContent = this.currentEval.isOptimal ? 'LOCK OPTIMAL FIT' : 'LOCK FIT';
      lockBtn.onclick = () => {
        this.audio.unlockAndStartBgm();
        this.lockTrendLine(true);
      };

      btns.append(sqBtn, lockBtn);
      return;
    }

    if (this.phase === 'data_drought') {
      this.dom.actionPrompt.textContent =
        c.dataDrought?.prompt ?? 'Tap the amber vertical scanline to estimate the missing value.';
      const badge = document.createElement('div');
      badge.className = 'drought-pill';
      badge.textContent = this.droughtRevealed
        ? 'ESTIMATE RECORDED'
        : this.droughtHoverY !== null
          ? `EST: ${formatNumber(this.droughtHoverY, 2)} ${c.yUnit}`
          : 'TAP GRAPH TO INTERPOLATE';
      btns.append(badge);
      return;
    }

    if (this.phase === 'diagnose_residual') {
      this.dom.actionPrompt.textContent =
        'Inspect the Residual Plot on the right: is the residual pattern random or curved?';

      const linBtn = document.createElement('button');
      linBtn.className = 'btn btn-primary';
      linBtn.textContent = 'LINEAR (RANDOM SCATTER)';
      linBtn.onclick = () => {
        this.audio.unlockAndStartBgm();
        this.handleResidualDiagnosis('linear');
      };

      const nonlinBtn = document.createElement('button');
      nonlinBtn.className = 'btn btn-amber';
      nonlinBtn.textContent = 'NONLINEAR (CURVED)';
      nonlinBtn.onclick = () => {
        this.audio.unlockAndStartBgm();
        this.handleResidualDiagnosis('nonlinear');
      };

      btns.append(linBtn, nonlinBtn);
      return;
    }

    if (this.phase === 'extrapolation_check' && c.extrapolation) {
      this.dom.actionPrompt.textContent = c.extrapolation.question;

      const safeBtn = document.createElement('button');
      safeBtn.className = 'btn btn-secondary';
      safeBtn.textContent = 'RELIABLE INTERPOLATION';
      safeBtn.onclick = () => {
        this.audio.unlockAndStartBgm();
        this.handleExtrapolationChoice(false);
      };

      const hazardBtn = document.createElement('button');
      hazardBtn.className = 'btn btn-danger';
      hazardBtn.textContent = 'RECKLESS EXTRAPOLATION';
      hazardBtn.onclick = () => {
        this.audio.unlockAndStartBgm();
        this.handleExtrapolationChoice(true);
      };

      btns.append(safeBtn, hazardBtn);
    }
  }

  private syncTelemetryUI(): void {
    const c = this.getCurrentCase();
    this.dom.hudCaseBadge.textContent = `CASE ${c.number}/${CASES.length} · ${c.category}`;
    this.dom.hudCaseTitle.textContent = c.title;

    const mins = Math.floor(Math.max(0, this.timeRemaining) / 60);
    const secs = Math.floor(Math.max(0, this.timeRemaining) % 60);
    this.dom.hudTimer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    this.dom.hudTimer.classList.toggle('low-time', this.timeRemaining <= 25);

    this.dom.hudStreak.textContent = `${this.getMultiplier().toFixed(2)}x`;
    this.dom.hudScore.textContent = Math.round(this.score).toLocaleString();
    this.dom.hudRank.textContent = getRankForScore(this.score);

    // Correlation r gauge
    const r = this.currentOls.r;
    this.dom.rValue.textContent = `${r >= 0 ? '+' : ''}${r.toFixed(3)}`;
    const pct = ((r + 1) / 2) * 100;
    this.dom.rNeedle.style.left = `${Math.max(2, Math.min(98, pct))}%`;

    const absR = Math.abs(r);
    let rDesc = 'WEAK';
    if (absR >= 0.85) rDesc = r >= 0 ? 'STRONG POSITIVE' : 'STRONG NEGATIVE';
    else if (absR >= 0.6) rDesc = r >= 0 ? 'MODERATE POS' : 'MODERATE NEG';
    else rDesc = 'WEAK / DISTORTED';
    this.dom.rStrength.textContent = rDesc;
    this.dom.rStrength.className =
      absR >= 0.85 ? 'r-strength strong' : absR >= 0.6 ? 'r-strength mod' : 'r-strength weak';

    // SSR & Fit %
    this.dom.ssrValue.textContent = formatNumber(this.currentEval.ssr, 1);
    const fitPct = this.currentEval.fitPct;
    this.dom.fitPctValue.textContent = `${fitPct.toFixed(1)}%`;
    this.dom.fitBarFill.style.width = `${fitPct}%`;
    this.dom.fitBarFill.classList.toggle('optimal', this.currentEval.isOptimal);

    // Live equation
    const activeSlope =
      this.phase === 'outlier_lab'
        ? this.currentOls.slope
        : lineFromEndpoints(c.xRange[0], this.yLeft, c.xRange[1], this.yRight).slope;
    const activeIntercept =
      this.phase === 'outlier_lab'
        ? this.currentOls.intercept
        : lineFromEndpoints(c.xRange[0], this.yLeft, c.xRange[1], this.yRight).intercept;
    const sign = activeIntercept >= 0 ? '+' : '−';
    this.dom.eqValue.textContent = `ŷ = ${formatNumber(activeSlope, 2)}x ${sign} ${formatNumber(Math.abs(activeIntercept), 2)}`;

    this.dom.residualBadge.classList.toggle(
      'highlight',
      this.phase === 'diagnose_residual',
    );
  }

  private getCanvasLocalPos(ev: PointerEvent): { px: number; py: number } {
    const bounds = this.dom.mainCanvas.getBoundingClientRect();
    return {
      px: ev.clientX - bounds.left,
      py: ev.clientY - bounds.top,
    };
  }

  private hitTestMain(px: number, py: number): 'left' | 'right' | 'line' | 'outlier' | null {
    const c = this.getCurrentCase();
    const rect = getMainPlotRect(this.mainWidth, this.mainHeight);

    if (this.phase === 'outlier_lab' && this.outlierActive) {
      const out = this.getOutlierPoint();
      if (out) {
        const op = dataToPixel(out.x, out.y, c.xRange, c.yRange, rect);
        if (Math.hypot(px - op.px, py - op.py) <= 34) {
          return 'outlier';
        }
      }
      return null;
    }

    if (this.phase !== 'fit_line') return null;

    const pLeft = dataToPixel(c.xRange[0], this.yLeft, c.xRange, c.yRange, rect);
    const pRight = dataToPixel(c.xRange[1], this.yRight, c.xRange, c.yRange, rect);

    if (Math.hypot(px - pLeft.px, py - pLeft.py) <= 34) return 'left';
    if (Math.hypot(px - pRight.px, py - pRight.py) <= 34) return 'right';

    // Check distance to line segment
    const dx = pRight.px - pLeft.px;
    const dy = pRight.py - pLeft.py;
    const lenSq = dx * dx + dy * dy;
    if (lenSq > 1) {
      const t = Math.max(0, Math.min(1, ((px - pLeft.px) * dx + (py - pLeft.py) * dy) / lenSq));
      const projX = pLeft.px + t * dx;
      const projY = pLeft.py + t * dy;
      if (Math.hypot(px - projX, py - projY) <= 22) {
        return 'line';
      }
    }
    return null;
  }

  private bindEvents(): void {
    this.dom.startBtn.addEventListener('click', () => this.startGame());
    this.dom.summaryNextBtn.addEventListener('click', () => this.advanceAfterSummary());
    this.dom.restartBtn.addEventListener('click', () => this.startGame());

    this.dom.muteBtn.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.dom.muteBtn.textContent = muted ? 'AUDIO: OFF' : 'AUDIO: ON';
      this.dom.muteBtn.classList.toggle('muted', muted);
    });

    const canvas = this.dom.mainCanvas;
    canvas.addEventListener('pointerdown', (ev) => {
      if (this.screen !== 'playing') return;
      this.audio.unlockAndStartBgm();

      const { px, py } = this.getCanvasLocalPos(ev);
      const c = this.getCurrentCase();
      const rect = getMainPlotRect(this.mainWidth, this.mainHeight);

      if (this.phase === 'data_drought' && !this.droughtRevealed) {
        if (px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom) {
          const d = pixelToData(px, py, c.xRange, c.yRange, rect);
          const clampedY = Math.max(c.yRange[0], Math.min(c.yRange[1], d.y));
          this.handleDroughtPlacement(clampedY);
        }
        return;
      }

      const hit = this.hitTestMain(px, py);
      if (hit) {
        this.dragTarget = hit;
        this.activePointerId = ev.pointerId;
        canvas.setPointerCapture(ev.pointerId);
        if (hit === 'line') {
          const d = pixelToData(px, py, c.xRange, c.yRange, rect);
          this.dragOffsetY = d.y;
        }
      }
    });

    canvas.addEventListener('pointermove', (ev) => {
      if (this.screen !== 'playing') return;
      const { px, py } = this.getCanvasLocalPos(ev);
      const c = this.getCurrentCase();
      const rect = getMainPlotRect(this.mainWidth, this.mainHeight);

      if (this.phase === 'data_drought' && !this.droughtRevealed) {
        if (px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom) {
          const d = pixelToData(px, py, c.xRange, c.yRange, rect);
          this.droughtHoverY = Math.max(c.yRange[0], Math.min(c.yRange[1], d.y));
          this.syncActionUI();
        } else {
          this.droughtHoverY = null;
        }
        return;
      }

      if (this.dragTarget && this.activePointerId === ev.pointerId) {
        const d = pixelToData(px, py, c.xRange, c.yRange, rect);
        const yMin = c.yRange[0];
        const yMax = c.yRange[1];

        if (this.dragTarget === 'left') {
          this.yLeft = Math.max(yMin, Math.min(yMax, d.y));
        } else if (this.dragTarget === 'right') {
          this.yRight = Math.max(yMin, Math.min(yMax, d.y));
        } else if (this.dragTarget === 'line') {
          const deltaY = d.y - this.dragOffsetY;
          this.dragOffsetY = d.y;
          this.yLeft = Math.max(yMin, Math.min(yMax, this.yLeft + deltaY));
          this.yRight = Math.max(yMin, Math.min(yMax, this.yRight + deltaY));
        } else if (this.dragTarget === 'outlier') {
          const out = this.getOutlierPoint();
          if (out) {
            out.x = Math.max(c.xRange[0], Math.min(c.xRange[1], d.x));
            out.y = Math.max(yMin, Math.min(yMax, d.y));
          }
        }

        const prevOpt = this.currentEval.isOptimal;
        this.recomputeEval();
        this.audio.playDragTick(this.currentEval.fitPct);
        this.syncTelemetryUI();
        if (prevOpt !== this.currentEval.isOptimal) {
          this.syncActionUI();
        }
      } else {
        this.hoverHandle = this.hitTestMain(px, py);
        canvas.style.cursor = this.hoverHandle
          ? 'grab'
          : this.phase === 'data_drought'
            ? 'crosshair'
            : 'default';
      }
    });

    const endDrag = (ev: PointerEvent) => {
      if (this.activePointerId === ev.pointerId) {
        this.dragTarget = null;
        this.activePointerId = null;
      }
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    window.addEventListener('keydown', (ev) => {
      if (this.screen === 'title' && (ev.key === 'Enter' || ev.key === ' ')) {
        ev.preventDefault();
        this.startGame();
        return;
      }
      if (this.screen === 'case_summary' && (ev.key === 'Enter' || ev.key === ' ')) {
        ev.preventDefault();
        this.advanceAfterSummary();
        return;
      }
      if (this.screen !== 'playing') return;

      this.keysDown.add(ev.key);
      if (this.phase === 'fit_line' && (ev.key === 'Enter' || ev.key === ' ')) {
        ev.preventDefault();
        this.lockTrendLine(true);
      }
    });

    window.addEventListener('keyup', (ev) => {
      this.keysDown.delete(ev.key);
    });

    window.addEventListener('resize', () => this.handleResize());
  }

  public handleResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const mRect = this.dom.mainCanvas.parentElement?.getBoundingClientRect();
    if (mRect && mRect.width > 0 && mRect.height > 0) {
      this.mainWidth = Math.floor(mRect.width);
      this.mainHeight = Math.floor(mRect.height);
      this.dom.mainCanvas.width = Math.floor(this.mainWidth * dpr);
      this.dom.mainCanvas.height = Math.floor(this.mainHeight * dpr);
      this.mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const rRect = this.dom.residualCanvas.parentElement?.getBoundingClientRect();
    if (rRect && rRect.width > 0 && rRect.height > 0) {
      this.resWidth = Math.floor(rRect.width);
      this.resHeight = Math.floor(rRect.height);
      this.dom.residualCanvas.width = Math.floor(this.resWidth * dpr);
      this.dom.residualCanvas.height = Math.floor(this.resHeight * dpr);
      this.resCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  private pollGamepad(dt: number): void {
    if (this.screen !== 'playing' || this.phase !== 'fit_line') return;
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    const pad = pads[0];
    if (!pad) return;

    const c = this.getCurrentCase();
    const ySpan = c.yRange[1] - c.yRange[0];
    const speed = ySpan * 0.45 * dt;
    let changed = false;

    const ly = pad.axes[1] ?? 0;
    const ry = pad.axes[3] ?? 0;
    if (Math.abs(ly) > 0.18) {
      this.yLeft = Math.max(c.yRange[0], Math.min(c.yRange[1], this.yLeft - ly * speed));
      changed = true;
    }
    if (Math.abs(ry) > 0.18) {
      this.yRight = Math.max(c.yRange[0], Math.min(c.yRange[1], this.yRight - ry * speed));
      changed = true;
    }
    if (changed) {
      this.recomputeEval();
      this.syncTelemetryUI();
    }
    const aPressed = Boolean(pad.buttons[0]?.pressed);
    if (aPressed && !this.gamepadLockDebounce) {
      this.gamepadLockDebounce = true;
      this.lockTrendLine(true);
    } else if (!aPressed) {
      this.gamepadLockDebounce = false;
    }
  }

  public step(dt: number): void {
    if (this.paused) return;
    const clampedDt = Math.min(0.1, Math.max(0, dt));
    this.elapsed += clampedDt;

    // Animated title demo trend line
    if (this.screen === 'title') {
      const c = this.getCurrentCase();
      const ols = this.currentOls;
      const optL = ols.slope * c.xRange[0] + ols.intercept;
      const optR = ols.slope * c.xRange[1] + ols.intercept;
      const wave = Math.sin(this.elapsed * 0.9);
      const ySpan = c.yRange[1] - c.yRange[0];
      this.yLeft = optL + wave * ySpan * 0.14;
      this.yRight = optR - wave * ySpan * 0.14;
      this.recomputeEval();
      return;
    }

    // Pulse wave update
    if (this.pulseWave.active) {
      this.pulseWave.progress += clampedDt * 1.35;
      if (this.pulseWave.progress >= 1) {
        this.pulseWave.active = false;
        this.pulseWave.progress = 0;
      }
    }

    // Floating callouts update
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].age += clampedDt;
      if (this.callouts[i].age >= this.callouts[i].duration) {
        this.callouts.splice(i, 1);
      }
    }

    if (this.screen !== 'playing') return;

    // Countdown timer
    this.timeRemaining = Math.max(0, this.timeRemaining - clampedDt);
    if (this.timeRemaining <= 0) {
      this.endGame(false);
      return;
    }

    // Pending phase transition timer (after optimal fit or data drought reveal)
    if (this.droughtAdvanceTimer > 0 && this.pendingNextPhase) {
      this.droughtAdvanceTimer -= clampedDt;
      if (this.droughtAdvanceTimer <= 0) {
        const next = this.pendingNextPhase;
        this.pendingNextPhase = null;
        this.setPhase(next);
      }
    }

    // Keyboard fine-tuning for trend line
    if (this.phase === 'fit_line' && !this.phaseLocked) {
      const c = this.getCurrentCase();
      const ySpan = c.yRange[1] - c.yRange[0];
      const stepY = ySpan * 0.35 * clampedDt;
      let moved = false;

      if (this.keysDown.has('ArrowUp') || this.keysDown.has('w')) {
        this.yLeft = Math.min(c.yRange[1], this.yLeft + stepY);
        this.yRight = Math.min(c.yRange[1], this.yRight + stepY);
        moved = true;
      }
      if (this.keysDown.has('ArrowDown') || this.keysDown.has('s')) {
        this.yLeft = Math.max(c.yRange[0], this.yLeft - stepY);
        this.yRight = Math.max(c.yRange[0], this.yRight - stepY);
        moved = true;
      }
      if (this.keysDown.has('ArrowLeft') || this.keysDown.has('a')) {
        this.yLeft = Math.min(c.yRange[1], this.yLeft + stepY);
        this.yRight = Math.max(c.yRange[0], this.yRight - stepY);
        moved = true;
      }
      if (this.keysDown.has('ArrowRight') || this.keysDown.has('d')) {
        this.yLeft = Math.max(c.yRange[0], this.yLeft - stepY);
        this.yRight = Math.min(c.yRange[1], this.yRight + stepY);
        moved = true;
      }

      if (moved) {
        const prevOpt = this.currentEval.isOptimal;
        this.recomputeEval();
        this.audio.playDragTick(this.currentEval.fitPct);
        if (prevOpt !== this.currentEval.isOptimal) {
          this.syncActionUI();
        }
      }

      this.pollGamepad(clampedDt);

      // Optimal hold auto-lock when player holds steady in the green zone
      if (this.currentEval.isOptimal && !this.dragTarget) {
        this.optimalHoldTimer += clampedDt;
        if (this.optimalHoldTimer >= this.optimalHoldDuration) {
          this.lockTrendLine(false);
        }
      } else if (!this.currentEval.isOptimal) {
        this.optimalHoldTimer = Math.max(0, this.optimalHoldTimer - clampedDt * 2);
      }
    }

    this.syncTelemetryUI();
  }

  public render(): void {
    const c = this.getCurrentCase();
    const { slope, intercept } = lineFromEndpoints(
      c.xRange[0],
      this.yLeft,
      c.xRange[1],
      this.yRight,
    );

    renderMainScatterplot(this.mainCtx, this.mainWidth, this.mainHeight, {
      time: this.elapsed,
      caseDef: c,
      activePoints: this.getActivePoints(),
      outlierPoint: this.getOutlierPoint(),
      outlierActive: this.outlierActive,
      outlierQuarantined: this.outlierQuarantined,
      phase: this.phase,
      yLeft: this.yLeft,
      yRight: this.yRight,
      slope,
      intercept,
      ols: this.currentOls,
      evalRes: this.currentEval,
      showSquares: this.showSquares,
      hoverHandle: this.hoverHandle,
      dragTarget: this.dragTarget,
      optimalHoldProgress: Math.min(1, this.optimalHoldTimer / this.optimalHoldDuration),
      pulseWave: this.pulseWave,
      callouts: this.callouts,
      droughtHoverY: this.droughtHoverY,
      droughtEstimateY: this.droughtEstimateY,
      droughtRevealed: this.droughtRevealed,
      isTitleDemo: this.screen === 'title',
    });

    renderResidualPlot(
      this.resCtx,
      this.resWidth,
      this.resHeight,
      c,
      this.currentEval,
      this.phase === 'diagnose_residual',
    );
  }

  public startLoop(): void {
    this.lastRafMs = performance.now();
    const tick = (now: number) => {
      const dt = (now - this.lastRafMs) / 1000;
      this.lastRafMs = now;
      this.step(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public getStateSnapshot(): GameStateSnapshot {
    const c = this.getCurrentCase();
    const { slope, intercept } = lineFromEndpoints(
      c.xRange[0],
      this.yLeft,
      c.xRange[1],
      this.yRight,
    );
    return {
      screen: this.screen,
      score: Math.round(this.score),
      highScore: Math.round(this.highScore),
      lives: this.lives,
      caseIndex: this.caseIndex,
      totalCases: CASES.length,
      caseTitle: c.title,
      phase: this.phase,
      timeRemaining: Math.round(this.timeRemaining * 10) / 10,
      streak: this.streak,
      multiplier: this.getMultiplier(),
      rank: getRankForScore(this.score),
      fitPct: Math.round(this.currentEval.fitPct * 10) / 10,
      isOptimal: this.currentEval.isOptimal,
      r: Math.round(this.currentOls.r * 1000) / 1000,
      ssr: Math.round(this.currentEval.ssr * 100) / 100,
      minSSR: Math.round(this.currentOls.minSSR * 100) / 100,
      slope: Math.round(slope * 1000) / 1000,
      intercept: Math.round(intercept * 1000) / 1000,
      outlierActive: this.outlierActive,
      outlierQuarantined: this.outlierQuarantined,
      showSquares: this.showSquares,
      muted: this.audio.isMuted(),
      player: {
        yLeft: this.yLeft,
        yRight: this.yRight,
      },
    };
  }

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state() {
        return self.getStateSnapshot();
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.step(dt);
        }
        self.render();
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      snapOptimal() {
        const c = self.getCurrentCase();
        self.yLeft = self.currentOls.slope * c.xRange[0] + self.currentOls.intercept;
        self.yRight = self.currentOls.slope * c.xRange[1] + self.currentOls.intercept;
        self.recomputeEval();
        self.syncTelemetryUI();
        self.syncActionUI();
        self.render();
      },
      startGame() {
        self.startGame();
      },
    };
  }
}
