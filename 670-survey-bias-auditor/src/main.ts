import Phaser from 'phaser';
import { SfxManager } from './audio/sfx';
import { SURVEY_CASES } from './data/cases';
import { DeskScene } from './scenes/DeskScene';
import { buildPopulationGrid, createRng, runSampleDraw } from './simulation/sampling';
import type {
  AuditVerdict,
  CaseOutcome,
  DrawResult,
  GameStateSnapshot,
  PopulationDot,
  SamplingMethod,
  ScreenState,
  SurveyCase,
} from './types';
import { EvidenceDeskUI } from './ui/EvidenceDeskUI';

class SurveyBiasAuditorGame {
  private phaserGame: Phaser.Game;
  private deskScene: DeskScene;
  private sfx: SfxManager;
  private ui: EvidenceDeskUI;

  private screen: ScreenState = 'title';
  private paused = false;
  private score = 0;
  private reputation = 75;
  private probation = false;
  private caseIndex = 0;
  private timeRemaining = 100;
  private lastTickWholeSec = 100;

  private currentDots: PopulationDot[] = [];
  private currentTruePct = 50;
  private drawHistory: DrawResult[] = [];
  private selectedVerdict: AuditVerdict | null = null;
  private phraseSelections: Record<string, number> = {};
  private oversightCertified = false;
  private outcomes: CaseOutcome[] = [];
  private simRng = createRng(2026);
  private lastFrameMs = performance.now();

  constructor() {
    this.sfx = new SfxManager();
    this.deskScene = new DeskScene();
    this.deskScene.setCallbacks(
      (step) => this.sfx.playDotTick(step),
      () => this.sfx.playDrawComplete(),
    );

    this.ui = new EvidenceDeskUI({
      onStartGame: () => this.startGame(),
      onRunSim: (method) => this.runSimulation(method),
      onSelectVerdict: (verdict) => this.selectVerdict(verdict),
      onSelectPhraseOption: (segId, idx) => this.selectPhraseOption(segId, idx),
      onCertifyOversight: () => this.certifyOversight(),
      onSubmitAudit: () => this.submitAudit(false),
      onNextCase: () => this.advanceAfterHeadline(),
      onRestartGame: () => this.startGame(),
      onToggleMute: () => this.sfx.toggleMute(),
    });

    this.phaserGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-canvas-host',
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#0f1726',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.NO_CENTER,
      },
      render: {
        mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
        antialias: true,
      },
      scene: [this.deskScene],
    });

    this.ui.setMuteLabel(this.sfx.isMuted());

    // Preload title-screen ambient population dots once Phaser boots
    this.phaserGame.events.once(Phaser.Core.Events.READY, () => {
      const firstCase = SURVEY_CASES[0];
      const { dots } = buildPopulationGrid(firstCase);
      this.deskScene.loadPopulation(firstCase, dots);
      this.deskScene.setDemoMode(true);
    });

    this.bindGlobalShortcuts();
    this.registerWindowHandle();
    this.startTimerLoop();
  }

  private bindGlobalShortcuts(): void {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'm' || e.key === 'M') {
        const muted = this.sfx.toggleMute();
        this.ui.setMuteLabel(muted);
        return;
      }
      if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.startGame();
        return;
      }
      if (this.screen === 'playing') {
        const c = SURVEY_CASES[this.caseIndex];
        if (e.key === '1') this.runSimulation(c.proposedMethod);
        else if (e.key === '2') this.runSimulation('simple_random');
        else if (e.key === '3') this.runSimulation('stratified');
      } else if (this.screen === 'headline' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.advanceAfterHeadline();
      } else if (this.screen === 'gameover' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.startGame();
      }
    });

    // Handle WebGL context loss gracefully
    window.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
  }

  private startTimerLoop(): void {
    const tick = (now: number) => {
      const dt = Math.min((now - this.lastFrameMs) / 1000, 0.1);
      this.lastFrameMs = now;
      if (this.screen === 'playing' && !this.paused) {
        this.stepSimulation(dt);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  public stepSimulation(dtSec: number): void {
    if (this.screen !== 'playing') return;
    this.timeRemaining = Math.max(0, this.timeRemaining - dtSec);
    const whole = Math.ceil(this.timeRemaining);
    if (whole !== this.lastTickWholeSec) {
      this.lastTickWholeSec = whole;
      if (whole <= 15 && whole > 0) {
        this.sfx.playTimerTick();
      }
    }
    this.ui.updateHud(this.reputation, this.probation, this.score, this.timeRemaining);

    if (this.timeRemaining <= 0) {
      this.submitAudit(true);
    }
  }

  public startGame(): void {
    this.sfx.unlockAndStartBgm();
    this.sfx.playStamp();

    this.score = 0;
    this.reputation = 75;
    this.probation = false;
    this.caseIndex = 0;
    this.outcomes = [];
    this.screen = 'playing';
    this.paused = false;

    this.ui.showDesk();
    this.deskScene.setDemoMode(false);
    this.loadCase(0);
  }

  private loadCase(index: number): void {
    this.caseIndex = index;
    const surveyCase = SURVEY_CASES[index];
    const { dots, trueSupportPct } = buildPopulationGrid(surveyCase);
    this.currentDots = dots;
    this.currentTruePct = trueSupportPct;
    this.drawHistory = [];
    this.selectedVerdict = null;
    this.oversightCertified = false;
    this.timeRemaining = surveyCase.timeLimitSec;
    this.lastTickWholeSec = surveyCase.timeLimitSec;
    this.simRng = createRng(surveyCase.id * 4099 + 77);

    // Initialize editable question segments to index 0 (biased draft)
    this.phraseSelections = {};
    for (const seg of surveyCase.questionSegments) {
      if (seg.kind === 'editable' && seg.id) {
        this.phraseSelections[seg.id] = 0;
      }
    }

    this.deskScene.loadPopulation(surveyCase, dots);
    this.ui.renderCase(surveyCase, index, SURVEY_CASES.length, trueSupportPct, this.phraseSelections);
    this.ui.updatePhraseSelections(this.phraseSelections, this.computeNeutralityPct(surveyCase));
    this.ui.updateHud(this.reputation, this.probation, this.score, this.timeRemaining);
    this.syncActionGates();

    // Sync grid rect on next animation frame after DOM layout settles
    requestAnimationFrame(() => this.deskScene.syncGridRectFromDom());
  }

  private runSimulation(method: SamplingMethod): void {
    if (this.screen !== 'playing') return;
    this.sfx.unlockAndStartBgm();
    const draw = runSampleDraw(this.currentDots, this.currentTruePct, method, this.simRng);
    this.drawHistory.push(draw);
    this.deskScene.animateDraw(draw);
    this.ui.updateDrawReadout(draw, this.drawHistory);
    this.syncActionGates();
  }

  private selectVerdict(verdict: AuditVerdict): void {
    if (this.screen !== 'playing') return;
    this.sfx.unlockAndStartBgm();
    this.sfx.playPhraseSwap();
    this.selectedVerdict = verdict;
    this.ui.updateVerdictSelection(verdict);
    this.syncActionGates();
  }

  private selectPhraseOption(segmentId: string, optionIndex: number): void {
    if (this.screen !== 'playing') return;
    this.sfx.unlockAndStartBgm();
    this.sfx.playPhraseSwap();
    this.phraseSelections[segmentId] = optionIndex;
    const c = SURVEY_CASES[this.caseIndex];
    const neutrality = this.computeNeutralityPct(c);
    this.ui.updatePhraseSelections(this.phraseSelections, neutrality);
    this.syncActionGates();
  }

  private computeNeutralityPct(surveyCase: SurveyCase): number {
    const editable = surveyCase.questionSegments.filter((s) => s.kind === 'editable' && s.id && s.options);
    if (editable.length === 0) return 100;
    let pts = 0;
    for (const seg of editable) {
      const idx = this.phraseSelections[seg.id!] ?? 0;
      const opt = seg.options![idx] ?? seg.options![0];
      if (opt.tone === 'neutral') pts += 1;
      else if (opt.tone === 'slanted') pts += 0.5;
    }
    return Math.round((pts / editable.length) * 100);
  }

  private isOversightEligible(): boolean {
    const c = SURVEY_CASES[this.caseIndex];
    const ranProposed = this.drawHistory.some((d) => d.method === c.proposedMethod);
    const ranUnbiased = this.drawHistory.some(
      (d) => d.method === 'simple_random' || d.method === 'stratified',
    );
    return ranProposed && ranUnbiased;
  }

  private certifyOversight(): void {
    if (!this.isOversightEligible()) return;
    this.sfx.playStamp();
    this.oversightCertified = true;
    this.syncActionGates();
  }

  private syncActionGates(): void {
    const c = SURVEY_CASES[this.caseIndex];
    this.ui.updateActionGates({
      drawsRun: this.drawHistory.length,
      hasVerdict: this.selectedVerdict !== null,
      neutralityPct: this.computeNeutralityPct(c),
      probation: this.probation,
      oversightEligible: this.isOversightEligible(),
      oversightCertified: this.oversightCertified,
    });
  }

  private submitAudit(timedOut: boolean): void {
    if (this.screen !== 'playing') return;
    const c = SURVEY_CASES[this.caseIndex];
    const neutralityPct = this.computeNeutralityPct(c);
    const questionNeutral = neutralityPct >= 100;

    let samplingCorrect = false;
    let stratifiedBonus = 0;
    if (!timedOut && this.selectedVerdict) {
      if (c.proposedIsValid) {
        samplingCorrect = this.selectedVerdict === 'approve';
      } else {
        samplingCorrect =
          this.selectedVerdict === 'switch_random' || this.selectedVerdict === 'switch_stratified';
        if (this.selectedVerdict === 'switch_stratified' && c.preferredMethod === 'stratified') {
          stratifiedBonus = 150;
        }
      }
    }

    const passed = !timedOut && samplingCorrect && questionNeutral;
    let scoreEarned = 0;
    let reputationDelta = 0;
    let diagnostic = '';

    if (passed) {
      const timeBonus = Math.round(this.timeRemaining * 4);
      scoreEarned = 500 + stratifiedBonus + timeBonus;
      reputationDelta = 15;
      this.reputation = Math.min(100, this.reputation + reputationDelta);
      diagnostic =
        stratifiedBonus > 0
          ? 'Outstanding audit! Switching to Stratified Random minimized error across all 3 demographic strata (+150 precision bonus).'
          : 'Clean methodology audit! Your unbiased sampling ruling and neutral wording earned front-page credibility.';
      this.sfx.playStamp();
      this.sfx.playPressChime();
      this.deskScene.playStampEffect();
    } else {
      scoreEarned = samplingCorrect || questionNeutral ? 100 : 0;
      reputationDelta = -30;
      this.reputation = Math.max(0, this.reputation + reputationDelta);
      if (timedOut) {
        diagnostic = 'Missed the morning print deadline! The unedited draft went to press as-is.';
      } else if (!samplingCorrect && !questionNeutral) {
        diagnostic = `${c.retractionReasonSampling} Also: ${c.retractionReasonQuestion}`;
      } else if (!samplingCorrect) {
        diagnostic = c.retractionReasonSampling;
      } else {
        diagnostic = c.retractionReasonQuestion;
      }
      this.sfx.playRetraction();
    }

    this.score += scoreEarned;

    const wasProbation = this.probation;
    this.probation = this.reputation > 0 && this.reputation < 50;
    if (!wasProbation && this.probation) {
      this.sfx.playProbationAlert();
      diagnostic += ' Institute placed on BUREAUCRATIC PROBATION until Reputation returns to 50%+.';
    }

    const outcome: CaseOutcome = {
      caseId: c.id,
      title: c.title,
      passed,
      samplingCorrect,
      questionNeutral,
      timedOut,
      scoreEarned,
      reputationDelta,
      headline: passed ? c.balancedHeadline : c.skewedHeadline,
      deck: passed ? c.balancedDeck : c.skewedDeck,
      diagnostic,
    };
    this.outcomes.push(outcome);

    this.screen = 'headline';
    this.ui.updateHud(this.reputation, this.probation, this.score, this.timeRemaining);
    this.ui.showHeadlineModal(outcome, this.caseIndex >= SURVEY_CASES.length - 1, this.reputation);
  }

  private advanceAfterHeadline(): void {
    if (this.screen !== 'headline') return;
    if (this.reputation <= 0 || this.caseIndex >= SURVEY_CASES.length - 1) {
      this.screen = 'gameover';
      const casesPassed = this.outcomes.filter((o) => o.passed).length;
      this.ui.showSummaryModal({
        shuttered: this.reputation <= 0,
        score: this.score,
        reputation: this.reputation,
        casesPassed,
        totalCases: SURVEY_CASES.length,
        outcomes: this.outcomes,
      });
      return;
    }

    this.screen = 'playing';
    this.ui.showDesk();
    this.loadCase(this.caseIndex + 1);
  }

  private getSnapshot(): GameStateSnapshot {
    const c = SURVEY_CASES[this.caseIndex] ?? SURVEY_CASES[0];
    return {
      screen: this.screen,
      score: this.score,
      lives: Math.max(0, Math.ceil(this.reputation / 30)),
      reputation: this.reputation,
      probation: this.probation,
      caseIndex: this.caseIndex,
      totalCases: SURVEY_CASES.length,
      timeRemaining: Math.round(this.timeRemaining * 10) / 10,
      neutralityPct: this.computeNeutralityPct(c),
      selectedVerdict: this.selectedVerdict,
      drawsRun: this.drawHistory.length,
      casesPassed: this.outcomes.filter((o) => o.passed).length,
      player: {
        role: 'Chief Survey Methodologist',
        reputation: this.reputation,
        probation: this.probation,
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
      startGame() {
        self.startGame();
      },
    };
  }
}

void document.fonts.ready.then(() => {
  new SurveyBiasAuditorGame();
});
