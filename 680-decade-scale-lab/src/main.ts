import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { LabAudio } from './audio';
import { DOMAIN_META, generateEndlessChallenge, getShiftChallenges } from './challenges';
import {
  ConsoleLayout,
  RenderAssets,
  computeLayout,
  pointInRect,
  renderConsole,
} from './consoleRenderer';
import { Challenge, FloatingPopup, GameMode, ScreenState, SensorDomain, SparkParticle } from './types';

class DecadeScaleLabGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private layout: ConsoleLayout;
  private audio = new LabAudio();

  // DOM overlays
  private titleOverlay = document.getElementById('title-overlay') as HTMLDivElement;
  private summaryOverlay = document.getElementById('summary-overlay') as HTMLDivElement;
  private startBtn = document.getElementById('start-btn') as HTMLButtonElement;
  private playAgainBtn = document.getElementById('play-again-btn') as HTMLButtonElement;
  private modeShiftBtn = document.getElementById('mode-shift-btn') as HTMLButtonElement;
  private modeEndlessBtn = document.getElementById('mode-endless-btn') as HTMLButtonElement;
  private titleHint = document.getElementById('title-hint') as HTMLDivElement;

  private statScore = document.getElementById('stat-score') as HTMLDivElement;
  private statAccuracy = document.getElementById('stat-accuracy') as HTMLDivElement;
  private statCombo = document.getElementById('stat-combo') as HTMLDivElement;
  private bestScoreLine = document.getElementById('best-score-line') as HTMLDivElement;
  private summaryHeading = document.getElementById('summary-heading') as HTMLHeadingElement;
  private summaryBadge = document.getElementById('summary-badge') as HTMLDivElement;
  private summarySub = document.getElementById('summary-sub') as HTMLParagraphElement;

  private assets: RenderAssets = {
    bg: null,
    sensors: { acoustics: null, ph: null, richter: null },
  };

  // Game state
  private screen: ScreenState = 'title';
  private mode: GameMode = 'shift';
  private paused = false;
  private time = 0;
  private lastRafTime = 0;

  private challenges: Challenge[] = getShiftChallenges();
  private readingIndex = 0;
  private activeChallenge: Challenge = this.challenges[0];

  private score = 0;
  private bestShiftScore = 0;
  private bestEndlessScore = 0;
  private lives = 3;
  private combo = 0;
  private maxCombo = 1;
  private correctCount = 0;
  private attemptedCount = 0;

  // Slider & dial slip state
  private sliderValue = 0;
  private displaySliderValue = 0;
  private isDragging = false;
  private activePointerId: number | null = null;
  private idleSinceMove = 0;
  private readingElapsed = 0;
  private drifting = false;

  // Power surge state
  private surgeActive = false;
  private surgeTimer = 0;
  private surgeCooldown = 6.5;
  private surgeIntensity = 0;

  // Feedback transition between readings
  private feedbackTimer = 0;
  private feedbackCorrect = false;
  private feedbackText = '';
  private feedbackExplain = '';

  // Juice
  private popups: FloatingPopup[] = [];
  private sparks: SparkParticle[] = [];
  private shakeTimer = 0;
  private shakeMag = 0;

  // Gamepad edge-detection
  private prevGpLeft = false;
  private prevGpRight = false;
  private prevGpA = false;
  private prevGpX = false;

  private isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('2D canvas context unavailable');
    this.ctx = context;

    this.layout = computeLayout(window.innerWidth, window.innerHeight);
    this.resize();
    this.loadAssets();
    this.bindEvents();
    this.exposeHandle();
    this.hydrateBestScores();

    if (this.isCoarsePointer && this.titleHint) {
      this.titleHint.textContent = 'Drag or tap slider notches, then tap LOCK IN';
    }

    this.audio.init().catch(() => {
      // Audio init is optional in headless environments
    });

    // Wait briefly for fonts then start rAF loop
    document.fonts?.ready.catch(() => {});
    this.lastRafTime = performance.now();
    requestAnimationFrame(this.loop);
  }

  private async hydrateBestScores(): Promise<void> {
    const saved = await loadState('decade_scale_lab_best', { shift: 0, endless: 0 });
    this.bestShiftScore = Number(saved?.shift) || 0;
    this.bestEndlessScore = Number(saved?.endless) || 0;
  }

  private loadImage(src: string): HTMLImageElement {
    const img = new Image();
    img.src = src;
    return img;
  }

  private loadAssets(): void {
    this.assets.bg = this.loadImage('assets/backgrounds/console_bg.png');
    this.assets.sensors.acoustics = this.loadImage('assets/sprites/sensor_acoustics.png');
    this.assets.sensors.ph = this.loadImage('assets/sprites/sensor_ph.png');
    this.assets.sensors.richter = this.loadImage('assets/sprites/sensor_richter.png');
  }

  private resize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout = computeLayout(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.resize);

    this.modeShiftBtn.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playUiClick();
      this.mode = 'shift';
      this.modeShiftBtn.classList.add('active');
      this.modeEndlessBtn.classList.remove('active');
      this.startBtn.textContent = 'Start Shift';
    });

    this.modeEndlessBtn.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playUiClick();
      this.mode = 'endless';
      this.modeEndlessBtn.classList.add('active');
      this.modeShiftBtn.classList.remove('active');
      this.startBtn.textContent = 'Start Endless';
    });

    this.startBtn.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playUiClick();
      this.startGame();
    });

    this.playAgainBtn.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.audio.playUiClick();
      this.startGame();
    });

    // Pointer / Touch events on Canvas
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);

    // Keyboard controls
    window.addEventListener('keydown', this.onKeyDown);
  }

  private startGame(): void {
    this.screen = 'playing';
    this.titleOverlay.classList.add('hidden');
    this.summaryOverlay.classList.add('hidden');

    this.score = 0;
    this.lives = 3;
    this.combo = 0;
    this.maxCombo = 1;
    this.correctCount = 0;
    this.attemptedCount = 0;
    this.readingIndex = 0;
    this.popups = [];
    this.sparks = [];
    this.feedbackTimer = 0;

    if (this.mode === 'shift') {
      this.challenges = getShiftChallenges();
    } else {
      this.challenges = [generateEndlessChallenge(0)];
    }

    this.loadReading(0);
    this.syncHandle();
  }

  private loadReading(idx: number): void {
    this.readingIndex = idx;
    if (this.mode === 'shift') {
      this.activeChallenge = this.challenges[idx];
    } else {
      this.activeChallenge = generateEndlessChallenge(idx);
    }

    this.sliderValue = this.activeChallenge.startStep;
    this.displaySliderValue = this.activeChallenge.startStep;
    this.idleSinceMove = 0;
    this.readingElapsed = 0;
    this.drifting = false;
    this.surgeActive = false;
    this.surgeTimer = 0;
    this.surgeIntensity = 0;
    // Surges begin from reading 4 onward (earlier & faster in Endless)
    const allowSurge = this.mode === 'endless' ? idx >= 2 : idx >= 3;
    this.surgeCooldown = allowSurge ? Math.max(2.6, 5.2 - idx * 0.22) : 999;
    this.syncHandle();
  }

  private getMultiplier(): number {
    if (this.combo >= 6) return 4;
    if (this.combo >= 4) return 3;
    if (this.combo >= 2) return 2;
    return 1;
  }

  private pointerToStep(clientX: number): number {
    const { trackX0, trackX1 } = this.layout;
    const minS = this.activeChallenge.minStep;
    const maxS = this.activeChallenge.maxStep;
    const t = Math.max(0, Math.min(1, (clientX - trackX0) / Math.max(1, trackX1 - trackX0)));
    return Math.round(minS + t * (maxS - minS));
  }

  private setSliderStep(step: number, playSound = true): void {
    const minS = this.activeChallenge.minStep;
    const maxS = this.activeChallenge.maxStep;
    const clamped = Math.max(minS, Math.min(maxS, Math.round(step)));
    if (clamped !== Math.round(this.sliderValue)) {
      this.sliderValue = clamped;
      if (playSound) {
        this.audio.playSliderTick(clamped - minS, maxS - minS);
      }
      navigator.vibrate?.(8);
    } else {
      this.sliderValue = clamped;
    }
    this.idleSinceMove = 0;
    this.drifting = false;
    this.syncHandle();
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.screen !== 'playing') return;
    if (e.pointerType === 'touch') this.isCoarsePointer = true;
    this.audio.unlockAndStartBgm();

    const rect = this.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // Mute button
    if (pointInRect(px, py, this.layout.muteBtn)) {
      this.audio.toggleMute();
      return;
    }

    // Stabilize surge button
    if (this.surgeActive && pointInRect(px, py, this.layout.stabilizeBtn)) {
      this.stabilizeSurge();
      return;
    }

    // Lock In button
    if (this.feedbackTimer <= 0 && pointInRect(px, py, this.layout.lockBtn)) {
      this.lockIn();
      return;
    }

    // Slider bay interaction (generous vertical grab area)
    if (this.feedbackTimer <= 0 && pointInRect(px, py, this.layout.sliderBay)) {
      this.isDragging = true;
      this.activePointerId = e.pointerId;
      this.setSliderStep(this.pointerToStep(px), true);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.isDragging || this.activePointerId !== e.pointerId) return;
    if (this.screen !== 'playing' || this.feedbackTimer > 0) return;
    const rect = this.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    this.setSliderStep(this.pointerToStep(px), true);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.activePointerId === e.pointerId) {
      this.isDragging = false;
      this.activePointerId = null;
      this.idleSinceMove = 0;
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      this.audio.unlockAndStartBgm();
      this.startGame();
      return;
    }
    if (this.screen !== 'playing') return;

    this.audio.unlockAndStartBgm();
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      if (this.feedbackTimer <= 0) this.setSliderStep(Math.round(this.sliderValue) + 1, true);
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      if (this.feedbackTimer <= 0) this.setSliderStep(Math.round(this.sliderValue) - 1, true);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (this.feedbackTimer <= 0) this.lockIn();
    } else if (e.key === 's' || e.key === 'S' || e.key === 'Shift') {
      if (this.surgeActive) this.stabilizeSurge();
    } else if (e.key === 'm' || e.key === 'M') {
      this.audio.toggleMute();
    }
  };

  private pollGamepad(): void {
    if (this.screen !== 'playing' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const pad = pads?.[0];
    if (!pad) return;

    const left = (pad.axes[0] ?? 0) < -0.5 || Boolean(pad.buttons[14]?.pressed);
    const right = (pad.axes[0] ?? 0) > 0.5 || Boolean(pad.buttons[15]?.pressed);
    const aBtn = Boolean(pad.buttons[0]?.pressed);
    const xBtn = Boolean(pad.buttons[2]?.pressed);

    if (left && !this.prevGpLeft && this.feedbackTimer <= 0) {
      this.setSliderStep(Math.round(this.sliderValue) - 1, true);
    }
    if (right && !this.prevGpRight && this.feedbackTimer <= 0) {
      this.setSliderStep(Math.round(this.sliderValue) + 1, true);
    }
    if (aBtn && !this.prevGpA && this.feedbackTimer <= 0) {
      this.lockIn();
    }
    if (xBtn && !this.prevGpX && this.surgeActive) {
      this.stabilizeSurge();
    }

    this.prevGpLeft = left;
    this.prevGpRight = right;
    this.prevGpA = aBtn;
    this.prevGpX = xBtn;
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: 2 + Math.random() * 2.8,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
      });
    }
  }

  private addPopup(x: number, y: number, text: string, color: string): void {
    this.popups.push({
      x,
      y,
      vy: -48,
      text,
      color,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  public stabilizeSurge(): void {
    if (!this.surgeActive) return;
    this.surgeActive = false;
    this.surgeTimer = 0;
    this.surgeIntensity = 0;
    this.surgeCooldown = 5.5;
    this.score += 50;
    this.audio.playStabilize();
    navigator.vibrate?.(15);

    const cx = this.layout.stabilizeBtn.x + this.layout.stabilizeBtn.w / 2;
    const cy = this.layout.stabilizeBtn.y;
    this.addPopup(cx, cy, '+50 DP STABILIZED', '#00E5FF');
    this.spawnSparks(cx, cy + 20, '#00E5FF', 16);
    this.syncHandle();
  }

  public lockIn(): void {
    if (this.screen !== 'playing' || this.feedbackTimer > 0) return;

    const chosen = Math.round(this.sliderValue);
    const target = this.activeChallenge.targetStep;
    this.attemptedCount++;
    this.drifting = false;
    this.surgeActive = false;
    this.surgeIntensity = 0;

    const thumbX =
      this.layout.trackX0 +
      ((chosen - this.activeChallenge.minStep) /
        Math.max(1, this.activeChallenge.maxStep - this.activeChallenge.minStep)) *
        (this.layout.trackX1 - this.layout.trackX0);

    if (chosen === target) {
      this.correctCount++;
      this.combo++;
      const mult = this.getMultiplier();
      if (mult > this.maxCombo) this.maxCombo = mult;

      const speedBonus = Math.max(0, Math.round(50 - this.readingElapsed * 5));
      const gained = 100 * mult + speedBonus;
      this.score += gained;

      this.feedbackCorrect = true;
      this.feedbackText = `✓ CALIBRATED! +${gained} DP${mult > 1 ? ` (${mult}× COMBO)` : ''}`;
      this.feedbackExplain = this.activeChallenge.explanation;
      this.feedbackTimer = 1.35;

      this.audio.playSuccess(mult);
      navigator.vibrate?.(18);
      this.addPopup(thumbX, this.layout.trackY - 26, `+${gained} DP`, '#00E676');
      this.spawnSparks(thumbX, this.layout.trackY, DOMAIN_META[this.activeChallenge.domain].accent, 22);
    } else {
      this.combo = 0;
      if (this.mode === 'endless') {
        this.lives = Math.max(0, this.lives - 1);
      }

      this.feedbackCorrect = false;
      const meta = DOMAIN_META[this.activeChallenge.domain];
      const targetStr = this.activeChallenge.isRatioMode ? `10^${target}` : meta.formatStep(target);
      this.feedbackText = `✕ MISMATCH — TARGET WAS ${targetStr}`;
      this.feedbackExplain = this.activeChallenge.explanation;
      this.feedbackTimer = 1.85;

      this.shakeTimer = 0.25;
      this.shakeMag = 6;
      this.audio.playError();
      navigator.vibrate?.([25, 30, 25]);
      this.addPopup(thumbX, this.layout.trackY - 26, 'MISCALIBRATED', '#FF5252');
      this.spawnSparks(thumbX, this.layout.trackY, '#FF5252', 14);
    }

    this.syncHandle();
  }

  private finishGame(): void {
    this.screen = 'gameover';
    const accuracy = this.attemptedCount > 0 ? Math.round((this.correctCount / this.attemptedCount) * 100) : 0;

    if (this.mode === 'shift' && this.score > this.bestShiftScore) {
      this.bestShiftScore = this.score;
      saveState('decade_scale_lab_best', { shift: this.bestShiftScore, endless: this.bestEndlessScore });
    } else if (this.mode === 'endless' && this.score > this.bestEndlessScore) {
      this.bestEndlessScore = this.score;
      saveState('decade_scale_lab_best', { shift: this.bestShiftScore, endless: this.bestEndlessScore });
    }

    this.statScore.textContent = this.score.toLocaleString();
    this.statAccuracy.textContent = `${accuracy}%`;
    this.statCombo.textContent = `${this.maxCombo}×`;

    const bestVal = this.mode === 'shift' ? this.bestShiftScore : this.bestEndlessScore;
    this.bestScoreLine.textContent = `Best ${this.mode === 'shift' ? 'Shift' : 'Endless'}: ${bestVal.toLocaleString()} DP`;

    if (this.mode === 'endless') {
      this.summaryBadge.innerHTML = '<span class="dot"></span> ENDLESS SHIFT ENDED';
      this.summaryHeading.textContent = 'Console Offline';
      this.summarySub.textContent = `Completed ${this.correctCount} accurate logarithmic calibrations.`;
    } else {
      this.summaryBadge.innerHTML = '<span class="dot"></span> SHIFT COMPLETE';
      this.summaryHeading.textContent = accuracy >= 80 ? 'Chief Analyst!' : 'Shift Report';
      this.summarySub.textContent = 'All Acoustics, pH, and Richter multi-order sensors calibrated.';
    }

    this.summaryOverlay.classList.remove('hidden');
    this.syncHandle();
  }

  public step(dt: number): void {
    this.time += dt;

    // Title screen ambient live animation
    if (this.screen === 'title') {
      const demoSpan = this.activeChallenge.maxStep - this.activeChallenge.minStep;
      this.displaySliderValue = (Math.sin(this.time * 0.7) * 0.5 + 0.5) * demoSpan;
      this.sliderValue = Math.round(this.displaySliderValue);
      this.syncHandle();
      return;
    }

    if (this.screen !== 'playing' || this.paused) return;

    this.pollGamepad();

    // Update particles & popups
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    // Smooth visual interpolation toward sliderValue
    this.displaySliderValue += (this.sliderValue - this.displaySliderValue) * Math.min(1, dt * 18);

    // Feedback phase before advancing to next reading
    if (this.feedbackTimer > 0) {
      this.feedbackTimer -= dt;
      if (this.feedbackTimer <= 0) {
        this.feedbackTimer = 0;
        if (this.mode === 'endless' && this.lives <= 0) {
          this.finishGame();
          return;
        }
        if (this.mode === 'shift' && this.readingIndex + 1 >= this.challenges.length) {
          this.finishGame();
          return;
        }
        this.loadReading(this.readingIndex + 1);
      }
      this.syncHandle();
      return;
    }

    this.readingElapsed += dt;

    // Dial Slip mechanic: if player releases dial above minStep and waits > 1.3s, dial slowly slips toward 0
    if (!this.isDragging && this.sliderValue > this.activeChallenge.minStep) {
      this.idleSinceMove += dt;
      const grace = Math.max(0.85, 1.45 - this.readingIndex * 0.04);
      if (this.idleSinceMove > grace) {
        this.drifting = true;
        const slipRate = 0.55 + Math.min(0.85, this.readingIndex * 0.06); // steps per second
        this.sliderValue = Math.max(this.activeChallenge.minStep, this.sliderValue - slipRate * dt);
        this.audio.playDriftPulse();
      }
    } else {
      this.drifting = false;
    }

    // Power Surge mechanic
    if (this.surgeActive) {
      this.surgeTimer -= dt;
      this.surgeIntensity = Math.min(1, this.surgeTimer / 0.4);
      if (this.surgeTimer <= 0) {
        this.surgeActive = false;
        this.surgeIntensity = 0;
        this.surgeCooldown = Math.max(3.5, 6.2 - this.readingIndex * 0.2);
      }
    } else {
      this.surgeCooldown -= dt;
      if (this.surgeCooldown <= 0) {
        this.surgeActive = true;
        this.surgeTimer = 2.6;
        this.surgeIntensity = 1;
        this.shakeTimer = 0.22;
        this.shakeMag = 4;
        this.audio.playPowerSurge();
        this.spawnSparks(
          this.layout.promptBay.x + this.layout.promptBay.w * 0.5,
          this.layout.promptBay.y + this.layout.promptBay.h - 24,
          '#FF4081',
          18
        );
      }
    }

    this.syncHandle();
  }

  private render(): void {
    const shakeOffset =
      this.shakeTimer > 0
        ? {
            x: (Math.random() * 2 - 1) * this.shakeMag * (this.shakeTimer / 0.25),
            y: (Math.random() * 2 - 1) * this.shakeMag * (this.shakeTimer / 0.25),
          }
        : { x: 0, y: 0 };

    renderConsole(this.ctx, this.layout, this.assets, {
      time: this.time,
      screen: this.screen,
      mode: this.mode,
      score: this.score,
      lives: this.lives,
      combo: this.combo,
      multiplier: this.getMultiplier(),
      readingIndex: this.readingIndex,
      totalReadings: this.challenges.length,
      challenge: this.activeChallenge,
      sliderValue: this.sliderValue,
      displaySliderValue: this.displaySliderValue,
      isDragging: this.isDragging,
      drifting: this.drifting,
      driftProgress: this.drifting ? 1 : 0,
      surgeActive: this.surgeActive,
      surgeIntensity: this.surgeIntensity,
      surgeTimeLeft: this.surgeTimer,
      feedbackTimer: this.feedbackTimer,
      feedbackCorrect: this.feedbackCorrect,
      feedbackText: this.feedbackText,
      feedbackExplain: this.feedbackExplain,
      muted: this.audio.isMuted(),
      isCoarsePointer: this.isCoarsePointer,
      popups: this.popups,
      sparks: this.sparks,
      shakeOffset,
    });
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastRafTime) / 1000));
    this.lastRafTime = now;
    this.step(dt);
    this.render();
    requestAnimationFrame(this.loop);
  };

  private exposeHandle(): void {
    window.game = {
      state: {
        screen: this.screen,
        mode: this.mode,
        score: this.score,
        lives: this.lives,
        combo: this.combo,
        multiplier: this.getMultiplier(),
        maxCombo: this.maxCombo,
        readingIndex: this.readingIndex,
        totalReadings: this.challenges.length,
        correctCount: this.correctCount,
        attemptedCount: this.attemptedCount,
        sliderValue: this.sliderValue,
        targetStep: this.activeChallenge.targetStep,
        domain: this.activeChallenge.domain,
        surgeActive: this.surgeActive,
        drifting: this.drifting,
        player: { x: 0, y: 0, sliderStep: Math.round(this.sliderValue) },
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.ceil(seconds * 60));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.step(dt);
        }
        this.render();
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      setSlider: (step: number) => {
        this.setSliderStep(step, false);
        this.displaySliderValue = this.sliderValue;
        this.render();
      },
      lockIn: () => {
        this.lockIn();
        this.render();
      },
      stabilize: () => {
        this.stabilizeSurge();
        this.render();
      },
    };
  }

  private syncHandle(): void {
    if (!window.game) return;
    const s = window.game.state;
    s.screen = this.screen;
    s.mode = this.mode;
    s.score = this.score;
    s.lives = this.lives;
    s.combo = this.combo;
    s.multiplier = this.getMultiplier();
    s.maxCombo = this.maxCombo;
    s.readingIndex = this.readingIndex;
    s.totalReadings = this.challenges.length;
    s.correctCount = this.correctCount;
    s.attemptedCount = this.attemptedCount;
    s.sliderValue = Number(this.sliderValue.toFixed(2));
    s.targetStep = this.activeChallenge.targetStep;
    s.domain = this.activeChallenge.domain;
    s.surgeActive = this.surgeActive;
    s.drifting = this.drifting;
    s.player.sliderStep = Math.round(this.sliderValue);
    const span = Math.max(1, this.activeChallenge.maxStep - this.activeChallenge.minStep);
    s.player.x = Math.round(
      this.layout.trackX0 +
        ((this.displaySliderValue - this.activeChallenge.minStep) / span) *
          (this.layout.trackX1 - this.layout.trackX0)
    );
    s.player.y = Math.round(this.layout.trackY);
  }
}

new DecadeScaleLabGame();
