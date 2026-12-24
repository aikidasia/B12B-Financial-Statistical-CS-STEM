import { loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import { StudioAudio } from './audio';
import { CHALLENGES, getChallenge } from './challenges';
import { classifySeries, computeLimit, computeTerms, JEWEL_PALETTE } from './math';
import { StudioRenderer } from './renderer';
import {
  Challenge,
  ExplosionShard,
  GameMode,
  SaveData,
  ScreenState,
  SparkParticle,
  VisualStyle,
} from './types';
import { StudioUI } from './ui';

const DEFAULT_SAVE: SaveData = {
  highScore: 0,
  bestStreak: 0,
  challengesCleared: 0,
};

const MAX_LIVES = 3;

class InfiniteMosaicLab {
  private renderer: StudioRenderer;
  private ui: StudioUI;
  private audio: StudioAudio;

  private screen: ScreenState = 'title';
  private mode: GameMode = 'challenge';
  private visualStyle: VisualStyle = 'squares';

  private a1 = 0.5;
  private r = 0.5;
  private n = 12;

  private score = 0;
  private highScore = 0;
  private streak = 0;
  private bestStreak = 0;
  private lives = MAX_LIVES;
  private challengeIndex = 0;
  private currentChallenge: Challenge = getChallenge(0);

  private time = 0;
  private paused = false;
  private lastRafTime = 0;

  // Animation state
  private visibleTerms = 12;
  private animatingTerms = false;
  private verifyingChallenge = false;
  private lastChimedTerm = 0;
  private sandboxAutoPlay = false;

  // Juice & feedback state
  private exploded = false;
  private explodeFlash = 0;
  private convergeGlow = 0;
  private shakeIntensity = 0;
  private nextChallengeTimer = 0;
  private hoveredIndex: number | null = null;
  private shards: ExplosionShard[] = [];
  private sparks: SparkParticle[] = [];

  constructor() {
    const canvas = document.getElementById('studio-canvas') as HTMLCanvasElement;
    this.renderer = new StudioRenderer(canvas);
    this.audio = new StudioAudio();

    this.ui = new StudioUI({
      onStartChallenge: () => this.startChallengeRun(),
      onStartSandbox: () => this.startSandbox(),
      onSwitchMode: (m) => this.switchMode(m),
      onToggleMute: () => {
        const muted = this.audio.toggleMute();
        this.ui.syncMute(muted);
      },
      onChangeA1: (val) => this.handleParamChange(val, this.r, this.n),
      onChangeR: (val) => this.handleParamChange(this.a1, val, this.n),
      onChangeN: (val) => this.handleParamChange(this.a1, this.r, val),
      onChangeStyle: (style) => {
        this.audio.unlockAndStartBgm();
        this.audio.playClick(true);
        this.visualStyle = style;
        this.ui.syncStyle(style);
      },
      onPrimaryAction: () => this.handlePrimaryAction(),
      onSecondaryAction: () => this.handleSecondaryAction(),
      onSelectPreset: (preset) => this.applySandboxPreset(preset),
    });

    this.bindInputEvents(canvas);
    this.registerWindowHandle();
  }

  public async init(): Promise<void> {
    this.renderer.resize();
    window.addEventListener('resize', () => this.renderer.resize());

    // Wait for OFL studio fonts if available
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }

    // Hydrate lifetime records safely
    const saved = await loadState<SaveData>('mosaic_records', DEFAULT_SAVE);
    this.highScore = Number.isFinite(saved.highScore) ? saved.highScore : 0;
    this.bestStreak = Number.isFinite(saved.bestStreak) ? saved.bestStreak : 0;

    registerAutoSave(() => ({
      mosaic_records: {
        highScore: this.highScore,
        bestStreak: this.bestStreak,
        challengesCleared: this.challengeIndex,
      },
    }));

    void this.audio.preload();
    this.ui.syncMute(this.audio.isMuted());

    // Live animated title backdrop showcase
    this.a1 = 0.5;
    this.r = 0.5;
    this.n = 12;
    this.visibleTerms = 0;
    this.animatingTerms = true;
    this.syncAllUI();

    this.lastRafTime = performance.now();
    requestAnimationFrame((now) => this.loop(now));
  }

  private bindInputEvents(canvas: HTMLCanvasElement): void {
    const unlockOnce = () => this.audio.unlockAndStartBgm();
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    canvas.addEventListener('pointermove', (e) => {
      if (this.screen !== 'playing' || this.exploded) {
        this.hoveredIndex = null;
        return;
      }
      this.hoveredIndex = this.renderer.hitTestTile(e.clientX, e.clientY, this.visualStyle);
    });

    canvas.addEventListener('pointerleave', () => {
      this.hoveredIndex = null;
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'playing' || this.exploded) return;
      const hit = this.renderer.hitTestTile(e.clientX, e.clientY, this.visualStyle);
      this.hoveredIndex = hit;
      if (hit !== null) {
        this.audio.playTileChime(hit, this.r < 0 && hit % 2 === 0);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'm' || e.key === 'M') {
        const muted = this.audio.toggleMute();
        this.ui.syncMute(muted);
      } else if ((e.key === 'Enter' || e.key === ' ') && this.screen === 'playing') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'INPUT') {
          e.preventDefault();
          this.handlePrimaryAction();
        }
      }
    });
  }

  public startChallengeRun(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick(true);

    this.screen = 'playing';
    this.mode = 'challenge';
    this.score = 0;
    this.streak = 0;
    this.lives = MAX_LIVES;
    this.challengeIndex = 0;
    this.sandboxAutoPlay = false;
    this.loadChallenge(0);
    this.syncAllUI();
  }

  public startSandbox(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick(true);

    this.screen = 'playing';
    this.mode = 'sandbox';
    this.exploded = false;
    this.verifyingChallenge = false;
    this.nextChallengeTimer = 0;
    this.shards = [];
    this.sparks = [];
    this.a1 = 0.5;
    this.r = 0.5;
    this.n = 12;
    this.visibleTerms = 0;
    this.animatingTerms = true;
    this.lastChimedTerm = 0;
    this.sandboxAutoPlay = false;
    this.ui.unlockAllSliders();
    this.syncAllUI();
    this.ui.showBanner('Sandbox ready — adjust a₁, r, and N freely to explore convergence!', 'neutral', 2400);
  }

  private switchMode(newMode: GameMode): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick(true);
    if (this.screen === 'title') {
      if (newMode === 'challenge') this.startChallengeRun();
      else this.startSandbox();
      return;
    }
    if (newMode === this.mode && this.screen === 'playing') return;
    if (newMode === 'challenge') {
      this.startChallengeRun();
    } else {
      this.startSandbox();
    }
  }

  private loadChallenge(idx: number): void {
    this.challengeIndex = idx;
    this.currentChallenge = getChallenge(idx);
    this.a1 = this.currentChallenge.startA1;
    this.r = this.currentChallenge.startR;
    this.n = 12;
    this.visualStyle = this.currentChallenge.preferredStyle ?? 'squares';
    this.exploded = false;
    this.verifyingChallenge = false;
    this.nextChallengeTimer = 0;
    this.visibleTerms = 4; // subtle preview of initial state
    this.animatingTerms = false;
    this.lastChimedTerm = 0;
    this.shards = [];
    this.ui.syncChallenge(this.currentChallenge, idx, CHALLENGES.length);
    this.ui.syncStyle(this.visualStyle);
    this.syncAllUI();
  }

  public handleParamChange(a1: number, r: number, n: number): void {
    this.audio.unlockAndStartBgm();
    const clampedA1 = Math.max(0.05, Math.min(1.0, Math.round(a1 * 100) / 100));
    const clampedR = Math.max(-0.95, Math.min(1.25, Math.round(r * 100) / 100));
    const clampedN = Math.max(1, Math.min(20, Math.round(n)));

    if (clampedA1 !== this.a1 || clampedR !== this.r || clampedN !== this.n) {
      this.audio.playClick(false);
    }

    this.a1 = clampedA1;
    this.r = clampedR;
    this.n = clampedN;
    this.exploded = false;
    this.verifyingChallenge = false;
    this.nextChallengeTimer = 0;
    this.shards = [];

    if (this.mode === 'sandbox') {
      this.visibleTerms = this.n;
      this.animatingTerms = false;
    } else {
      // Live preview up to 5 terms while tuning in Challenge Mode
      this.visibleTerms = 5;
      this.animatingTerms = false;
    }

    this.syncAllUI();
  }

  public handlePrimaryAction(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick(true);

    if (this.mode === 'challenge') {
      if (this.verifyingChallenge) return;
      if (this.nextChallengeTimer > 0) {
        this.nextChallengeTimer = 0;
        this.loadChallenge(this.challengeIndex + 1);
        return;
      }
      this.exploded = false;
      this.shards = [];
      this.visibleTerms = 0;
      this.lastChimedTerm = 0;
      this.animatingTerms = true;
      this.verifyingChallenge = true;
    } else {
      // Sandbox: toggle animated step-through tiling
      if (this.exploded) {
        this.exploded = false;
        this.shards = [];
      }
      if (this.sandboxAutoPlay) {
        this.sandboxAutoPlay = false;
        this.animatingTerms = false;
      } else {
        this.visibleTerms = 0;
        this.lastChimedTerm = 0;
        this.sandboxAutoPlay = true;
        this.animatingTerms = true;
      }
      this.ui.syncMode(this.mode, this.sandboxAutoPlay);
    }
  }

  private handleSecondaryAction(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick(false);
    if (this.mode === 'challenge') {
      this.loadChallenge(this.challengeIndex);
    } else {
      this.sandboxAutoPlay = false;
      this.exploded = false;
      this.shards = [];
      this.a1 = 0.5;
      this.r = 0.5;
      this.n = 12;
      this.visibleTerms = 12;
      this.animatingTerms = false;
      this.syncAllUI();
    }
  }

  private applySandboxPreset(preset: string): void {
    this.audio.unlockAndStartBgm();
    this.audio.playClick(true);
    this.exploded = false;
    this.shards = [];
    this.sandboxAutoPlay = true;
    this.animatingTerms = true;
    this.visibleTerms = 0;
    this.lastChimedTerm = 0;

    switch (preset) {
      case 'halving':
        this.a1 = 0.5;
        this.r = 0.5;
        this.n = 12;
        this.visualStyle = 'squares';
        break;
      case 'thirds':
        this.a1 = 0.6;
        this.r = 0.2;
        this.n = 10;
        this.visualStyle = 'squares';
        break;
      case 'alternating':
        this.a1 = 0.75;
        this.r = -0.5;
        this.n = 12;
        this.visualStyle = 'squares';
        break;
      case 'diverge':
        this.a1 = 0.35;
        this.r = 1.1;
        this.n = 10;
        break;
    }
    this.ui.syncStyle(this.visualStyle);
    this.syncAllUI();
  }

  private triggerGridExplosion(reason: string, penalizeChallenge: boolean): void {
    if (this.exploded) return;
    this.exploded = true;
    this.animatingTerms = false;
    this.verifyingChallenge = false;
    this.sandboxAutoPlay = false;
    this.explodeFlash = 1.0;
    this.shakeIntensity = 14;
    this.audio.playExplosion();

    if (navigator.vibrate) {
      navigator.vibrate([25, 35, 45]);
    }

    // Spawn 52 chaotic mosaic shards bursting outward from the 1x1 frame
    const layout = this.renderer.getFrameLayout();
    const cx = layout.x + layout.size * 0.5;
    const cy = layout.y + layout.size * 0.5;
    this.shards = [];
    for (let i = 0; i < 52; i++) {
      const angle = (Math.PI * 2 * i) / 52 + (Math.random() - 0.5) * 0.4;
      const speed = 130 + Math.random() * 340;
      const pal = JEWEL_PALETTE[i % JEWEL_PALETTE.length];
      this.shards.push({
        x: cx + (Math.random() - 0.5) * layout.size * 0.75,
        y: cy + (Math.random() - 0.5) * layout.size * 0.75,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: 8 + Math.random() * 18,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 9,
        sides: i % 3 === 0 ? 4 : i % 3 === 1 ? 3 : 6,
        color: i % 4 === 0 ? '#ff5b73' : pal.fill,
        alpha: 1,
        life: 0,
        maxLife: 1.3 + Math.random() * 0.9,
      });
    }

    if (penalizeChallenge && this.mode === 'challenge') {
      this.streak = 0;
      this.lives = Math.max(0, this.lives - 1);
      this.ui.syncHud(this.score, this.streak, this.lives);
      this.ui.showBanner(reason, 'danger', 3400);

      if (this.lives <= 0) {
        this.screen = 'gameover';
        this.highScore = Math.max(this.highScore, this.score);
        this.persistRecords();
        this.ui.syncGameOver(this.score, this.bestStreak, this.highScore, reason);
        this.ui.syncScreen('gameover');
      }
    } else {
      this.ui.showBanner(reason, 'danger', 3200);
      this.ui.syncMode(this.mode, false);
    }
  }

  private evaluateChallengeCompletion(): void {
    this.verifyingChallenge = false;
    const status = classifySeries(this.a1, this.r);
    const limit = computeLimit(this.a1, this.r);

    if (status === 'diverges') {
      this.triggerGridExplosion('DIVERGENT! |r| ≥ 1 — terms never shrink to 0. Streak reset!', true);
      return;
    }
    if (status === 'overflow' || limit === null) {
      this.triggerGridExplosion(
        `OVERFLOW! S∞ = ${limit?.toFixed(2) ?? '∞'} exceeds the 1×1 frame. Streak reset!`,
        true,
      );
      return;
    }

    const diff = Math.abs(limit - this.currentChallenge.targetLimit);
    if (diff <= this.currentChallenge.tolerance) {
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const mult = Math.min(5, 1 + Math.floor(this.streak / 2));
      const isExact = diff <= 0.0025;
      const pts = (isExact ? 150 : 100) * mult;
      this.score += pts;
      this.highScore = Math.max(this.highScore, this.score);
      this.convergeGlow = 1.0;

      this.audio.playConvergeChord();
      if (navigator.vibrate) navigator.vibrate(15);
      this.spawnConvergenceSparks();
      this.persistRecords();

      this.ui.syncHud(this.score, this.streak, this.lives);
      this.ui.showBanner(
        `${isExact ? 'EXACT CONVERGENCE!' : 'CONVERGED!'} S∞ = ${limit.toFixed(2)} · +${pts} pts (×${mult} streak)`,
        'success',
        2600,
      );

      this.nextChallengeTimer = 1.75;
    } else {
      // Converged inside the frame, but missed the target limit line
      this.streak = 0;
      this.ui.syncHud(this.score, this.streak, this.lives);
      const dir = limit < this.currentChallenge.targetLimit ? 'short of' : 'past';
      this.ui.showBanner(
        `Settled at S∞ = ${limit.toFixed(2)} — ${dir} target ${this.currentChallenge.targetLimit.toFixed(2)}. Adjust & retry!`,
        'neutral',
        3000,
      );
    }
  }

  private spawnConvergenceSparks(): void {
    const layout = this.renderer.getFrameLayout();
    const limit = computeLimit(this.a1, this.r) ?? 1;
    const lx =
      this.visualStyle === 'squares'
        ? layout.x + Math.min(1, limit) * layout.size
        : layout.x + layout.size * 0.5;
    for (let i = 0; i < 36; i++) {
      const sy =
        this.visualStyle === 'squares'
          ? layout.y + Math.random() * layout.size
          : layout.y + layout.size * 0.5;
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 140;
      this.sparks.push({
        x: lx,
        y: sy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        radius: 2 + Math.random() * 3,
        color: i % 2 === 0 ? '#5be4ff' : '#f0c96e',
        alpha: 1,
        life: 0,
        maxLife: 0.7 + Math.random() * 0.55,
      });
    }
  }

  private persistRecords(): void {
    void saveState<SaveData>('mosaic_records', {
      highScore: this.highScore,
      bestStreak: this.bestStreak,
      challengesCleared: this.challengeIndex,
    });
  }

  private syncAllUI(): void {
    this.ui.syncScreen(this.screen);
    this.renderer.resize();
    this.ui.syncMode(this.mode, this.sandboxAutoPlay);
    this.ui.syncHud(this.score, this.streak, this.lives);

    const terms = computeTerms(this.a1, this.r, this.n);
    const partial = terms.length > 0 ? terms[terms.length - 1].partialSum : 0;
    const indexBase = this.mode === 'challenge' ? (this.currentChallenge.indexBase ?? 1) : 1;
    this.ui.syncParams(this.a1, this.r, this.n, partial, this.mode, indexBase);
  }

  public step(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.time += clampedDt;

    // Decay visual feedback timers
    this.explodeFlash = Math.max(0, this.explodeFlash - clampedDt * 1.4);
    this.convergeGlow = Math.max(0, this.convergeGlow - clampedDt * 0.9);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - clampedDt * 34);

    // Title screen gentle looping showcase
    if (this.screen === 'title') {
      this.visibleTerms += clampedDt * 2.2;
      if (this.visibleTerms > this.n + 3.5) {
        this.visibleTerms = 0;
        this.visualStyle = this.visualStyle === 'squares' ? 'snowflake' : 'squares';
      }
    }

    // Active tiling animation
    if (this.screen === 'playing' && this.animatingTerms && !this.exploded) {
      const rate = this.mode === 'challenge' ? 5.8 : 3.2;
      this.visibleTerms += clampedDt * rate;

      const currentInt = Math.min(this.n, Math.floor(this.visibleTerms));
      if (currentInt > this.lastChimedTerm && currentInt >= 1) {
        this.lastChimedTerm = currentInt;
        this.audio.playTileChime(currentInt, this.r < 0 && currentInt % 2 === 0);

        // Check mid-animation breach for dramatic explosion!
        const terms = computeTerms(this.a1, this.r, currentInt);
        const curSum = terms[terms.length - 1]?.partialSum ?? 0;
        const status = classifySeries(this.a1, this.r);
        if (
          (status === 'diverges' && currentInt >= 4) ||
          (curSum > 1.015 && currentInt >= 2)
        ) {
          const msg =
            status === 'diverges'
              ? 'DIVERGENT EXPLOSION! |r| ≥ 1 — terms never shrink to zero!'
              : `GRID OVERFLOW! Partial sum S${currentInt} = ${curSum.toFixed(2)} breached the 1×1 frame!`;
          this.triggerGridExplosion(msg, this.mode === 'challenge');
        }
      }

      if (this.visibleTerms >= this.n && !this.exploded) {
        this.visibleTerms = this.n;
        this.animatingTerms = false;
        if (this.verifyingChallenge) {
          this.evaluateChallengeCompletion();
        } else if (this.sandboxAutoPlay) {
          this.sandboxAutoPlay = false;
          this.ui.syncMode(this.mode, false);
          if (classifySeries(this.a1, this.r) === 'converges') {
            this.convergeGlow = 0.7;
            this.audio.playConvergeChord();
          }
        }
      }
    }

    // Auto-advance after challenge win
    if (this.nextChallengeTimer > 0 && this.screen === 'playing') {
      this.nextChallengeTimer -= clampedDt;
      if (this.nextChallengeTimer <= 0) {
        this.nextChallengeTimer = 0;
        this.loadChallenge(this.challengeIndex + 1);
      }
    }

    // Update explosion shards
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      sh.life += clampedDt;
      sh.x += sh.vx * clampedDt;
      sh.y += sh.vy * clampedDt;
      sh.vy += 260 * clampedDt; // subtle gravity
      sh.angle += sh.vAngle * clampedDt;
      sh.alpha = Math.max(0, 1 - sh.life / sh.maxLife);
      if (sh.life >= sh.maxLife) {
        this.shards.splice(i, 1);
      }
    }

    // Update convergence sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life += clampedDt;
      sp.x += sp.vx * clampedDt;
      sp.y += sp.vy * clampedDt;
      sp.vx *= 0.96;
      sp.vy *= 0.96;
      sp.alpha = Math.max(0, 1 - sp.life / sp.maxLife);
      if (sp.life >= sp.maxLife) {
        this.sparks.splice(i, 1);
      }
    }
  }

  private render(): void {
    this.renderer.render({
      mode: this.mode,
      visualStyle: this.visualStyle,
      a1: this.a1,
      r: this.r,
      n: this.n,
      visibleTerms: this.visibleTerms,
      targetLimit: this.mode === 'challenge' ? this.currentChallenge.targetLimit : null,
      exploded: this.exploded,
      explodeFlash: this.explodeFlash,
      convergeGlow: this.convergeGlow,
      shakeIntensity: this.shakeIntensity,
      time: this.time,
      hoveredIndex: this.hoveredIndex,
      shards: this.shards,
      sparks: this.sparks,
    });
  }

  private loop(now: number): void {
    const dt = (now - this.lastRafTime) / 1000;
    this.lastRafTime = now;
    if (!this.paused) {
      this.step(dt);
    }
    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state() {
        const terms = computeTerms(self.a1, self.r, self.n);
        const partialSum = terms.length > 0 ? terms[terms.length - 1].partialSum : 0;
        return {
          screen: self.screen,
          mode: self.mode,
          visualStyle: self.visualStyle,
          score: self.score,
          highScore: self.highScore,
          streak: self.streak,
          lives: self.lives,
          challengeIndex: self.challengeIndex,
          a1: self.a1,
          r: self.r,
          n: self.n,
          partialSum,
          limitSum: computeLimit(self.a1, self.r),
          status: classifySeries(self.a1, self.r),
          exploded: self.exploded,
          player: { x: self.a1, y: self.r },
        };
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
        self.lastRafTime = performance.now();
      },
      startChallenge() {
        self.startChallengeRun();
      },
      startSandbox() {
        self.startSandbox();
      },
      setParams(a1: number, r: number, n?: number) {
        self.handleParamChange(a1, r, n ?? self.n);
      },
      triggerVerify() {
        self.handlePrimaryAction();
      },
    };
  }
}

const app = new InfiniteMosaicLab();
void app.init();
