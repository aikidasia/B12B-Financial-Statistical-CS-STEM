import { loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import { SoundController } from './audio';
import { evaluateEffectiveSlope, findNearestAnchor, LEVELS, STEP_SIZES } from './levels';
import { RadarRenderer } from './renderer';
import type { BuoyPoint, LevelDef, LevelPhase, PublicGameState, SaveData, ScreenState, Vec2 } from './types';

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  highScore: 0,
  clearedLevels: [],
  lastLevelIndex: 0,
};

class EulersCurrentGame {
  private canvas: HTMLCanvasElement;
  private renderer: RadarRenderer;
  private sound: SoundController;

  private screen: ScreenState = 'title';
  private levelIndex = 0;
  private phase: LevelPhase = 'match';
  private h = 1.0;
  private score = 0;
  private highScore = 0;
  private clearedLevels = new Set<number>();

  private anchorUsed: Vec2 | null = null;
  private path: BuoyPoint[] = [];
  private maxDriftError = 0;
  private rebootsThisLevel = 0;
  private wrongMatchesThisLevel = 0;

  private autoRunning = false;
  private autoStepAccum = 0;
  private time = 0;
  private scanProgress = 0;
  private badgeScale = 0;
  private badgeStamped = false;
  private rebootPulse = 0;
  private rebootOrigin: Vec2 | null = null;
  private warningFlash = 0;

  private hoverWorld: Vec2 | null = null;
  private hoverAnchor: Vec2 | null = null;
  private paused = false;
  private rafId = 0;
  private lastTimestamp = 0;
  private prevGamepadButtons: boolean[] = [];
  private unsubscribeAutoSave: (() => void) | null = null;

  // DOM references
  private elTitleOverlay!: HTMLElement;
  private elHudRoot!: HTMLElement;
  private elSectorCode!: HTMLElement;
  private elSectorTitle!: HTMLElement;
  private elSectorEqBadge!: HTMLElement;
  private elHudScore!: HTMLElement;
  private elBtnMute!: HTMLButtonElement;
  private elBtnPrevSector!: HTMLButtonElement;
  private elBtnNextSector!: HTMLButtonElement;
  private elTutorialBanner!: HTMLElement;
  private elWarningBanner!: HTMLElement;
  private elPanelMatch!: HTMLElement;
  private elEqChoices!: HTMLElement;
  private elPanelNav!: HTMLElement;
  private elBtnStep!: HTMLButtonElement;
  private elBtnAutoRun!: HTMLButtonElement;
  private elBtnReboot!: HTMLButtonElement;
  private elBtnClear!: HTMLButtonElement;
  private elStepBtns: HTMLButtonElement[] = [];
  private elTelPos!: HTMLElement;
  private elTelSlope!: HTMLElement;
  private elTelH!: HTMLElement;
  private elTelError!: HTMLElement;
  private elTelTol!: HTMLElement;
  private elErrorBarFill!: HTMLElement;
  private elClearedCard!: HTMLElement;
  private elClearedInsight!: HTMLElement;
  private elClearedStats!: HTMLElement;
  private elBtnNextMission!: HTMLButtonElement;
  private elGameoverOverlay!: HTMLElement;
  private elFinalScore!: HTMLElement;
  private elFinalSummary!: HTMLElement;
  private elHelpModal!: HTMLElement;

  constructor() {
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
    if (!canvas) throw new Error('Missing #game-canvas');
    this.canvas = canvas;
    this.renderer = new RadarRenderer(canvas);
    this.sound = new SoundController();

    this.bindDom();
    this.bindEvents();
    this.registerWindowHandle();
    void this.initAsync();
  }

  private get level(): LevelDef {
    return LEVELS[this.levelIndex] || LEVELS[0];
  }

  private bindDom(): void {
    const q = <T extends HTMLElement>(id: string): T => {
      const el = document.getElementById(id) as T | null;
      if (!el) throw new Error(`Missing DOM element #${id}`);
      return el;
    };

    this.elTitleOverlay = q('title-overlay');
    this.elHudRoot = q('hud-root');
    this.elSectorCode = q('sector-code');
    this.elSectorTitle = q('sector-title');
    this.elSectorEqBadge = q('sector-eq-badge');
    this.elHudScore = q('hud-score');
    this.elBtnMute = q('btn-mute');
    this.elBtnPrevSector = q('btn-prev-sector');
    this.elBtnNextSector = q('btn-next-sector');
    this.elTutorialBanner = q('tutorial-banner');
    this.elWarningBanner = q('warning-banner');
    this.elPanelMatch = q('panel-match');
    this.elEqChoices = q('eq-choices');
    this.elPanelNav = q('panel-nav');
    this.elBtnStep = q('btn-step');
    this.elBtnAutoRun = q('btn-autorun');
    this.elBtnReboot = q('btn-reboot');
    this.elBtnClear = q('btn-clear');
    this.elStepBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.btn-h'));
    this.elTelPos = q('tel-pos');
    this.elTelSlope = q('tel-slope');
    this.elTelH = q('tel-h');
    this.elTelError = q('tel-error');
    this.elTelTol = q('tel-tol');
    this.elErrorBarFill = q('error-bar-fill');
    this.elClearedCard = q('cleared-card');
    this.elClearedInsight = q('cleared-insight');
    this.elClearedStats = q('cleared-stats');
    this.elBtnNextMission = q('btn-next-mission');
    this.elGameoverOverlay = q('gameover-overlay');
    this.elFinalScore = q('final-score');
    this.elFinalSummary = q('final-summary');
    this.elHelpModal = q('help-modal');
  }

  private async initAsync(): Promise<void> {
    if (document.fonts?.ready) {
      await document.fonts.ready.catch(() => {});
    }
    void this.sound.preload();

    const saved = await loadState<SaveData>('eulers_current_save', DEFAULT_SAVE);
    if (saved && typeof saved === 'object') {
      this.highScore = Number.isFinite(saved.highScore) ? saved.highScore : 0;
      if (Array.isArray(saved.clearedLevels)) {
        for (const id of saved.clearedLevels) {
          if (Number.isFinite(id)) this.clearedLevels.add(id);
        }
      }
    }

    this.unsubscribeAutoSave = registerAutoSave(
      () => ({
        eulers_current_save: this.buildSaveSnapshot(),
      }),
      { intervalMs: 12000 },
    );

    this.updateMuteButton();
    this.loadLevel(0);
    this.handleResize();
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private buildSaveSnapshot(): SaveData {
    return {
      schemaVersion: 1,
      highScore: Math.max(this.highScore, this.score),
      clearedLevels: Array.from(this.clearedLevels),
      lastLevelIndex: this.levelIndex,
    };
  }

  private persistProgress(): void {
    this.highScore = Math.max(this.highScore, this.score);
    void saveState('eulers_current_save', this.buildSaveSnapshot());
  }

  private bindEvents(): void {
    const onResize = () => this.handleResize();
    window.addEventListener('resize', onResize);

    // WebGL/canvas safety listener (no-op for 2D, kept clean)
    window.addEventListener('beforeunload', () => {
      this.unsubscribeAutoSave?.();
      cancelAnimationFrame(this.rafId);
    });

    // Title Launch button
    document.getElementById('btn-launch')?.addEventListener('click', () => {
      this.startGame();
    });

    // Sector navigation
    this.elBtnPrevSector.addEventListener('click', () => {
      this.sound.play('ui_click');
      const prev = (this.levelIndex - 1 + LEVELS.length) % LEVELS.length;
      this.loadLevel(prev);
    });
    this.elBtnNextSector.addEventListener('click', () => {
      this.sound.play('ui_click');
      const next = (this.levelIndex + 1) % LEVELS.length;
      this.loadLevel(next);
    });

    // Audio mute
    this.elBtnMute.addEventListener('click', () => {
      this.sound.toggleMute();
      this.updateMuteButton();
    });

    // Help modal
    document.getElementById('btn-help')?.addEventListener('click', () => {
      this.sound.play('ui_click');
      this.elHelpModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-help')?.addEventListener('click', () => {
      this.sound.play('ui_click');
      this.elHelpModal.classList.add('hidden');
    });

    // Step size h buttons
    this.elStepBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = parseFloat(btn.dataset.h || '0.5');
        this.setStepSize(val);
      });
    });

    // Navigation action buttons
    this.elBtnStep.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.stepEuler();
    });
    this.elBtnAutoRun.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.toggleAutoRun();
    });
    this.elBtnReboot.addEventListener('click', () => {
      this.sound.unlockAndStartBgm();
      this.sensorReboot();
    });
    this.elBtnClear.addEventListener('click', () => {
      this.sound.play('ui_click');
      this.clearBuoy();
    });

    // Cleared card actions
    this.elBtnNextMission.addEventListener('click', () => {
      this.sound.play('ui_click');
      this.advanceToNextLevel();
    });
    document.getElementById('btn-replay-sector')?.addEventListener('click', () => {
      this.sound.play('ui_click');
      this.loadLevel(this.levelIndex);
    });

    // Gameover / Mission Complete replay
    document.getElementById('btn-play-again')?.addEventListener('click', () => {
      this.sound.play('ui_click');
      this.score = 0;
      this.screen = 'playing';
      this.elGameoverOverlay.classList.add('hidden');
      this.elHudRoot.classList.remove('hidden');
      this.loadLevel(0);
      this.handleResize();
    });

    // Canvas pointer interaction (click/tap to drop sensor buoy)
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.screen !== 'playing') return;
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      this.updateHover(sx, sy);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'playing') return;
      this.sound.unlockAndStartBgm();
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      this.handlePlotTap(sx, sy);
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.repeat && e.code !== 'Space' && e.code !== 'ArrowRight') return;

      if (this.screen === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          this.startGame();
        }
        return;
      }

      if (!this.elHelpModal.classList.contains('hidden')) {
        if (e.code === 'Escape' || e.code === 'Enter') {
          this.elHelpModal.classList.add('hidden');
        }
        return;
      }

      if (this.screen === 'gameover') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          document.getElementById('btn-play-again')?.click();
        }
        return;
      }

      switch (e.code) {
        case 'Space':
        case 'ArrowRight':
          e.preventDefault();
          if (this.phase === 'deploy') {
            this.deployBuoyAt(this.level.anchors[0]);
          } else if (this.phase === 'navigate') {
            this.stepEuler();
          } else if (this.phase === 'cleared') {
            this.advanceToNextLevel();
          }
          break;
        case 'Enter':
          if (this.phase === 'cleared') {
            e.preventDefault();
            this.advanceToNextLevel();
          } else if (this.phase === 'deploy') {
            e.preventDefault();
            this.deployBuoyAt(this.level.anchors[0]);
          }
          break;
        case 'KeyA':
          this.toggleAutoRun();
          break;
        case 'KeyR':
          this.sensorReboot();
          break;
        case 'KeyC':
          this.clearBuoy();
          break;
        case 'KeyM':
          this.sound.toggleMute();
          this.updateMuteButton();
          break;
        case 'Digit1':
          this.setStepSize(STEP_SIZES[0]);
          break;
        case 'Digit2':
          this.setStepSize(STEP_SIZES[1]);
          break;
        case 'Digit3':
          this.setStepSize(STEP_SIZES[2]);
          break;
        case 'Digit4':
          this.setStepSize(STEP_SIZES[3]);
          break;
      }
    });
  }

  private handleResize(): void {
    this.renderer.resize(window.innerWidth, window.innerHeight, this.screen === 'title');
    this.syncPlotOverlays();
  }

  private syncPlotOverlays(): void {
    const p = this.renderer.getPlotRect();
    // Position tutorial & warning banners cleanly inside top of plot
    this.elTutorialBanner.style.left = `${p.x + 12}px`;
    this.elTutorialBanner.style.width = `${Math.max(200, p.w - 24)}px`;
    this.elTutorialBanner.style.top = `${p.y + 32}px`;

    this.elWarningBanner.style.left = `${p.x + 12}px`;
    this.elWarningBanner.style.width = `${Math.max(200, p.w - 24)}px`;
    this.elWarningBanner.style.bottom = `${Math.max(12, window.innerHeight - (p.y + p.h) + 12)}px`;

    this.elClearedCard.style.left = `${p.x + p.w * 0.5}px`;
    this.elClearedCard.style.bottom = `${Math.max(14, window.innerHeight - (p.y + p.h) + 14)}px`;
    this.elClearedCard.style.maxWidth = `${Math.max(260, p.w - 24)}px`;
  }

  public startGame(): void {
    this.sound.unlockAndStartBgm();
    this.sound.play('ui_click');
    this.screen = 'playing';
    this.elTitleOverlay.classList.add('hidden');
    this.elGameoverOverlay.classList.add('hidden');
    this.elHudRoot.classList.remove('hidden');
    this.loadLevel(this.levelIndex);
    this.handleResize();
  }

  public loadLevel(index: number): void {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const lvl = this.level;
    this.phase = lvl.requireMatch ? 'match' : 'deploy';
    this.h = lvl.defaultH;
    this.anchorUsed = null;
    this.path = [];
    this.maxDriftError = 0;
    this.rebootsThisLevel = 0;
    this.wrongMatchesThisLevel = 0;
    this.autoRunning = false;
    this.autoStepAccum = 0;
    this.scanProgress = 0;
    this.badgeScale = 0;
    this.badgeStamped = false;
    this.rebootPulse = 0;
    this.warningFlash = 0;

    this.renderEquationChoices();
    this.syncHud();
    this.syncPlotOverlays();
  }

  private renderEquationChoices(): void {
    const lvl = this.level;
    this.elEqChoices.innerHTML = '';
    if (!lvl.requireMatch) return;

    for (const choice of lvl.equationChoices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'eq-choice-btn';
      btn.dataset.choiceId = choice.id;
      btn.innerHTML = `<span class="eq-formula">${choice.label}</span><span class="eq-hint">${choice.hint}</span>`;
      btn.addEventListener('click', () => {
        this.sound.unlockAndStartBgm();
        this.handleEquationGuess(choice.id, btn);
      });
      this.elEqChoices.appendChild(btn);
    }
  }

  private handleEquationGuess(choiceId: string, btn: HTMLButtonElement): void {
    if (this.phase !== 'match') return;
    if (choiceId === this.level.correctChoiceId) {
      this.sound.play('eq_correct');
      btn.classList.add('correct');
      this.phase = 'deploy';
      this.syncHud();
    } else {
      this.sound.play('eq_wrong');
      this.wrongMatchesThisLevel++;
      btn.classList.add('wrong');
      btn.disabled = true;
      this.warningFlash = 0.7;
    }
  }

  private updateHover(sx: number, sy: number): void {
    if (!this.renderer.isInsidePlot(sx, sy)) {
      this.hoverWorld = null;
      this.hoverAnchor = null;
      this.canvas.style.cursor = 'default';
      return;
    }
    const world = this.renderer.screenToWorld(this.level, sx, sy);
    this.hoverWorld = world;

    if (this.phase === 'deploy' || this.phase === 'navigate') {
      let nearest: Vec2 | null = null;
      let bestPx = 38;
      for (const a of this.level.anchors) {
        const sp = this.renderer.worldToScreen(this.level, a.x, a.y);
        const d = Math.hypot(sp.x - sx, sp.y - sy);
        if (d < bestPx) {
          bestPx = d;
          nearest = a;
        }
      }
      this.hoverAnchor = nearest;
      this.canvas.style.cursor = nearest || this.phase === 'deploy' ? 'crosshair' : 'default';
    } else {
      this.hoverAnchor = null;
      this.canvas.style.cursor = 'default';
    }
  }

  private handlePlotTap(sx: number, sy: number): void {
    if (!this.renderer.isInsidePlot(sx, sy)) return;
    if (this.phase === 'match' || this.phase === 'scanning' || this.phase === 'cleared') return;

    const world = this.renderer.screenToWorld(this.level, sx, sy);
    // Check if player tapped close to a valid anchor
    let chosen: Vec2 | null = null;
    let bestPx = 46;
    for (const a of this.level.anchors) {
      const sp = this.renderer.worldToScreen(this.level, a.x, a.y);
      const d = Math.hypot(sp.x - sx, sp.y - sy);
      if (d < bestPx) {
        bestPx = d;
        chosen = a;
      }
    }

    if (chosen) {
      this.deployBuoyAt(chosen);
      return;
    }

    // In deploy phase, clicking anywhere on the grid snaps cleanly to the nearest valid initial condition anchor
    if (this.phase === 'deploy') {
      const nearest = findNearestAnchor(this.level.anchors, world.x, world.y);
      this.deployBuoyAt(nearest);
    }
  }

  public deployBuoyAt(anchor: Vec2): void {
    const lvl = this.level;
    const { slope, inPlume } = evaluateEffectiveSlope(lvl, anchor.x, anchor.y);
    this.anchorUsed = { x: anchor.x, y: anchor.y };
    this.path = [
      {
        x: anchor.x,
        y: anchor.y,
        exactY: anchor.y,
        slope,
        driftError: 0,
        inPlume,
      },
    ];
    this.maxDriftError = 0;
    this.autoRunning = false;
    this.phase = 'navigate';
    this.sound.play('buoy_drop');
    navigator.vibrate?.(12);
    this.syncHud();
  }

  public setStepSize(newH: number): void {
    if (!STEP_SIZES.includes(newH as (typeof STEP_SIZES)[number])) return;
    if (Math.abs(this.h - newH) < 1e-6) return;
    this.h = newH;
    this.sound.play('step_size');
    this.syncHud();
  }

  public stepEuler(): void {
    if (this.phase !== 'navigate' || !this.anchorUsed || this.path.length === 0) return;

    const lvl = this.level;
    const head = this.path[this.path.length - 1];
    if (head.x >= lvl.targetX - 1e-5) {
      this.evaluateCompletion();
      return;
    }

    const stepH = Math.min(this.h, Math.max(0.02, lvl.targetX - head.x));
    const { slope, inPlume } = evaluateEffectiveSlope(lvl, head.x, head.y);
    const nextX = head.x + stepH;
    const nextY = head.y + stepH * slope;
    const exactY = lvl.exactY(nextX, this.anchorUsed.x, this.anchorUsed.y);
    const driftError = Math.abs(nextY - exactY);
    const nextEval = evaluateEffectiveSlope(lvl, nextX, nextY);

    const nextPt: BuoyPoint = {
      x: nextX,
      y: nextY,
      exactY,
      slope: nextEval.slope,
      driftError,
      inPlume: inPlume || nextEval.inPlume,
    };

    this.path.push(nextPt);
    if (driftError > this.maxDriftError) this.maxDriftError = driftError;

    // Sound & haptic feedback
    if (nextPt.inPlume || driftError > lvl.criticalError) {
      this.sound.play('error_warn');
      this.warningFlash = 0.85;
      navigator.vibrate?.(25);
    } else {
      const pitch = 0.92 + Math.min(0.35, ((nextX - lvl.xMin) / (lvl.xMax - lvl.xMin)) * 0.35);
      this.sound.play('euler_step', { rate: pitch });
    }

    // Check if we went way out of bounds or reached targetX
    if (nextY < lvl.yMin - 2.5 || nextY > lvl.yMax + 2.5) {
      this.autoRunning = false;
      this.warningFlash = 1.0;
      this.sound.play('error_warn');
    } else if (nextX >= lvl.targetX - 1e-4) {
      this.autoRunning = false;
      this.evaluateCompletion();
    }

    this.syncHud();
  }

  private evaluateCompletion(): void {
    const lvl = this.level;
    const head = this.path[this.path.length - 1];
    if (!head) return;

    if (head.driftError <= lvl.tolerance) {
      // Trigger data-sweep laser & green success badge!
      this.phase = 'scanning';
      this.autoRunning = false;
      this.scanProgress = 0;
      this.badgeScale = 0;
      this.badgeStamped = false;
      this.sound.play('laser_sweep');

      // Award score
      const accuracyBonus = Math.round(Math.max(0, 1 - head.driftError / lvl.tolerance) * 350);
      const matchBonus = this.wrongMatchesThisLevel === 0 ? 150 : 50;
      const rebootPenalty = Math.min(150, this.rebootsThisLevel * 40);
      const sectorScore = Math.max(150, 250 + accuracyBonus + matchBonus - rebootPenalty);
      this.score += sectorScore;
      this.clearedLevels.add(lvl.id);
      this.persistProgress();

      this.elClearedInsight.textContent = lvl.insight;
      this.elClearedStats.textContent = `+${sectorScore} PTS  •  STEP h = ${this.h}  •  DRIFT Δ = ${head.driftError.toFixed(3)}`;
      this.elBtnNextMission.textContent =
        this.levelIndex < LEVELS.length - 1 ? 'NEXT SECTOR →' : 'FINISH SURVEY →';
    } else {
      // Drift too high! Prompt sensor reboot & smaller h
      this.warningFlash = 1.0;
      this.sound.play('error_warn');
    }
    this.syncHud();
  }

  public toggleAutoRun(): void {
    if (this.phase === 'deploy') {
      this.deployBuoyAt(this.level.anchors[0]);
    }
    if (this.phase !== 'navigate') return;
    this.autoRunning = !this.autoRunning;
    this.autoStepAccum = 0;
    this.sound.play('ui_click');
    this.syncHud();
  }

  public sensorReboot(): void {
    if (this.phase !== 'navigate' && this.phase !== 'deploy') return;
    const head = this.path[this.path.length - 1];
    const refPos = head ? { x: head.x, y: head.y } : this.level.anchors[0];
    const nearest = findNearestAnchor(this.level.anchors, refPos.x, refPos.y);

    this.rebootsThisLevel++;
    this.autoRunning = false;
    this.rebootOrigin = { x: nearest.x, y: nearest.y };
    this.rebootPulse = 1.0;
    this.warningFlash = 0;

    // Automatically step down h if it was coarse (helps players learn immediately)
    const idx = STEP_SIZES.indexOf(this.h as (typeof STEP_SIZES)[number]);
    if (idx >= 0 && idx < STEP_SIZES.length - 1) {
      this.h = STEP_SIZES[idx + 1];
    }

    this.deployBuoyAt(nearest);
    this.sound.play('reboot');
    this.syncHud();
  }

  public clearBuoy(): void {
    if (this.phase === 'match' || this.phase === 'scanning') return;
    this.anchorUsed = null;
    this.path = [];
    this.autoRunning = false;
    this.phase = 'deploy';
    this.warningFlash = 0;
    this.syncHud();
  }

  private advanceToNextLevel(): void {
    if (this.levelIndex < LEVELS.length - 1) {
      this.loadLevel(this.levelIndex + 1);
    } else {
      this.screen = 'gameover';
      this.elHudRoot.classList.add('hidden');
      this.elClearedCard.classList.add('hidden');
      this.elGameoverOverlay.classList.remove('hidden');
      this.elFinalScore.textContent = String(this.score);
      this.elFinalSummary.textContent = `All ${LEVELS.length} oceanic differential-equation sectors verified. High Score: ${Math.max(this.highScore, this.score)}`;
      this.persistProgress();
    }
  }

  private updateMuteButton(): void {
    const muted = this.sound.isMuted();
    this.elBtnMute.textContent = muted ? 'AUDIO: OFF' : 'AUDIO: ON';
    this.elBtnMute.classList.toggle('muted', muted);
  }

  private syncHud(): void {
    const lvl = this.level;
    const head = this.path[this.path.length - 1] || null;
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;

    this.elSectorCode.textContent = `${lvl.code} / 0${LEVELS.length}`;
    this.elSectorTitle.textContent = lvl.title;
    this.elSectorEqBadge.textContent =
      this.phase === 'match' ? 'dy/dx = ??? (MATCH BELOW)' : lvl.equationDisplay;
    this.elSectorEqBadge.classList.toggle('locked', this.phase !== 'match');
    this.elHudScore.textContent = `SCORE ${this.score}`;

    // Panels visibility
    this.elPanelMatch.classList.toggle('hidden', this.phase !== 'match');
    this.elPanelNav.classList.toggle('hidden', this.phase === 'match');

    // Step size buttons
    this.elStepBtns.forEach((btn) => {
      const val = parseFloat(btn.dataset.h || '0');
      btn.classList.toggle('active', Math.abs(val - this.h) < 1e-5);
    });

    // Action button states
    const canStep = this.phase === 'navigate' && head !== null && head.x < lvl.targetX - 1e-4;
    this.elBtnStep.disabled = !canStep;
    this.elBtnAutoRun.disabled = this.phase !== 'navigate' && this.phase !== 'deploy';
    this.elBtnAutoRun.textContent = this.autoRunning ? 'PAUSE [A]' : 'AUTO-RUN [A]';
    this.elBtnAutoRun.classList.toggle('running', this.autoRunning);

    const needsReboot =
      head !== null &&
      (head.inPlume ||
        head.driftError > lvl.tolerance ||
        (head.x >= lvl.targetX - 1e-4 && head.driftError > lvl.tolerance));
    this.elBtnReboot.disabled = this.phase !== 'navigate';
    this.elBtnReboot.classList.toggle('urgent', needsReboot);
    this.elBtnClear.disabled = this.phase !== 'navigate' && this.phase !== 'cleared';

    // Telemetry readouts
    if (head) {
      this.elTelPos.textContent = `(${head.x.toFixed(2)}, ${head.y.toFixed(2)})`;
      this.elTelSlope.textContent = head.slope.toFixed(2);
      this.elTelError.textContent = head.driftError.toFixed(3);
    } else {
      this.elTelPos.textContent = '( — , — )';
      this.elTelSlope.textContent = '—';
      this.elTelError.textContent = '0.000';
    }
    this.elTelH.textContent = this.h.toFixed(2);
    this.elTelTol.textContent = `≤ ${lvl.tolerance.toFixed(2)}`;

    const errRatio = head ? Math.min(1, head.driftError / (lvl.tolerance * 1.35)) : 0;
    this.elErrorBarFill.style.width = `${Math.round(errRatio * 100)}%`;
    this.elErrorBarFill.className = 'error-bar-fill';
    if (head && (head.inPlume || head.driftError > lvl.tolerance)) {
      this.elErrorBarFill.classList.add('danger');
    } else if (head && head.driftError > lvl.tolerance * 0.65) {
      this.elErrorBarFill.classList.add('warn');
    }

    // Contextual tutorial / objective banner
    let tutorialMsg = '';
    if (this.phase === 'match') {
      tutorialMsg = 'STEP 1: Inspect the slope-field arrows and select the matching differential equation.';
    } else if (this.phase === 'deploy') {
      tutorialMsg = isCoarse
        ? 'STEP 2: Tap a glowing (x₀, y₀) anchor on the map to drop your sensor buoy.'
        : 'STEP 2: Click a glowing (x₀, y₀) anchor on the map (or press Space) to drop your sensor buoy.';
    } else if (this.phase === 'navigate' && this.levelIndex === 0) {
      tutorialMsg = isCoarse
        ? 'STEP 3: Tap STEP or AUTO-RUN to trace Euler’s Method. Shrink h to reduce drift error!'
        : 'STEP 3: Press STEP [Space] or AUTO-RUN [A]. Shrink step size h [1–4] to cut drift error!';
    } else if (this.phase === 'navigate' && lvl.carryingCapacity) {
      tutorialMsg = `Trace the logistic curve to x = ${lvl.targetX.toFixed(1)} as population levels off at K = ${lvl.carryingCapacity.toFixed(1)}.`;
    }

    if (tutorialMsg && this.phase !== 'cleared' && this.phase !== 'scanning') {
      this.elTutorialBanner.textContent = tutorialMsg;
      this.elTutorialBanner.classList.remove('hidden');
    } else {
      this.elTutorialBanner.classList.add('hidden');
    }

    // Warning banner
    if (this.phase === 'navigate' && needsReboot && head) {
      if (head.inPlume) {
        this.elWarningBanner.textContent =
          '⚠ TOXIC PLUME DISTORTION — Press SENSOR REBOOT [R] to snap back & shrink h!';
      } else if (head.x >= lvl.targetX - 1e-4) {
        this.elWarningBanner.textContent =
          `⚠ DRIFT Δ = ${head.driftError.toFixed(2)} EXCEEDS TOLERANCE (${lvl.tolerance.toFixed(2)}) — Press SENSOR REBOOT [R] & use smaller h!`;
      } else {
        this.elWarningBanner.textContent =
          '⚠ HIGH EULER DRIFT — Shrink h or press SENSOR REBOOT [R] to recalibrate.';
      }
      this.elWarningBanner.classList.remove('hidden');
    } else {
      this.elWarningBanner.classList.add('hidden');
    }

    // Cleared card
    this.elClearedCard.classList.toggle('hidden', this.phase !== 'cleared');
  }

  private pollGamepad(): void {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    const pad = pads[0];
    if (!pad) return;

    const pressed = (idx: number): boolean => Boolean(pad.buttons[idx]?.pressed);
    const justPressed = (idx: number): boolean => pressed(idx) && !this.prevGamepadButtons[idx];

    if (this.screen === 'title' && (justPressed(0) || justPressed(9))) {
      this.startGame();
    } else if (this.screen === 'playing') {
      if (justPressed(0)) {
        if (this.phase === 'deploy') this.deployBuoyAt(this.level.anchors[0]);
        else if (this.phase === 'navigate') this.stepEuler();
        else if (this.phase === 'cleared') this.advanceToNextLevel();
      }
      if (justPressed(2)) this.toggleAutoRun();
      if (justPressed(3)) this.sensorReboot();
      if (justPressed(4)) {
        const idx = STEP_SIZES.indexOf(this.h as (typeof STEP_SIZES)[number]);
        if (idx > 0) this.setStepSize(STEP_SIZES[idx - 1]);
      }
      if (justPressed(5)) {
        const idx = STEP_SIZES.indexOf(this.h as (typeof STEP_SIZES)[number]);
        if (idx >= 0 && idx < STEP_SIZES.length - 1) this.setStepSize(STEP_SIZES[idx + 1]);
      }
    }

    this.prevGamepadButtons = pad.buttons.map((b) => Boolean(b.pressed));
  }

  public stepSimulation(dt: number): void {
    this.time += dt;

    if (this.rebootPulse > 0) {
      this.rebootPulse = Math.max(0, this.rebootPulse - dt * 2.2);
    }
    if (this.warningFlash > 0) {
      this.warningFlash = Math.max(0, this.warningFlash - dt * 1.8);
    }

    if (this.screen === 'playing' && this.phase === 'navigate' && this.autoRunning) {
      // Scale cadence so smaller h runs briskly while remaining legible
      const interval = this.h <= 0.12 ? 0.065 : this.h <= 0.3 ? 0.13 : 0.24;
      this.autoStepAccum += dt;
      while (this.autoStepAccum >= interval && this.autoRunning && this.phase === 'navigate') {
        this.autoStepAccum -= interval;
        this.stepEuler();
      }
    }

    if (this.screen === 'playing' && this.phase === 'scanning') {
      this.scanProgress += dt * 1.15;
      if (this.scanProgress >= 0.58) {
        const t = Math.min(1, (this.scanProgress - 0.58) / 0.22);
        // Overshoot spring pop for badge stamp
        this.badgeScale = t < 0.7 ? (t / 0.7) * 1.12 : 1.12 - ((t - 0.7) / 0.3) * 0.12;
        if (!this.badgeStamped) {
          this.badgeStamped = true;
          navigator.vibrate?.([18, 40, 25]);
        }
      }
      if (this.scanProgress >= 1.0) {
        this.scanProgress = 1.0;
        this.badgeScale = 1.0;
        this.phase = 'cleared';
        this.syncHud();
      }
    }
  }

  private renderFrame(): void {
    const head = this.path[this.path.length - 1];
    this.renderer.render({
      level: this.level,
      phase: this.phase,
      isTitle: this.screen === 'title',
      time: this.time,
      h: this.h,
      path: this.path,
      anchorUsed: this.anchorUsed,
      hoverWorld: this.hoverWorld,
      hoverAnchor: this.hoverAnchor,
      scanProgress: this.scanProgress,
      badgeScale: this.badgeScale,
      rebootPulse: this.rebootPulse,
      rebootOrigin: this.rebootOrigin,
      warningFlash: this.warningFlash,
      lastDriftError: head ? head.driftError : 0,
    });
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    if (!this.paused) {
      this.pollGamepad();
      this.stepSimulation(dt);
    }
    this.renderFrame();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private getPublicState(): PublicGameState {
    const head = this.path[this.path.length - 1];
    return {
      screen: this.screen,
      score: this.score,
      lives: 3,
      level: this.level.id,
      phase: this.phase,
      h: this.h,
      driftError: head ? Number(head.driftError.toFixed(4)) : 0,
      maxDriftError: Number(this.maxDriftError.toFixed(4)),
      buoyPlaced: this.anchorUsed !== null,
      autoRunning: this.autoRunning,
      reboots: this.rebootsThisLevel,
      player: head ? { x: Number(head.x.toFixed(3)), y: Number(head.y.toFixed(3)) } : { x: 0, y: 0 },
    };
  }

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state(): PublicGameState {
        return self.getPublicState();
      },
      sim(seconds: number): void {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.stepSimulation(dt);
        }
        self.renderFrame();
      },
      pause(): void {
        self.paused = true;
      },
      resume(): void {
        self.paused = false;
        self.lastTimestamp = performance.now();
      },
      selectLevel(idx: number): void {
        self.loadLevel(idx);
      },
      setStepSize(h: number): void {
        self.setStepSize(h);
      },
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new EulersCurrentGame();
});
