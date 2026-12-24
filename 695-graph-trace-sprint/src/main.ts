import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { AmbientLabCanvas } from './ambientCanvas';
import { LabAudio } from './audioManager';
import { DOSSIERS } from './dossiers';
import { GraphRenderer } from './graphRenderer';
import {
  Dossier,
  DossierQuestion,
  GameStateSnapshot,
  PersistentRecord,
  QuestionKind,
  ScreenName,
  SkillTally,
  TableFigure,
} from './types';

const QUESTION_TIME_LIMIT = 20.0;
const BLUE_CONFIRM_DURATION = 0.28;
const FEEDBACK_CORRECT_DURATION = 0.95;
const FEEDBACK_WRONG_DURATION = 1.25;
const TIMEOUT_PENALTY = 50;

const DEFAULT_RECORD: PersistentRecord = {
  bestScore: 0,
  bestAccuracy: 0,
  sprintsCompleted: 0,
};

interface FlatQuestionItem {
  dossierIndex: number;
  dossier: Dossier;
  question: DossierQuestion;
}

class GraphTraceSprintApp {
  private ambient: AmbientLabCanvas;
  private audio: LabAudio;
  private fig1Graph: GraphRenderer;
  private fig2Graph: GraphRenderer;

  private items: FlatQuestionItem[] = [];
  private record: PersistentRecord = { ...DEFAULT_RECORD };

  private screen: ScreenName = 'title';
  private paused = false;
  private currentIndex = 0;
  private score = 0;
  private streak = 0;
  private bestStreak = 0;
  private correctCount = 0;
  private answeredCount = 0;
  private timeouts = 0;
  private timeRemaining = QUESTION_TIME_LIMIT;
  private lastTickSecond = 6;
  private phase: 'answering' | 'confirming' | 'feedback' = 'answering';
  private phaseTimer = 0;
  private selectedChoice = -1;
  private activeTab: 1 | 2 = 1;
  private lastTrace = { x: 0, y: 0 };
  private skills: Record<QuestionKind, SkillTally> = {
    'variable-tag': { correct: 0, total: 0 },
    'trend-interpolate': { correct: 0, total: 0 },
    'flawed-conclusion': { correct: 0, total: 0 },
  };

  // DOM elements
  private titleScreen = document.getElementById('title-screen') as HTMLElement;
  private playScreen = document.getElementById('play-screen') as HTMLElement;
  private summaryScreen = document.getElementById('summary-screen') as HTMLElement;

  private titleBestBadge = document.getElementById('title-best-badge') as HTMLElement;
  private titleControlHint = document.getElementById('title-control-hint') as HTMLElement;
  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;

  private hudDossier = document.getElementById('hud-dossier') as HTMLElement;
  private hudScore = document.getElementById('hud-score') as HTMLElement;
  private hudStreak = document.getElementById('hud-streak') as HTMLElement;
  private hudAccuracy = document.getElementById('hud-accuracy') as HTMLElement;
  private hudTimerText = document.getElementById('hud-timer-text') as HTMLElement;
  private hudTimerFill = document.getElementById('hud-timer-fill') as HTMLElement;

  private dossierCode = document.getElementById('dossier-code') as HTMLElement;
  private dossierTitle = document.getElementById('dossier-title') as HTMLElement;
  private tabFig1 = document.getElementById('tab-fig1') as HTMLButtonElement;
  private tabFig2 = document.getElementById('tab-fig2') as HTMLButtonElement;
  private fig1Card = document.getElementById('fig1-card') as HTMLElement;
  private fig2Card = document.getElementById('fig2-card') as HTMLElement;
  private fig1Title = document.getElementById('fig1-title') as HTMLElement;
  private fig1Tip = document.getElementById('fig1-tip') as HTMLElement;
  private fig2Title = document.getElementById('fig2-title') as HTMLElement;
  private fig2Tip = document.getElementById('fig2-tip') as HTMLElement;
  private fig2GraphStage = document.getElementById('fig2-graph-stage') as HTMLElement;
  private fig2TableStage = document.getElementById('fig2-table-stage') as HTMLElement;

  private qTypeBadge = document.getElementById('q-type-badge') as HTMLElement;
  private qCounter = document.getElementById('q-counter') as HTMLElement;
  private qBrief = document.getElementById('q-brief') as HTMLElement;
  private qPrompt = document.getElementById('q-prompt') as HTMLElement;
  private choicesList = document.getElementById('choices-list') as HTMLElement;
  private feedbackBar = document.getElementById('feedback-bar') as HTMLElement;
  private feedbackText = document.getElementById('feedback-text') as HTMLElement;
  private feedbackDelta = document.getElementById('feedback-delta') as HTMLElement;

  private summaryRank = document.getElementById('summary-rank') as HTMLElement;
  private sumScore = document.getElementById('sum-score') as HTMLElement;
  private sumBest = document.getElementById('sum-best') as HTMLElement;
  private sumAccuracy = document.getElementById('sum-accuracy') as HTMLElement;
  private sumStreak = document.getElementById('sum-streak') as HTMLElement;
  private sumSkillVar = document.getElementById('sum-skill-var') as HTMLElement;
  private sumSkillTrend = document.getElementById('sum-skill-trend') as HTMLElement;
  private sumSkillFlawed = document.getElementById('sum-skill-flawed') as HTMLElement;
  private sumTimeouts = document.getElementById('sum-timeouts') as HTMLElement;

  private choiceButtons: HTMLButtonElement[] = [];
  private prevGamepadButtons: boolean[] = [];
  private lastRafTime = 0;

  constructor() {
    for (let dIdx = 0; dIdx < DOSSIERS.length; dIdx++) {
      const dossier = DOSSIERS[dIdx];
      for (const q of dossier.questions) {
        this.items.push({ dossierIndex: dIdx, dossier, question: q });
      }
    }

    const ambientCanvas = document.getElementById('ambient-canvas') as HTMLCanvasElement;
    const fig1Canvas = document.getElementById('fig1-canvas') as HTMLCanvasElement;
    const fig2Canvas = document.getElementById('fig2-canvas') as HTMLCanvasElement;

    this.ambient = new AmbientLabCanvas(ambientCanvas);
    this.audio = new LabAudio();

    this.fig1Graph = new GraphRenderer(fig1Canvas, {
      onAxisTap: (axis) => this.handleAxisTap(1, axis),
      onTraceMove: (x, y) => {
        this.lastTrace = { x, y };
      },
    });
    this.fig2Graph = new GraphRenderer(fig2Canvas, {
      onAxisTap: (axis) => this.handleAxisTap(2, axis),
      onTraceMove: (x, y) => {
        this.lastTrace = { x, y };
      },
    });

    this.adaptInputCopy();
    this.bindUI();
    this.loadPersistentRecord();
    this.registerWindowHandle();
    this.syncMuteButton();

    window.addEventListener('resize', () => this.handleResize());
    document.fonts?.ready.then(() => {
      this.handleResize();
      this.fig1Graph.render();
      this.fig2Graph.render();
    });

    this.lastRafTime = performance.now();
    requestAnimationFrame((now) => this.loop(now));
  }

  private adaptInputCopy(): void {
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
    if (isCoarse) {
      this.titleControlHint.textContent = 'Drag on graphs to trace • Tap any choice to lock in';
      this.fig1Tip.textContent = 'Drag finger to trace';
    } else {
      this.titleControlHint.textContent = 'Hover graphs to trace • Click choices or press keys 1–4';
      this.fig1Tip.textContent = 'Hover cursor to trace';
    }
  }

  private async loadPersistentRecord(): Promise<void> {
    try {
      const loaded = await loadState<PersistentRecord>('graph_trace_record', DEFAULT_RECORD);
      if (loaded && typeof loaded === 'object') {
        this.record = {
          bestScore: Number.isFinite(loaded.bestScore) ? loaded.bestScore : 0,
          bestAccuracy: Number.isFinite(loaded.bestAccuracy) ? loaded.bestAccuracy : 0,
          sprintsCompleted: Number.isFinite(loaded.sprintsCompleted) ? loaded.sprintsCompleted : 0,
        };
      }
    } catch {
      this.record = { ...DEFAULT_RECORD };
    }
    this.titleBestBadge.textContent = `BEST: ${this.record.bestScore} PTS`;
  }

  private async persistRecord(): Promise<void> {
    try {
      await saveState('graph_trace_record', this.record);
    } catch {
      // Ignore storage failures
    }
  }

  private bindUI(): void {
    this.btnStart.addEventListener('click', () => {
      this.audio.unlockAndStart();
      this.startSprint();
    });

    this.btnPlayAgain.addEventListener('click', () => {
      this.audio.unlockAndStart();
      this.startSprint();
    });

    this.btnMute.addEventListener('click', () => {
      this.audio.unlockAndStart();
      this.audio.toggleMute();
      this.syncMuteButton();
    });

    this.tabFig1.addEventListener('click', () => this.setActiveTab(1));
    this.tabFig2.addEventListener('click', () => this.setActiveTab(2));

    window.addEventListener('keydown', (ev) => {
      if (ev.repeat) return;
      const key = ev.key.toLowerCase();
      if (key === 'm') {
        this.audio.unlockAndStart();
        this.audio.toggleMute();
        this.syncMuteButton();
        return;
      }
      if (this.screen === 'title' && (key === 'enter' || key === ' ')) {
        ev.preventDefault();
        this.audio.unlockAndStart();
        this.startSprint();
        return;
      }
      if (this.screen === 'gameover' && (key === 'enter' || key === ' ')) {
        ev.preventDefault();
        this.audio.unlockAndStart();
        this.startSprint();
        return;
      }
      if (this.screen === 'playing' && this.phase === 'answering') {
        const map: Record<string, number> = {
          '1': 0, a: 0,
          '2': 1, b: 1,
          '3': 2, c: 2,
          '4': 3, d: 3,
        };
        if (key in map) {
          this.audio.unlockAndStart();
          this.selectChoice(map[key]);
        }
      }
    });
  }

  private syncMuteButton(): void {
    const muted = this.audio.isMuted();
    this.btnMute.textContent = muted ? 'SFX OFF' : 'SFX ON';
  }

  private handleResize(): void {
    this.ambient.resize();
    this.fig1Graph.resize();
    this.fig2Graph.resize();
    this.fig1Graph.render();
    this.fig2Graph.render();
  }

  private setActiveTab(tab: 1 | 2): void {
    this.activeTab = tab;
    this.tabFig1.classList.toggle('active', tab === 1);
    this.tabFig2.classList.toggle('active', tab === 2);
    this.fig1Card.classList.toggle('tab-hidden', tab !== 1);
    this.fig2Card.classList.toggle('tab-hidden', tab !== 2);
    requestAnimationFrame(() => {
      this.fig1Graph.resize();
      this.fig2Graph.resize();
      this.fig1Graph.render();
      this.fig2Graph.render();
    });
  }

  private setScreen(next: ScreenName): void {
    this.screen = next;
    this.titleScreen.classList.toggle('active', next === 'title');
    this.playScreen.classList.toggle('active', next === 'playing');
    this.summaryScreen.classList.toggle('active', next === 'gameover');
  }

  public startSprint(): void {
    this.currentIndex = 0;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.correctCount = 0;
    this.answeredCount = 0;
    this.timeouts = 0;
    this.skills = {
      'variable-tag': { correct: 0, total: 0 },
      'trend-interpolate': { correct: 0, total: 0 },
      'flawed-conclusion': { correct: 0, total: 0 },
    };
    this.setScreen('playing');
    this.loadQuestion(0);
    this.audio.playNext();
  }

  private loadQuestion(index: number): void {
    if (index >= this.items.length) {
      this.finishSprint();
      return;
    }

    const prevDossierId = index > 0 ? this.items[index - 1].dossier.id : null;
    const item = this.items[index];
    const { dossier, question } = item;

    this.currentIndex = index;
    this.timeRemaining = QUESTION_TIME_LIMIT;
    this.lastTickSecond = 6;
    this.phase = 'answering';
    this.phaseTimer = 0;
    this.selectedChoice = -1;

    // Header & HUD
    this.dossierCode.textContent = dossier.code;
    this.dossierTitle.textContent = dossier.title;
    this.qBrief.textContent = dossier.brief;
    this.qCounter.textContent = `Q ${index + 1} / ${this.items.length}`;
    this.qPrompt.innerHTML = question.promptHtml;

    // Question type badge
    this.qTypeBadge.className = `q-type-badge ${question.kind}`;
    if (question.kind === 'variable-tag') {
      this.qTypeBadge.textContent = 'VARIABLE TAGGING';
    } else if (question.kind === 'trend-interpolate') {
      this.qTypeBadge.textContent = 'TREND & INTERPOLATION';
    } else {
      this.qTypeBadge.textContent = 'SPOT FLAWED CONCLUSION';
    }

    // Load figures when entering a new dossier
    if (prevDossierId !== dossier.id) {
      this.fig1Title.textContent = dossier.figure1.title;
      this.fig1Graph.setFigure(dossier.figure1);

      this.fig2Title.textContent = dossier.figure2.title;
      if (dossier.figure2.kind === 'graph') {
        this.fig2GraphStage.style.display = 'block';
        this.fig2TableStage.style.display = 'none';
        this.fig2Tip.textContent = 'Trace linked graph';
        this.fig2Graph.setFigure(dossier.figure2);
      } else {
        this.fig2GraphStage.style.display = 'none';
        this.fig2TableStage.style.display = 'flex';
        this.fig2Tip.textContent = 'Linked lab table';
        this.fig2Graph.setFigure(null);
        this.renderTable(dossier.figure2);
      }
    }

    // Axis tagging interactivity
    const isFig1Axis = question.kind === 'variable-tag' && question.axisFigure === 1;
    const isFig2Axis = question.kind === 'variable-tag' && question.axisFigure === 2;
    this.fig1Graph.setAxisInteractive(isFig1Axis);
    this.fig2Graph.setAxisInteractive(isFig2Axis);
    this.fig1Card.classList.toggle('axis-target-active', isFig1Axis);
    this.fig2Card.classList.toggle('axis-target-active', isFig2Axis);

    // On compact phone tab view, auto-focus Fig 2 if prompt specifically targets Figure 2
    if (isFig2Axis || question.promptHtml.includes('Figure 2') && !question.promptHtml.includes('Figures 1')) {
      this.setActiveTab(2);
    } else {
      this.setActiveTab(1);
    }

    // Render choice buttons
    this.choicesList.innerHTML = '';
    this.choiceButtons = [];
    const keys = ['A', 'B', 'C', 'D'];
    question.choices.forEach((choiceText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      btn.innerHTML = `<span class="choice-key">${keys[idx]}</span><span class="choice-text">${choiceText}</span>`;
      btn.addEventListener('click', () => {
        this.audio.unlockAndStart();
        this.selectChoice(idx);
      });
      this.choicesList.appendChild(btn);
      this.choiceButtons.push(btn);
    });

    // Reset feedback bar
    this.feedbackBar.className = 'feedback-bar';
    this.feedbackText.textContent =
      question.kind === 'variable-tag'
        ? 'Tap an axis label directly on the graph or tap a choice.'
        : 'Sweep crosshair over graph to interpolate, then tap once to lock in.';
    this.feedbackDelta.textContent = '';

    this.updateHud();
    requestAnimationFrame(() => this.handleResize());
  }

  private renderTable(table: TableFigure): void {
    const thead = `<thead><tr>${table.headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>`;
    const tbody = `<tbody>${table.rows
      .map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`)
      .join('')}</tbody>`;
    this.fig2TableStage.innerHTML = `<table class="data-table">${thead}${tbody}</table>`;
  }

  private handleAxisTap(figNum: 1 | 2, axis: 'x' | 'y'): void {
    if (this.screen !== 'playing' || this.phase !== 'answering') return;
    const q = this.items[this.currentIndex].question;
    if (q.kind !== 'variable-tag' || q.axisFigure !== figNum || !q.axisChoices) return;
    const choiceIdx = axis === 'x' ? q.axisChoices.xChoiceIndex : q.axisChoices.yChoiceIndex;
    this.audio.unlockAndStart();
    this.selectChoice(choiceIdx);
  }

  public selectChoice(choiceIndex: number): void {
    if (this.screen !== 'playing' || this.phase !== 'answering') return;
    if (choiceIndex < 0 || choiceIndex >= this.choiceButtons.length) return;

    this.selectedChoice = choiceIndex;
    this.phase = 'confirming';
    this.phaseTimer = BLUE_CONFIRM_DURATION;

    // Disable all buttons and light up selected choice in electric blue
    this.choiceButtons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === choiceIndex) {
        btn.classList.add('blue-confirm');
      }
    });

    this.audio.playTapBlue();
    this.ambient.triggerPulse('blue');
    navigator.vibrate?.(12);
    this.feedbackText.textContent = 'Locking in response...';
    this.feedbackDelta.textContent = '';
  }

  private resolveSelection(): void {
    const item = this.items[this.currentIndex];
    const q = item.question;
    const isCorrect = this.selectedChoice === q.correctIndex;

    this.answeredCount += 1;
    this.skills[q.kind].total += 1;

    this.choiceButtons.forEach((btn) => btn.classList.remove('blue-confirm'));

    if (isCorrect) {
      this.correctCount += 1;
      this.skills[q.kind].correct += 1;
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);

      const speedBonus = Math.round(this.timeRemaining * 5);
      const streakBonus = Math.min(4, this.streak - 1) * 20;
      const gained = 100 + speedBonus + streakBonus;
      this.score += gained;

      this.choiceButtons[this.selectedChoice]?.classList.add('correct');
      this.feedbackBar.className = 'feedback-bar correct';
      this.feedbackText.textContent = `Verified: ${q.explanation}`;
      this.feedbackDelta.textContent = `+${gained} PTS`;

      this.audio.playCorrect();
      this.ambient.triggerPulse('emerald');
      this.phase = 'feedback';
      this.phaseTimer = FEEDBACK_CORRECT_DURATION;
    } else {
      this.streak = 0;
      this.choiceButtons[this.selectedChoice]?.classList.add('wrong');
      this.choiceButtons[q.correctIndex]?.classList.add('correct');
      this.feedbackBar.className = 'feedback-bar wrong';
      this.feedbackText.textContent = `Data check: ${q.explanation}`;
      this.feedbackDelta.textContent = '+0 PTS';

      this.audio.playWrong();
      this.ambient.triggerPulse('crimson');
      this.phase = 'feedback';
      this.phaseTimer = FEEDBACK_WRONG_DURATION;
    }

    this.updateHud();
  }

  private handleTimeout(): void {
    const q = this.items[this.currentIndex].question;
    this.answeredCount += 1;
    this.timeouts += 1;
    this.skills[q.kind].total += 1;
    this.streak = 0;
    this.score = Math.max(0, this.score - TIMEOUT_PENALTY);

    this.choiceButtons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === q.correctIndex) {
        btn.classList.add('correct');
      }
    });

    this.feedbackBar.className = 'feedback-bar timeout';
    this.feedbackText.textContent = `Time expired! ${q.explanation}`;
    this.feedbackDelta.textContent = `-${TIMEOUT_PENALTY} PTS`;

    this.audio.playTimeout();
    this.ambient.triggerPulse('crimson');
    this.phase = 'feedback';
    this.phaseTimer = FEEDBACK_WRONG_DURATION;
    this.updateHud();
  }

  private finishSprint(): void {
    const accuracy = this.answeredCount > 0 ? Math.round((this.correctCount / this.answeredCount) * 100) : 0;
    this.record.sprintsCompleted += 1;
    if (this.score > this.record.bestScore) {
      this.record.bestScore = this.score;
    }
    if (accuracy > this.record.bestAccuracy) {
      this.record.bestAccuracy = accuracy;
    }
    this.titleBestBadge.textContent = `BEST: ${this.record.bestScore} PTS`;
    void this.persistRecord();

    // Rank tier
    let rank = 'JUNIOR TECHNICIAN';
    if (accuracy >= 90 && this.timeouts === 0) rank = 'CHIEF LAB ANALYST';
    else if (accuracy >= 75) rank = 'SENIOR RESEARCHER';
    else if (accuracy >= 55) rank = 'DATA SPECIALIST';

    this.summaryRank.textContent = rank;
    this.sumScore.textContent = `${this.score}`;
    this.sumBest.textContent = `${this.record.bestScore}`;
    this.sumAccuracy.textContent = `${accuracy}%`;
    this.sumStreak.textContent = `${this.bestStreak}x`;

    const fmt = (k: QuestionKind) => `${this.skills[k].correct} / ${this.skills[k].total}`;
    this.sumSkillVar.textContent = fmt('variable-tag');
    this.sumSkillTrend.textContent = fmt('trend-interpolate');
    this.sumSkillFlawed.textContent = fmt('flawed-conclusion');
    this.sumTimeouts.textContent = `Unanswered penalties: ${this.timeouts} (-${this.timeouts * TIMEOUT_PENALTY} pts)`;

    this.setScreen('gameover');
    this.audio.playComplete();
  }

  private updateHud(): void {
    const item = this.items[Math.min(this.currentIndex, this.items.length - 1)];
    const accuracy = this.answeredCount > 0 ? Math.round((this.correctCount / this.answeredCount) * 100) : 100;

    this.hudDossier.textContent = `${item.dossierIndex + 1} / ${DOSSIERS.length}`;
    this.hudScore.textContent = `${this.score}`;
    this.hudStreak.textContent = `${this.streak}x`;
    this.hudAccuracy.textContent = `${accuracy}%`;

    const clampedTime = Math.max(0, this.timeRemaining);
    const pct = (clampedTime / QUESTION_TIME_LIMIT) * 100;
    this.hudTimerText.textContent = `${clampedTime.toFixed(1)}s`;
    this.hudTimerFill.style.width = `${pct.toFixed(1)}%`;

    const danger = clampedTime <= 4.0;
    const warn = !danger && clampedTime <= 8.0;
    this.hudTimerText.className = `timer-seconds${danger ? ' danger' : warn ? ' warn' : ''}`;
    this.hudTimerFill.className = `timer-fill${danger ? ' danger' : warn ? ' warn' : ''}`;
  }

  private pollGamepad(): void {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    const pad = pads[0];
    if (!pad) return;

    const pressed = pad.buttons.map((b) => b.pressed);
    const justPressed = (idx: number) => pressed[idx] && !this.prevGamepadButtons[idx];

    if (this.screen === 'title' || this.screen === 'gameover') {
      if (justPressed(0) || justPressed(9)) {
        this.audio.unlockAndStart();
        this.startSprint();
      }
    } else if (this.screen === 'playing' && this.phase === 'answering') {
      if (justPressed(0)) this.selectChoice(0);
      else if (justPressed(1)) this.selectChoice(1);
      else if (justPressed(2)) this.selectChoice(2);
      else if (justPressed(3)) this.selectChoice(3);
    }

    this.prevGamepadButtons = pressed;
  }

  public step(dt: number): void {
    if (this.paused) return;

    this.ambient.update(dt);
    this.fig1Graph.update(dt);
    this.fig2Graph.update(dt);

    if (this.screen === 'playing') {
      if (this.phase === 'answering') {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        const secCeil = Math.ceil(this.timeRemaining);
        if (secCeil <= 5 && secCeil >= 1 && secCeil < this.lastTickSecond) {
          this.lastTickSecond = secCeil;
          this.audio.playTick();
        }
        this.updateHud();
        if (this.timeRemaining <= 0) {
          this.handleTimeout();
        }
      } else if (this.phase === 'confirming') {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this.resolveSelection();
        }
      } else if (this.phase === 'feedback') {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this.loadQuestion(this.currentIndex + 1);
          if (this.screen === 'playing') {
            this.audio.playNext();
          }
        }
      }
    }
  }

  private renderAll(): void {
    this.ambient.render(this.screen === 'title');
    if (this.screen === 'playing') {
      this.fig1Graph.render();
      this.fig2Graph.render();
    }
  }

  private loop(now: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastRafTime) / 1000));
    this.lastRafTime = now;
    this.pollGamepad();
    this.step(dt);
    this.renderAll();
    requestAnimationFrame((t) => this.loop(t));
  }

  private getSnapshot(): GameStateSnapshot {
    const item = this.items[Math.min(this.currentIndex, this.items.length - 1)];
    const accuracy = this.answeredCount > 0 ? Math.round((this.correctCount / this.answeredCount) * 100) : 100;
    return {
      screen: this.screen,
      score: this.score,
      bestScore: this.record.bestScore,
      streak: this.streak,
      bestStreak: this.bestStreak,
      accuracy,
      lives: Math.max(0, 3 - this.timeouts),
      dossierIndex: item ? item.dossierIndex : 0,
      dossierCount: DOSSIERS.length,
      questionIndex: this.currentIndex,
      totalQuestions: this.items.length,
      timeRemaining: Math.round(this.timeRemaining * 100) / 100,
      phase: this.phase,
      timeouts: this.timeouts,
      player: {
        x: Math.round(this.lastTrace.x * 100) / 100,
        y: Math.round(this.lastTrace.y * 100) / 100,
        activeFigure: this.activeTab,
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
        const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.step(dt);
        }
        self.renderAll();
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      startSprint() {
        self.startSprint();
      },
      selectChoice(index: number) {
        self.selectChoice(index);
      },
      toggleMute() {
        const m = self.audio.toggleMute();
        self.syncMuteButton();
        return m;
      },
    };
  }
}

new GraphTraceSprintApp();
