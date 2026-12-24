import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { BlueprintAudio } from './audio';
import { PuzzleDeck } from './puzzles';
import { BlueprintRenderer } from './renderer';
import type { GameScreen, GameStateSnapshot, Puzzle, SavedRecords, TargetNode } from './types';

const SPRINT_DURATION = 60.0;
const STORAGE_KEY = 'blueprint_angle_sprint_records_v1';
const DEFAULT_RECORDS: SavedRecords = {
  schemaVersion: 1,
  bestScore: 0,
  bestCombo: 0,
  totalSolved: 0,
};

class BlueprintAngleSprint {
  private canvas: HTMLCanvasElement;
  private renderer: BlueprintRenderer;
  private audio: BlueprintAudio;
  private deck: PuzzleDeck;

  private screen: GameScreen = 'title';
  private paused = false;
  private rafId = 0;
  private lastTimestamp = 0;

  // Sprint state
  private timeLeft = SPRINT_DURATION;
  private lastWholeSecond = 60;
  private score = 0;
  private combo = 1;
  private maxCombo = 1;
  private solvedCount = 0;
  private correctClicks = 0;
  private wrongClicks = 0;
  private records: SavedRecords = { ...DEFAULT_RECORDS };

  // Active puzzle state
  private puzzle: Puzzle | null = null;
  private activeNodeId: string | null = null;
  private nextPuzzleDelay = 0;
  private wrongChoices = new Set<number>();

  // Gamepad edge-detection state
  private prevGamepadButtons: boolean[] = [];

  // DOM elements
  private hudEl: HTMLElement;
  private timerBarFill: HTMLElement;
  private timerText: HTMLElement;
  private scoreText: HTMLElement;
  private comboBadge: HTMLElement;
  private comboText: HTMLElement;
  private solvedText: HTMLElement;
  private muteBtn: HTMLButtonElement;

  private dockEl: HTMLElement;
  private promptText: HTMLElement;
  private theoremPill: HTMLElement;
  private chipButtons: HTMLButtonElement[];

  private titleOverlay: HTMLElement;
  private titleBestEl: HTMLElement;
  private startBtn: HTMLButtonElement;

  private resultsOverlay: HTMLElement;
  private resScore: HTMLElement;
  private resBest: HTMLElement;
  private resMaxCombo: HTMLElement;
  private resAccuracy: HTMLElement;
  private resSolved: HTMLElement;
  private resNewBestBadge: HTMLElement;
  private playAgainBtn: HTMLButtonElement;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.renderer = new BlueprintRenderer(this.canvas);
    this.audio = new BlueprintAudio();
    this.deck = new PuzzleDeck();

    this.hudEl = document.getElementById('hud')!;
    this.timerBarFill = document.getElementById('timer-bar-fill')!;
    this.timerText = document.getElementById('timer-text')!;
    this.scoreText = document.getElementById('score-text')!;
    this.comboBadge = document.getElementById('combo-badge')!;
    this.comboText = document.getElementById('combo-text')!;
    this.solvedText = document.getElementById('solved-text')!;
    this.muteBtn = document.getElementById('mute-btn') as HTMLButtonElement;

    this.dockEl = document.getElementById('answer-dock')!;
    this.promptText = document.getElementById('prompt-text')!;
    this.theoremPill = document.getElementById('theorem-pill')!;
    this.chipButtons = [0, 1, 2, 3].map(
      (i) => document.getElementById(`chip-${i}`) as HTMLButtonElement,
    );

    this.titleOverlay = document.getElementById('title-overlay')!;
    this.titleBestEl = document.getElementById('title-best')!;
    this.startBtn = document.getElementById('start-btn') as HTMLButtonElement;

    this.resultsOverlay = document.getElementById('results-overlay')!;
    this.resScore = document.getElementById('res-score')!;
    this.resBest = document.getElementById('res-best')!;
    this.resMaxCombo = document.getElementById('res-max-combo')!;
    this.resAccuracy = document.getElementById('res-accuracy')!;
    this.resSolved = document.getElementById('res-solved')!;
    this.resNewBestBadge = document.getElementById('res-new-best')!;
    this.playAgainBtn = document.getElementById('play-again-btn') as HTMLButtonElement;

    this.bindEvents();
    this.updateMuteButton();
    this.hydrateRecords();
    this.registerWindowHandle();
    this.updateScreenVisibility();

    // Wait for offline fonts before first crisp canvas render
    const startLoop = () => {
      this.renderer.resize();
      this.lastTimestamp = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(startLoop, startLoop);
    } else {
      startLoop();
    }
  }

  private async hydrateRecords(): Promise<void> {
    try {
      const saved = await loadState<SavedRecords>(STORAGE_KEY, DEFAULT_RECORDS);
      if (saved && typeof saved === 'object') {
        this.records = {
          schemaVersion: 1,
          bestScore: Number.isFinite(saved.bestScore) ? saved.bestScore : 0,
          bestCombo: Number.isFinite(saved.bestCombo) ? saved.bestCombo : 0,
          totalSolved: Number.isFinite(saved.totalSolved) ? saved.totalSolved : 0,
        };
      }
    } catch {
      this.records = { ...DEFAULT_RECORDS };
    }
    this.updateTitleBest();
  }

  private updateTitleBest(): void {
    if (this.records.bestScore > 0) {
      this.titleBestEl.textContent = `BEST SPRINT: ${this.records.bestScore.toLocaleString()} PTS  •  MAX ${this.records.bestCombo}x`;
      this.titleBestEl.classList.remove('hidden');
    } else {
      this.titleBestEl.classList.add('hidden');
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.renderer.resize());

    this.startBtn.addEventListener('click', () => {
      void this.audio.unlockAndStartBgm();
      this.audio.playBlip();
      this.startSprint();
    });

    this.playAgainBtn.addEventListener('click', () => {
      void this.audio.unlockAndStartBgm();
      this.audio.playBlip();
      this.startSprint();
    });

    this.muteBtn.addEventListener('click', () => {
      void this.audio.unlockAndStartBgm();
      this.audio.toggleMute();
      this.updateMuteButton();
    });

    this.chipButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        void this.audio.unlockAndStartBgm();
        this.answerChoice(idx);
      });
    });

    // Clicking directly on an unlocked "?" node on the diagram selects it
    this.canvas.addEventListener('pointerdown', (ev) => {
      if (this.screen !== 'playing' || !this.puzzle) return;
      void this.audio.unlockAndStartBgm();
      const hit = this.renderer.hitTestNode(ev.clientX, ev.clientY, this.puzzle);
      if (hit && hit.id !== this.activeNodeId) {
        this.activeNodeId = hit.id;
        this.wrongChoices.clear();
        this.audio.playBlip();
        this.renderDock();
      }
    });

    window.addEventListener('keydown', (ev) => {
      if (ev.repeat) return;
      const key = ev.key.toLowerCase();

      if (key === 'm') {
        this.audio.toggleMute();
        this.updateMuteButton();
        return;
      }

      if (this.screen === 'title' && (key === 'enter' || key === ' ')) {
        ev.preventDefault();
        void this.audio.unlockAndStartBgm();
        this.audio.playBlip();
        this.startSprint();
        return;
      }

      if (this.screen === 'gameover' && (key === 'enter' || key === ' ')) {
        ev.preventDefault();
        void this.audio.unlockAndStartBgm();
        this.audio.playBlip();
        this.startSprint();
        return;
      }

      if (this.screen === 'playing') {
        if (key === '1' || key === '2' || key === '3' || key === '4') {
          void this.audio.unlockAndStartBgm();
          this.answerChoice(Number(key) - 1);
        }
      }
    });
  }

  private updateMuteButton(): void {
    const muted = this.audio.isMuted();
    this.muteBtn.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
    this.muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    this.muteBtn.classList.toggle('is-muted', muted);
  }

  public startSprint(): void {
    this.screen = 'playing';
    this.paused = false;
    this.timeLeft = SPRINT_DURATION;
    this.lastWholeSecond = Math.ceil(SPRINT_DURATION);
    this.score = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.solvedCount = 0;
    this.correctClicks = 0;
    this.wrongClicks = 0;
    this.nextPuzzleDelay = 0;

    this.deck.reset();
    this.renderer.clearEffects();
    this.loadNextPuzzle();
    this.updateScreenVisibility();
    this.updateHud();
  }

  private loadNextPuzzle(): void {
    this.puzzle = this.deck.next();
    this.renderer.puzzleEnterAnim = 0;
    this.wrongChoices.clear();
    this.theoremPill.classList.remove('visible');
    this.selectFirstUnlockedNode();
    this.renderDock();
  }

  private selectFirstUnlockedNode(): void {
    if (!this.puzzle) {
      this.activeNodeId = null;
      return;
    }
    const next = this.puzzle.nodes.find((n) => {
      if (n.solved) return false;
      if (!n.requires) return true;
      return Boolean(this.puzzle!.nodes.find((req) => req.id === n.requires)?.solved);
    });
    this.activeNodeId = next ? next.id : null;
  }

  private getActiveNode(): TargetNode | null {
    if (!this.puzzle || !this.activeNodeId) return null;
    return this.puzzle.nodes.find((n) => n.id === this.activeNodeId) ?? null;
  }

  public answerChoice(index: number): boolean {
    if (this.screen !== 'playing' || !this.puzzle || this.nextPuzzleDelay > 0) return false;
    const node = this.getActiveNode();
    if (!node || node.solved) return false;
    if (index < 0 || index >= node.choices.length) return false;

    const chosen = node.choices[index];
    if (chosen === node.answer) {
      // Correct match!
      this.correctClicks += 1;
      node.solved = true;
      node.solveAnim = 0;

      const points = 100 * this.combo;
      this.score += points;
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;

      this.audio.playCorrect(this.combo - 1);
      this.renderer.triggerCorrectFeedback();
      this.renderer.spawnSolveBurst(node, '#00F0FF', 24);
      this.renderer.spawnFloatingText(node, `+${points}`, undefined, '#4DFFBE');
      navigator.vibrate?.(12);

      // Flash theorem badge
      this.theoremPill.textContent = `✓ ${node.theorem}`;
      this.theoremPill.classList.add('visible');

      // Check if solving this node unlocked a chained node
      const newlyUnlocked = this.puzzle.nodes.find(
        (n) => !n.solved && n.requires === node.id,
      );
      if (newlyUnlocked) {
        this.renderer.spawnChainBeam(node, newlyUnlocked);
        this.audio.playChainUnlock();
      }

      this.wrongChoices.clear();

      // Check if whole diagram is now solved
      const allSolved = this.puzzle.nodes.every((n) => n.solved);
      if (allSolved) {
        this.solvedCount += 1;
        const clearBonus = 150 * Math.max(1, this.combo - 1);
        this.score += clearBonus;
        this.activeNodeId = null;
        this.nextPuzzleDelay = 0.34;
        this.audio.playDiagramClear();
        this.renderer.spawnDiagramShower();
        this.renderer.spawnFloatingText(
          { x: 0, y: -0.05 },
          `DIAGRAM SOLVED +${clearBonus}`,
          undefined,
          '#00F0FF',
        );
      } else {
        this.selectFirstUnlockedNode();
      }

      this.updateHud();
      this.renderDock();
      return true;
    } else {
      // Wrong click: immediately wipe out active combo chain!
      this.wrongClicks += 1;
      const hadCombo = this.combo > 1;
      this.combo = 1;
      this.wrongChoices.add(index);

      this.audio.playWrong();
      this.renderer.triggerWrongFeedback();
      this.renderer.spawnFloatingText(
        node,
        hadCombo ? 'COMBO RESET' : 'MISMATCH',
        undefined,
        '#FF4B6E',
      );
      navigator.vibrate?.([25, 25, 25]);

      this.updateHud();
      this.renderDock();
      return false;
    }
  }

  public solveActiveCorrectly(): boolean {
    const node = this.getActiveNode();
    if (!node) return false;
    const idx = node.choices.indexOf(node.answer);
    if (idx < 0) return false;
    return this.answerChoice(idx);
  }

  private finishSprint(): void {
    this.screen = 'gameover';
    this.timeLeft = 0;
    this.audio.playFinish();

    const isNewBest = this.score > this.records.bestScore && this.score > 0;
    this.records = {
      schemaVersion: 1,
      bestScore: Math.max(this.records.bestScore, this.score),
      bestCombo: Math.max(this.records.bestCombo, this.maxCombo),
      totalSolved: this.records.totalSolved + this.solvedCount,
    };
    void saveState(STORAGE_KEY, this.records).catch(() => {});

    // Populate results overlay
    const acc = this.getAccuracy();
    this.resScore.textContent = this.score.toLocaleString();
    this.resBest.textContent = this.records.bestScore.toLocaleString();
    this.resMaxCombo.textContent = `${this.maxCombo}x`;
    this.resAccuracy.textContent = `${acc}%`;
    this.resSolved.textContent = `${this.solvedCount}`;
    this.resNewBestBadge.classList.toggle('hidden', !isNewBest);

    this.updateTitleBest();
    this.updateScreenVisibility();
    this.updateHud();
  }

  private getAccuracy(): number {
    const total = this.correctClicks + this.wrongClicks;
    if (total === 0) return 100;
    return Math.round((this.correctClicks / total) * 100);
  }

  private updateScreenVisibility(): void {
    this.titleOverlay.classList.toggle('hidden', this.screen !== 'title');
    this.resultsOverlay.classList.toggle('hidden', this.screen !== 'gameover');
    this.hudEl.classList.toggle('hidden', this.screen === 'title');
    this.dockEl.classList.toggle('hidden', this.screen !== 'playing');
  }

  private updateHud(): void {
    const ratio = Math.max(0, Math.min(1, this.timeLeft / SPRINT_DURATION));
    this.timerBarFill.style.transform = `scaleX(${ratio})`;
    this.timerText.textContent = `${Math.max(0, this.timeLeft).toFixed(1)}s`;

    this.timerBarFill.classList.toggle('is-warn', this.timeLeft <= 15 && this.timeLeft > 8);
    this.timerBarFill.classList.toggle('is-danger', this.timeLeft <= 8);
    this.timerText.classList.toggle('is-danger', this.timeLeft <= 8);

    this.scoreText.textContent = this.score.toLocaleString();
    this.comboText.textContent = `${this.combo}x`;
    this.comboBadge.classList.toggle('is-hot', this.combo >= 4);
    this.comboBadge.classList.toggle('is-blazing', this.combo >= 8);
    this.solvedText.textContent = `${this.solvedCount}`;
  }

  private renderDock(): void {
    const node = this.getActiveNode();
    if (!node) {
      this.promptText.textContent = 'CHAIN COMPLETE — LOADING NEXT BLUEPRINT...';
      this.chipButtons.forEach((btn) => {
        btn.disabled = true;
      });
      return;
    }

    this.promptText.textContent = `SOLVE [ ? ]  •  ${node.prompt}`;
    this.chipButtons.forEach((btn, idx) => {
      const val = node.choices[idx] ?? '';
      const valSpan = btn.querySelector('.chip-val');
      if (valSpan) valSpan.textContent = val;
      const isWrong = this.wrongChoices.has(idx);
      btn.disabled = isWrong || !val;
      btn.classList.toggle('is-wrong', isWrong);
    });
  }

  private pollGamepad(): void {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const pad = pads && pads[0];
    if (!pad) return;

    const pressed = (idx: number): boolean => {
      const cur = Boolean(pad.buttons[idx]?.pressed);
      const prev = Boolean(this.prevGamepadButtons[idx]);
      return cur && !prev;
    };

    if (this.screen === 'playing') {
      // Standard mapping: 0=A, 1=B, 2=X, 3=Y -> chips 0..3
      for (let i = 0; i < 4; i++) {
        if (pressed(i)) {
          void this.audio.unlockAndStartBgm();
          this.answerChoice(i);
        }
      }
    } else if (pressed(0) || pressed(9)) {
      void this.audio.unlockAndStartBgm();
      this.audio.playBlip();
      this.startSprint();
    }

    this.prevGamepadButtons = pad.buttons.map((b) => Boolean(b?.pressed));
  }

  public sim(seconds: number): void {
    const dt = Math.max(0, seconds);
    const stepSize = 1 / 60;
    let remaining = dt;
    while (remaining > 0) {
      const slice = Math.min(stepSize, remaining);
      this.stepSimulation(slice);
      remaining -= slice;
    }
    this.renderer.render(this.puzzle, this.activeNodeId, this.screen !== 'playing');
  }

  private stepSimulation(dt: number): void {
    this.renderer.step(dt, this.puzzle);

    if (this.screen !== 'playing') return;

    if (this.nextPuzzleDelay > 0) {
      this.nextPuzzleDelay -= dt;
      if (this.nextPuzzleDelay <= 0) {
        this.nextPuzzleDelay = 0;
        this.loadNextPuzzle();
      }
    }

    this.timeLeft = Math.max(0, this.timeLeft - dt);
    const whole = Math.ceil(this.timeLeft);
    if (whole < this.lastWholeSecond && whole > 0 && whole <= 10) {
      this.audio.playTick(whole <= 5);
    }
    this.lastWholeSecond = whole;

    if (this.timeLeft <= 0) {
      this.finishSprint();
      return;
    }

    this.updateHud();
  }

  private loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), 0.1);

    this.pollGamepad();
    if (!this.paused) {
      this.stepSimulation(dt);
    }
    this.renderer.render(this.puzzle, this.activeNodeId, this.screen !== 'playing');
    this.rafId = requestAnimationFrame(this.loop);
  };

  private getStateSnapshot(): GameStateSnapshot {
    return {
      screen: this.screen,
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      timeLeft: Math.round(this.timeLeft * 100) / 100,
      solvedCount: this.solvedCount,
      correctClicks: this.correctClicks,
      wrongClicks: this.wrongClicks,
      accuracy: this.getAccuracy(),
      activePuzzleId: this.puzzle?.id ?? null,
      activeCategory: this.puzzle?.category ?? null,
      activeNodeId: this.activeNodeId,
      bestScore: this.records.bestScore,
      muted: this.audio.isMuted(),
    };
  }

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state() {
        return self.getStateSnapshot();
      },
      sim(seconds: number) {
        self.sim(seconds);
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
        self.lastTimestamp = performance.now();
      },
      start() {
        self.startSprint();
      },
      restart() {
        self.startSprint();
      },
      answerChoice(index: number) {
        return self.answerChoice(index);
      },
      solveActiveCorrectly() {
        return self.solveActiveCorrectly();
      },
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new BlueprintAngleSprint();
});
