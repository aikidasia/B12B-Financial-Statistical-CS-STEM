import Phaser from 'phaser';
import { createAudio } from '@pillowfort/web-kit/audio';
import { loadState, saveState, registerAutoSave } from '@pillowfort/web-kit/platform';
import { LEVELS } from './levels';
import { FlowchartInterpreter } from './engine/interpreter';
import { FlowchartView } from './ui/flowchartView';
import { WatchView } from './ui/watchView';
import { GridScene } from './scenes/GridScene';
import type { GameHandle, GameProgressSave, GameStateSnapshot, StepEvent } from './types';

const DEFAULT_SAVE: GameProgressSave = {
  schemaVersion: 1,
  completedLevels: [],
  currentLevelIndex: 0,
  totalPatchesApplied: 0,
};

const AUDIO_TRACKS = {
  bgm: 'assets/audio/bgm_logic.mp3',
  step: 'assets/audio/sfx_step.wav',
  move: 'assets/audio/sfx_move.wav',
  var_update: 'assets/audio/sfx_var_update.wav',
  patch: 'assets/audio/sfx_patch.wav',
  error: 'assets/audio/sfx_error.wav',
  victory: 'assets/audio/sfx_victory.wav',
  pickup: 'assets/audio/sfx_pickup.wav',
};

class LoopTraceApp {
  private screen: 'title' | 'playing' | 'gameover' = 'title';
  private levelIndex = 0;
  private save: GameProgressSave = { ...DEFAULT_SAVE, completedLevels: [] };
  private interpreter: FlowchartInterpreter;
  private gridScene: GridScene;
  private phaserGame: Phaser.Game;
  private flowchartView: FlowchartView;
  private watchView: WatchView;
  private audio = createAudio({ bgmVolume: 0.28, sfxVolume: 0.72, defaultSfxMinGapMs: 35 });

  private isAutoRunning = false;
  private speedMultiplier = 1;
  private autoRunAccum = 0;
  private audioStarted = false;
  private lastRafTime = 0;
  private gamepadPrevButtons: boolean[] = [];

  // DOM elements
  private titleOverlay: HTMLElement;
  private startBtn: HTMLButtonElement;
  private levelPillsContainer: HTMLElement;
  private levelTitleEl: HTMLElement;
  private levelConceptEl: HTMLElement;
  private briefingEl: HTMLElement;
  private alertBoxEl: HTMLElement;
  private alertTitleEl: HTMLElement;
  private alertMsgEl: HTMLElement;
  private btnStep: HTMLButtonElement;
  private btnRun: HTMLButtonElement;
  private btnReset: HTMLButtonElement;
  private btnSpeed: HTMLButtonElement;
  private btnMute: HTMLButtonElement;
  private victoryModal: HTMLElement;
  private victorySummaryEl: HTMLElement;
  private btnNextLevel: HTMLButtonElement;
  private btnReplayLevel: HTMLButtonElement;

  constructor() {
    this.titleOverlay = this.mustEl('title-overlay');
    this.startBtn = this.mustEl('btn-start') as HTMLButtonElement;
    this.levelPillsContainer = this.mustEl('level-pills');
    this.levelTitleEl = this.mustEl('level-title');
    this.levelConceptEl = this.mustEl('level-concept');
    this.briefingEl = this.mustEl('level-briefing');
    this.alertBoxEl = this.mustEl('diagnostic-alert');
    this.alertTitleEl = this.mustEl('alert-title');
    this.alertMsgEl = this.mustEl('alert-message');
    this.btnStep = this.mustEl('btn-step') as HTMLButtonElement;
    this.btnRun = this.mustEl('btn-run') as HTMLButtonElement;
    this.btnReset = this.mustEl('btn-reset') as HTMLButtonElement;
    this.btnSpeed = this.mustEl('btn-speed') as HTMLButtonElement;
    this.btnMute = this.mustEl('btn-mute') as HTMLButtonElement;
    this.victoryModal = this.mustEl('victory-modal');
    this.victorySummaryEl = this.mustEl('victory-summary');
    this.btnNextLevel = this.mustEl('btn-next-level') as HTMLButtonElement;
    this.btnReplayLevel = this.mustEl('btn-replay-level') as HTMLButtonElement;

    this.interpreter = new FlowchartInterpreter(LEVELS[0]);
    this.flowchartView = new FlowchartView(this.mustEl('flowchart-container'), (nodeId) => {
      this.handlePatchNode(nodeId);
    });
    this.watchView = new WatchView(
      this.mustEl('watch-tbody'),
      this.mustEl('watch-iter'),
      this.mustEl('watch-steps'),
      this.mustEl('watch-status')
    );

    this.gridScene = new GridScene();
    this.gridScene.setReadyCallback(() => {
      this.syncGridToInterpreter();
    });

    const gridMount = this.mustEl('grid-canvas-mount');
    this.phaserGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: gridMount,
      width: Math.max(320, gridMount.clientWidth || 520),
      height: Math.max(200, gridMount.clientHeight || 300),
      backgroundColor: '#08101e',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.NO_CENTER,
      },
      render: {
        antialias: true,
        mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
      },
      scene: [this.gridScene],
    });

    this.phaserGame.canvas?.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
    });

    this.bindUIEvents();
    this.registerWindowHandle();
    this.initAsync();
    this.startLoop();
  }

  private mustEl(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing required element #${id}`);
    return el;
  }

  private async initAsync(): Promise<void> {
    // Load audio tracks in background
    this.audio.load(AUDIO_TRACKS).catch(() => {});

    // Hydrate saved progress defensively
    const raw = await loadState<Partial<GameProgressSave>>('looptrace_progress_v1', DEFAULT_SAVE);
    const completed = Array.isArray(raw?.completedLevels)
      ? raw.completedLevels.filter((n): n is number => Number.isFinite(n))
      : [];
    const idx =
      Number.isFinite(raw?.currentLevelIndex) &&
      (raw.currentLevelIndex as number) >= 0 &&
      (raw.currentLevelIndex as number) < LEVELS.length
        ? (raw.currentLevelIndex as number)
        : 0;

    this.save = {
      schemaVersion: 1,
      completedLevels: Array.from(new Set(completed)),
      currentLevelIndex: idx,
      totalPatchesApplied: Number.isFinite(raw?.totalPatchesApplied) ? (raw.totalPatchesApplied as number) : 0,
    };

    registerAutoSave(
      () => ({
        looptrace_progress_v1: {
          ...this.save,
          currentLevelIndex: this.levelIndex,
        },
      }),
      { intervalMs: 10000 }
    );

    this.renderLevelPills();
    this.loadLevel(this.save.currentLevelIndex, false);
    this.updateMuteUI();
  }

  private unlockAudioOnce(): void {
    if (this.audioStarted) return;
    this.audioStarted = true;
    this.audio.unlock().then(() => {
      if (!this.audio.isMuted()) {
        this.audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 400 });
      }
    }).catch(() => {});
  }

  private bindUIEvents(): void {
    const startAction = (ev?: Event) => {
      if (ev) ev.stopPropagation();
      this.unlockAudioOnce();
      this.startGame();
    };

    this.startBtn.addEventListener('click', startAction);
    this.titleOverlay.addEventListener('click', startAction);
    this.titleOverlay.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'touch') {
        startAction(ev);
      }
    });

    this.btnStep.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.stepOnce();
    });

    this.btnRun.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.toggleRun();
    });

    this.btnReset.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.resetRun();
    });

    this.btnSpeed.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
      this.btnSpeed.textContent = `${this.speedMultiplier}x`;
      this.audio.playSfx('step', { rate: 1.25 });
    });

    this.btnMute.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.audio.toggleMute();
      if (!this.audio.isMuted()) {
        this.audio.playBgm('bgm', { loop: true, volume: 0.28, fadeMs: 250 });
      }
      this.updateMuteUI();
    });

    this.btnNextLevel.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.victoryModal.classList.add('hidden');
      const next = (this.levelIndex + 1) % LEVELS.length;
      this.loadLevel(next, true);
    });

    this.btnReplayLevel.addEventListener('click', () => {
      this.unlockAudioOnce();
      this.victoryModal.classList.add('hidden');
      this.resetRun();
    });

    window.addEventListener('keydown', (ev) => {
      if (this.screen === 'title') {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          startAction();
        }
        return;
      }
      if (ev.target instanceof HTMLElement && ev.target.closest('.fc-patchable')) {
        return;
      }
      if (ev.key === ' ' || ev.key === 'ArrowRight') {
        ev.preventDefault();
        this.unlockAudioOnce();
        this.stepOnce();
      } else if (ev.key === 'r' || ev.key === 'R') {
        ev.preventDefault();
        this.unlockAudioOnce();
        this.resetRun();
      } else if (ev.key === 'p' || ev.key === 'P' || ev.key === 'Enter') {
        ev.preventDefault();
        this.unlockAudioOnce();
        this.toggleRun();
      }
    });
  }

  private updateMuteUI(): void {
    const muted = this.audio.isMuted();
    this.btnMute.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
    this.btnMute.setAttribute('aria-pressed', String(!muted));
  }

  public startGame(): void {
    this.screen = 'playing';
    document.body.classList.remove('is-title');
    this.titleOverlay.classList.add('hidden');
    this.syncWindowState();
  }

  private renderLevelPills(): void {
    this.levelPillsContainer.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-pill';
      const done = this.save.completedLevels.includes(lvl.id);
      if (idx === this.levelIndex) btn.classList.add('is-current');
      if (done) btn.classList.add('is-done');
      btn.textContent = done ? `${lvl.code} ✓` : lvl.code;
      btn.title = `${lvl.code}: ${lvl.title}`;
      btn.addEventListener('click', () => {
        this.unlockAudioOnce();
        this.loadLevel(idx, true);
      });
      this.levelPillsContainer.appendChild(btn);
    });
  }

  public loadLevel(index: number, playClick = true): void {
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, index));
    this.levelIndex = clamped;
    this.save.currentLevelIndex = clamped;
    this.isAutoRunning = false;
    this.autoRunAccum = 0;
    this.victoryModal.classList.add('hidden');

    const level = LEVELS[clamped];
    this.interpreter.loadLevel(level);

    this.levelTitleEl.textContent = `${level.code}: ${level.title}`;
    this.levelConceptEl.textContent = level.concept;
    this.briefingEl.textContent = level.briefing;

    this.flowchartView.render(
      level,
      this.interpreter.patches,
      this.interpreter.currentNodeId,
      this.interpreter.frozenNodeIds,
      this.interpreter.status
    );
    this.watchView.initLevel(level, this.interpreter.vars);
    this.syncGridToInterpreter();
    this.hideAlert();
    this.updateRunButtonUI();
    this.renderLevelPills();
    this.syncWindowState();

    if (playClick) {
      this.audio.playSfx('step', { rate: 1.1 });
    }
  }

  private syncGridToInterpreter(): void {
    this.gridScene.buildLevel(this.interpreter.level, this.interpreter.bot);
  }

  public handlePatchNode(nodeId: string, explicitValue?: string): void {
    this.unlockAudioOnce();
    const ok = this.interpreter.cyclePatch(nodeId, explicitValue);
    if (!ok) return;

    this.isAutoRunning = false;
    this.autoRunAccum = 0;
    this.victoryModal.classList.add('hidden');
    this.save.totalPatchesApplied += 1;

    this.audio.playSfx('patch');

    this.flowchartView.render(
      this.interpreter.level,
      this.interpreter.patches,
      this.interpreter.currentNodeId,
      this.interpreter.frozenNodeIds,
      this.interpreter.status
    );
    this.watchView.initLevel(this.interpreter.level, this.interpreter.vars);
    this.syncGridToInterpreter();
    this.showAlert('info', 'PATCH APPLIED', 'Flowchart reset with your fix. Press STEP or RUN to trace!');
    this.updateRunButtonUI();
    this.syncWindowState();
  }

  public resetRun(): void {
    this.isAutoRunning = false;
    this.autoRunAccum = 0;
    this.victoryModal.classList.add('hidden');
    this.interpreter.resetRun();

    this.flowchartView.render(
      this.interpreter.level,
      this.interpreter.patches,
      this.interpreter.currentNodeId,
      this.interpreter.frozenNodeIds,
      this.interpreter.status
    );
    this.watchView.initLevel(this.interpreter.level, this.interpreter.vars);
    this.syncGridToInterpreter();
    this.hideAlert();
    this.updateRunButtonUI();
    this.audio.playSfx('step', { rate: 0.85 });
    this.syncWindowState();
  }

  public toggleRun(): void {
    if (this.interpreter.isTerminal()) {
      this.resetRun();
    }
    this.isAutoRunning = !this.isAutoRunning;
    this.interpreter.status = this.isAutoRunning ? 'running' : 'paused';
    this.autoRunAccum = this.isAutoRunning ? 0.35 : 0; // trigger first step quickly
    this.watchView.update(
      this.interpreter.vars,
      [],
      this.interpreter.iteration,
      this.interpreter.stepCount,
      this.interpreter.status
    );
    this.updateRunButtonUI();
    this.syncWindowState();
  }

  public stepOnce(): void {
    if (this.interpreter.isTerminal()) {
      return;
    }
    this.isAutoRunning = false;
    this.updateRunButtonUI();
    const ev = this.interpreter.step();
    this.handleStepEvent(ev);
  }

  private handleStepEvent(ev: StepEvent): void {
    // Play layered crisp SFX
    if (ev.status === 'victory') {
      this.audio.playSfx('victory');
    } else if (ev.status === 'infinite_loop' || ev.status === 'crashed') {
      this.audio.playSfx('error');
    } else if (ev.status === 'short_stop' || ev.status === 'missing_cargo') {
      this.audio.playSfx('error', { rate: 1.15 });
    } else if (ev.botAction === 'pickup' || ev.botAction === 'load') {
      this.audio.playSfx('pickup');
    } else if (ev.botAction === 'move' || ev.botAction === 'turn') {
      this.audio.playSfx('move');
    } else if (ev.changedVars.length > 0) {
      this.audio.playSfx('var_update');
    } else {
      this.audio.playSfx('step');
    }

    // Re-render flowchart edges if infinite loop froze so loop-back arrow turns red
    if (ev.status === 'infinite_loop') {
      this.flowchartView.render(
        this.interpreter.level,
        this.interpreter.patches,
        ev.nodeId,
        ev.frozenNodeIds ?? [],
        ev.status
      );
    } else {
      this.flowchartView.updateState(
        ev.nodeId,
        this.interpreter.patches,
        ev.frozenNodeIds ?? [],
        ev.status
      );
    }

    this.watchView.update(ev.vars, ev.changedVars, ev.iteration, ev.stepCount, ev.status);
    this.gridScene.applyStepEvent(ev);

    if (ev.status === 'infinite_loop' || ev.status === 'crashed') {
      this.isAutoRunning = false;
      this.updateRunButtonUI();
      this.showAlert('error', ev.alertTitle ?? 'ERROR', ev.alertMessage ?? '');
    } else if (ev.status === 'short_stop' || ev.status === 'missing_cargo') {
      this.isAutoRunning = false;
      this.updateRunButtonUI();
      this.showAlert('warn', ev.alertTitle ?? 'OFF-BY-ONE', ev.alertMessage ?? '');
    } else if (ev.status === 'victory') {
      this.isAutoRunning = false;
      this.updateRunButtonUI();
      this.showAlert('victory', ev.alertTitle ?? 'DELIVERED!', ev.alertMessage ?? '');
      this.recordLevelWin(ev);
    }

    this.syncWindowState();
  }

  private recordLevelWin(ev: StepEvent): void {
    const lvl = this.interpreter.level;
    if (!this.save.completedLevels.includes(lvl.id)) {
      this.save.completedLevels.push(lvl.id);
    }
    saveState('looptrace_progress_v1', this.save).catch(() => {});
    this.renderLevelPills();

    const isLast = this.levelIndex === LEVELS.length - 1;
    this.victorySummaryEl.textContent = `${lvl.code} (${lvl.title}) cleared in ${ev.stepCount} steps!`;
    this.btnNextLevel.textContent = isLast ? 'PLAY FROM L1' : `NEXT: ${LEVELS[this.levelIndex + 1].code}`;

    // Give the delivery-bot time to do its celebratory spin before showing modal
    window.setTimeout(() => {
      if (this.interpreter.status === 'victory') {
        this.victoryModal.classList.remove('hidden');
      }
    }, 900);
  }

  private showAlert(kind: 'info' | 'warn' | 'error' | 'victory', title: string, msg: string): void {
    this.alertBoxEl.className = `diagnostic-alert is-visible alert-${kind}`;
    this.alertTitleEl.textContent = title;
    this.alertMsgEl.textContent = msg;
  }

  private hideAlert(): void {
    this.alertBoxEl.className = 'diagnostic-alert';
    this.alertTitleEl.textContent = '';
    this.alertMsgEl.textContent = '';
  }

  private updateRunButtonUI(): void {
    this.btnRun.textContent = this.isAutoRunning ? 'PAUSE' : 'RUN';
    this.btnRun.classList.toggle('is-running', this.isAutoRunning);
  }

  private pollHardwareGamepad(): void {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    const gp = pads[0];
    if (!gp) return;

    const pressed = gp.buttons.map((b) => b.pressed);
    const justPressed = (idx: number) => pressed[idx] && !this.gamepadPrevButtons[idx];

    if (this.screen === 'title' && (justPressed(0) || justPressed(9))) {
      this.unlockAudioOnce();
      this.startGame();
    } else if (this.screen === 'playing') {
      if (justPressed(0)) this.stepOnce(); // A = Step
      if (justPressed(2)) this.toggleRun(); // X = Run/Pause
      if (justPressed(1)) this.resetRun(); // B = Reset
    }
    this.gamepadPrevButtons = pressed;
  }

  private stepAutoRun(dtSeconds: number): void {
    if (!this.isAutoRunning || this.screen !== 'playing') return;
    const stepInterval = 0.46 / this.speedMultiplier;
    this.autoRunAccum += dtSeconds;
    while (this.autoRunAccum >= stepInterval && this.isAutoRunning) {
      this.autoRunAccum -= stepInterval;
      if (this.interpreter.isTerminal()) {
        this.isAutoRunning = false;
        this.updateRunButtonUI();
        break;
      }
      const ev = this.interpreter.step();
      this.handleStepEvent(ev);
    }
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.lastRafTime === 0) this.lastRafTime = now;
      const dt = Math.min(0.1, (now - this.lastRafTime) / 1000);
      this.lastRafTime = now;

      this.pollHardwareGamepad();
      this.stepAutoRun(dt);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private buildSnapshot(): GameStateSnapshot {
    return {
      screen: this.screen,
      score: this.save.completedLevels.length * 100,
      lives: 3,
      levelId: this.interpreter.level.id,
      levelTitle: this.interpreter.level.title,
      status: this.interpreter.status,
      currentNodeId: this.interpreter.currentNodeId,
      iteration: this.interpreter.iteration,
      stepCount: this.interpreter.stepCount,
      vars: { ...this.interpreter.vars },
      patches: { ...this.interpreter.patches },
      completedLevels: [...this.save.completedLevels],
      player: {
        x: this.interpreter.bot.x,
        y: this.interpreter.bot.y,
        dir: this.interpreter.bot.dir,
        cargo: this.interpreter.bot.cargo,
      },
    };
  }

  private syncWindowState(): void {
    if (window.game) {
      window.game.state = this.buildSnapshot();
    }
  }

  private registerWindowHandle(): void {
    const handle: GameHandle = {
      state: this.buildSnapshot(),
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.stepAutoRun(dt);
        }
        this.syncWindowState();
      },
      pause: () => {
        this.isAutoRunning = false;
        this.updateRunButtonUI();
        this.syncWindowState();
      },
      resume: () => {
        if (this.screen === 'playing' && !this.interpreter.isTerminal()) {
          this.isAutoRunning = true;
          this.updateRunButtonUI();
          this.syncWindowState();
        }
      },
      step: () => this.stepOnce(),
      run: () => {
        if (!this.isAutoRunning) this.toggleRun();
      },
      reset: () => this.resetRun(),
      loadLevel: (index: number) => this.loadLevel(index, false),
      patchNode: (nodeId: string, value?: string) => this.handlePatchNode(nodeId, value),
      startGame: () => this.startGame(),
    };
    window.game = handle;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const startApp = () => {
    new LoopTraceApp();
  };
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(startApp, startApp);
  } else {
    startApp();
  }
});
