import Phaser from 'phaser';
import EventEmitter from 'eventemitter3';
import {
  GameScreen,
  LevelConfig,
  ParamKey,
  ParametricParams,
  SimulationAnalysis,
} from '../types';
import { LEVELS } from '../data/levels';
import {
  GRID_LIMIT,
  analyzeChoreography,
  evaluateDrone,
  evaluateVelocity,
  evaluateWind,
} from '../math/parametric';
import { SoundManager } from '../audio/soundManager';

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: number;
}

export interface ShowResultPayload {
  won: boolean;
  score: number;
  stars: number;
  safeCrossings: number;
  multiplier: number;
  collisionT?: number;
  collisionX?: number;
  collisionY?: number;
  reason?: string;
}

export class SkyShowScene extends Phaser.Scene {
  public bus = new EventEmitter();
  public soundManager!: SoundManager;

  public screen: GameScreen = 'title';
  public mode: 'scrub' | 'show' | 'result' = 'scrub';
  public levelIndex = 0;
  public level: LevelConfig = LEVELS[0];
  public paramsA: ParametricParams = { ...LEVELS[0].droneA };
  public paramsB: ParametricParams = { ...LEVELS[0].droneBInitial };
  public analysis!: SimulationAnalysis;

  public t = 0;
  public isPlaying = true;
  public score = 0;
  public lives = 3;

  // Layout bounds for coordinate grid in screen space
  private stageCx = 440;
  private stageCy = 360;
  private gridScale = 52;

  // Phaser Display Objects
  private bgImage!: Phaser.GameObjects.Image;
  private gridGfx!: Phaser.GameObjects.Graphics;
  private windGfx!: Phaser.GameObjects.Graphics;
  private trailGfx!: Phaser.GameObjects.Graphics;
  private overlayGfx!: Phaser.GameObjects.Graphics;
  private particleGfx!: Phaser.GameObjects.Graphics;

  private droneASprite!: Phaser.GameObjects.Image;
  private droneBSprite!: Phaser.GameObjects.Image;
  private droneAGlow!: Phaser.GameObjects.Arc;
  private droneBGlow!: Phaser.GameObjects.Arc;

  private checkpointSprites: Map<string, Phaser.GameObjects.Image> = new Map();
  private axisLabels: Phaser.GameObjects.Text[] = [];
  private markerLabels: Phaser.GameObjects.Text[] = [];
  private windBannerText!: Phaser.GameObjects.Text;

  // Runtime VFX pools
  private sparks: SparkParticle[] = [];
  private rings: ShockwaveRing[] = [];
  private triggeredCrossings = new Set<string>();
  private triggeredCheckpoints = new Set<string>();
  private triggeredCollisions = new Set<number>();
  private lastWindActive = false;

  // Pointer scrubbing on canvas
  private isDraggingCanvas = false;
  private dragStartX = 0;
  private dragStartT = 0;

  // Gamepad edge-detect
  private prevGamepadButtons: boolean[] = [];

  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super('SkyShowScene');
  }

  init(data?: { soundManager?: SoundManager }): void {
    if (data?.soundManager) {
      this.soundManager = data.soundManager;
    }
    this.sparks = [];
    this.rings = [];
    this.triggeredCrossings.clear();
    this.triggeredCheckpoints.clear();
    this.triggeredCollisions.clear();
    this.lastWindActive = false;
    this.isDraggingCanvas = false;
  }

  preload(): void {
    this.load.image('night_sky', 'assets/backgrounds/night_sky.png');
    this.load.image('drone_cyan', 'assets/sprites/drone_cyan.png');
    this.load.image('drone_magenta', 'assets/sprites/drone_magenta.png');
    this.load.image('checkpoint_ring', 'assets/sprites/checkpoint_ring.png');
  }

  create(): void {
    // Background image
    this.bgImage = this.add.image(0, 0, 'night_sky').setOrigin(0.5, 0.5).setDepth(0);

    // Layered graphics
    this.gridGfx = this.add.graphics().setDepth(2);
    this.windGfx = this.add.graphics().setDepth(3);
    this.trailGfx = this.add.graphics().setDepth(5);
    this.overlayGfx = this.add.graphics().setDepth(8);
    this.particleGfx = this.add.graphics().setDepth(12);

    // Additive glow halos behind drones
    this.droneAGlow = this.add
      .circle(0, 0, 28, 0x00f5ff, 0.24)
      .setDepth(9)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.droneBGlow = this.add
      .circle(0, 0, 28, 0xff45b5, 0.26)
      .setDepth(9)
      .setBlendMode(Phaser.BlendModes.ADD);

    // Drone sprites
    this.droneASprite = this.add.image(0, 0, 'drone_cyan').setDepth(10);
    this.droneBSprite = this.add.image(0, 0, 'drone_magenta').setDepth(10);

    // Wind indicator banner on stage
    this.windBannerText = this.add
      .text(0, 0, '', {
        fontFamily: 'SpaceMono, monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#9ff5f8',
        backgroundColor: 'rgba(8, 26, 40, 0.78)',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5, 0)
      .setDepth(14)
      .setVisible(false);

    // Create axis tick labels (-4 to +4)
    this.axisLabels = [];
    for (let i = -4; i <= 4; i++) {
      if (i === 0) continue;
      const lx = this.add
        .text(0, 0, `${i}`, {
          fontFamily: 'SpaceMono, monospace',
          fontSize: '11px',
          color: '#6b88ad',
        })
        .setOrigin(0.5, 0)
        .setDepth(4);
      const ly = this.add
        .text(0, 0, `${i}`, {
          fontFamily: 'SpaceMono, monospace',
          fontSize: '11px',
          color: '#6b88ad',
        })
        .setOrigin(1, 0.5)
        .setDepth(4);
      this.axisLabels.push(lx, ly);
    }

    // Load initial level (for title live attract mode, use a clean non-colliding Lissajous preview!)
    this.loadLevel(0, false);
    if (this.screen === 'title') {
      // On title screen, shift Drone B phase slightly so attract animation shows golden sparkles!
      this.paramsB.phix = Math.PI;
      this.recomputeAnalysis();
    }

    // Input: drag horizontally on canvas to scrub time t
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      if (this.screen !== 'playing' || this.mode === 'show') return;
      this.soundManager?.unlockAndStartBgm();
      this.isDraggingCanvas = true;
      this.dragStartX = ptr.x;
      this.dragStartT = this.t;
      this.isPlaying = false;
      this.bus.emit('playbackChanged', this.isPlaying);
    });

    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => {
      if (!this.isDraggingCanvas || this.screen !== 'playing' || this.mode === 'show') return;
      const dx = ptr.x - this.dragStartX;
      const span = Math.max(240, this.scale.width * 0.45);
      let nextT = this.dragStartT + (dx / span) * this.level.duration;
      nextT = ((nextT % this.level.duration) + this.level.duration) % this.level.duration;
      this.setTime(nextT, true);
    });

    this.input.on('pointerup', () => {
      this.isDraggingCanvas = false;
    });

    // Responsive resize handling
    this.resizeHandler = (gameSize: Phaser.Structs.Size) => {
      this.updateLayout(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
    });

    this.updateLayout(this.scale.width, this.scale.height);
    this.bus.emit('sceneReady');
  }

  public startFromTitle(): void {
    this.screen = 'playing';
    this.mode = 'scrub';
    this.loadLevel(this.levelIndex, true);
    this.isPlaying = true;
    this.updateLayout(this.scale.width, this.scale.height);
    this.bus.emit('stateChanged');
  }

  public loadLevel(index: number, resetParams = true): void {
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, index));
    this.levelIndex = clamped;
    this.level = LEVELS[clamped];
    this.mode = 'scrub';
    this.t = 0;

    if (resetParams) {
      this.paramsA = { ...this.level.droneA };
      this.paramsB = { ...this.level.droneBInitial };
    }

    this.rebuildCheckpointSprites();
    this.recomputeAnalysis();
    this.resetRunTriggers();
    this.updateLayout(this.scale.width, this.scale.height);
    this.bus.emit('levelLoaded', this.levelIndex);
    this.bus.emit('stateChanged');
  }

  public resetLevel(): void {
    this.loadLevel(this.levelIndex, true);
    this.isPlaying = true;
    this.bus.emit('playbackChanged', this.isPlaying);
  }

  public setParam(drone: 'A' | 'B', key: ParamKey, value: number): void {
    const target = drone === 'A' ? this.paramsA : this.paramsB;
    target[key] = value;
    this.recomputeAnalysis();
    this.resetRunTriggers();
    this.bus.emit('analysisUpdated', this.analysis);
    this.bus.emit('stateChanged');
  }

  public setTime(nextT: number, fromScrub = false): void {
    const clamped = Math.max(0, Math.min(this.level.duration, nextT));
    const prevT = this.t;
    this.t = clamped;
    if (fromScrub) {
      this.checkScrubEffects(prevT, clamped);
    }
    this.bus.emit('timeUpdated', this.t);
  }

  public togglePlayPause(): void {
    if (this.mode === 'show') {
      this.abortShow();
      return;
    }
    this.isPlaying = !this.isPlaying;
    this.bus.emit('playbackChanged', this.isPlaying);
  }

  public launchShow(): void {
    if (this.screen !== 'playing') return;
    if (this.mode === 'show') {
      this.abortShow();
      return;
    }
    this.soundManager?.playSfx('launch', { volume: 0.7 });
    this.mode = 'show';
    this.t = 0;
    this.isPlaying = true;
    this.resetRunTriggers();
    this.bus.emit('modeChanged', this.mode);
    this.bus.emit('playbackChanged', true);
    this.bus.emit('stateChanged');
  }

  public abortShow(): void {
    this.mode = 'scrub';
    this.isPlaying = false;
    this.bus.emit('modeChanged', this.mode);
    this.bus.emit('playbackChanged', false);
    this.bus.emit('stateChanged');
  }

  public returnToTuning(): void {
    this.mode = 'scrub';
    this.isPlaying = true;
    this.resetRunTriggers();
    this.bus.emit('modeChanged', this.mode);
    this.bus.emit('playbackChanged', true);
    this.bus.emit('stateChanged');
  }

  private resetRunTriggers(): void {
    this.triggeredCrossings.clear();
    this.triggeredCheckpoints.clear();
    this.triggeredCollisions.clear();
    this.lastWindActive = false;
  }

  private rebuildCheckpointSprites(): void {
    for (const sp of this.checkpointSprites.values()) {
      sp.destroy();
    }
    this.checkpointSprites.clear();

    for (const cp of this.level.checkpoints) {
      const sp = this.add.image(0, 0, 'checkpoint_ring').setDepth(6);
      if (cp.targetDrone === 'A') {
        sp.setTint(0x55f7ff);
      } else if (cp.targetDrone === 'B') {
        sp.setTint(0xff77cc);
      } else {
        sp.setTint(0xffd166);
      }
      this.checkpointSprites.set(cp.id, sp);
    }
  }

  private recomputeAnalysis(): void {
    this.analysis = analyzeChoreography(this.level, this.paramsA, this.paramsB);
    this.rebuildMarkerLabels();
  }

  private rebuildMarkerLabels(): void {
    for (const lbl of this.markerLabels) {
      lbl.destroy();
    }
    this.markerLabels = [];

    if (!this.analysis) return;

    // Crossing delta-t labels
    for (const cr of this.analysis.crossings) {
      const textStr = cr.isCollision
        ? `! t=${cr.tA.toFixed(2)}s`
        : `+${cr.deltaT.toFixed(1)}s`;
      const lbl = this.add
        .text(0, 0, textStr, {
          fontFamily: 'SpaceMono, monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: cr.isCollision ? '#ff9eb0' : '#ffe28a',
          backgroundColor: cr.isCollision
            ? 'rgba(70, 8, 22, 0.85)'
            : 'rgba(42, 30, 6, 0.82)',
          padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5, 1)
        .setDepth(13);
      lbl.setData('worldX', cr.x);
      lbl.setData('worldY', cr.y);
      lbl.setData('offsetY', -14);
      this.markerLabels.push(lbl);
    }
  }

  public updateLayout(width: number, height: number): void {
    if (!this.bgImage) return;

    // Cover background
    const bgScale = Math.max(width / this.bgImage.width, height / this.bgImage.height);
    this.bgImage.setPosition(width * 0.5, height * 0.5).setScale(bgScale);

    // Reserve space for HUD panels during gameplay
    const isNarrow = width <= 680;
    const isShort = height <= 460;
    const topReserve = this.screen === 'title' ? 24 : isShort ? 48 : 66;
    const bottomReserve = this.screen === 'title' ? 24 : isShort ? 56 : 74;
    const rightReserve =
      this.screen === 'title' ? 0 : isNarrow ? 0 : width <= 900 ? 286 : 336;
    const leftReserve = this.screen === 'title' ? 0 : 16;

    const availW = Math.max(180, width - leftReserve - rightReserve);
    const availH = Math.max(180, height - topReserve - bottomReserve);

    this.stageCx = leftReserve + availW * 0.5;
    this.stageCy = topReserve + availH * 0.5;
    // Grid spans [-5, +5] horizontally and [-4.2, +4.2] vertically
    this.gridScale = Math.min(availW / 10.6, availH / 8.8);

    // Scale drones cleanly to grid scale
    const dronePx = Phaser.Math.Clamp(this.gridScale * 0.78, 26, 54);
    this.droneASprite.setScale(dronePx / 256);
    this.droneBSprite.setScale(dronePx / 256);
    this.droneAGlow.setRadius(dronePx * 0.65);
    this.droneBGlow.setRadius(dronePx * 0.65);

    this.windBannerText.setPosition(this.stageCx, topReserve + 8);

    // Position axis labels
    let idx = 0;
    for (let i = -4; i <= 4; i++) {
      if (i === 0) continue;
      const lx = this.axisLabels[idx++];
      const ly = this.axisLabels[idx++];
      if (lx && ly) {
        const px = this.worldToScreen(i, 0);
        const py = this.worldToScreen(0, i);
        lx.setPosition(px.x, this.stageCy + 6);
        ly.setPosition(this.stageCx - 7, py.y);
      }
    }

    // Position checkpoint rings
    for (const cp of this.level.checkpoints) {
      const sp = this.checkpointSprites.get(cp.id);
      if (sp) {
        const pt = this.worldToScreen(cp.x, cp.y);
        sp.setPosition(pt.x, pt.y);
        const targetDiameter = cp.radius * 2 * this.gridScale;
        sp.setScale(targetDiameter / 208);
      }
    }

    this.drawStaticGrid();
  }

  public worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: this.stageCx + wx * this.gridScale,
      y: this.stageCy - wy * this.gridScale,
    };
  }

  private drawStaticGrid(): void {
    const g = this.gridGfx;
    g.clear();

    const halfW = GRID_LIMIT * this.gridScale;
    const halfH = 4.2 * this.gridScale;

    // Subtle dark stage backing vignette for crisp contrast
    g.fillStyle(0x050a18, 0.36);
    g.fillRoundedRect(
      this.stageCx - halfW - 12,
      this.stageCy - halfH - 12,
      halfW * 2 + 24,
      halfH * 2 + 24,
      14,
    );
    g.lineStyle(1, 0x3b6ea5, 0.25);
    g.strokeRoundedRect(
      this.stageCx - halfW - 12,
      this.stageCy - halfH - 12,
      halfW * 2 + 24,
      halfH * 2 + 24,
      14,
    );

    // Subtle concentric polar circles
    g.lineStyle(1, 0x2c4f7c, 0.18);
    for (let r = 1; r <= 4; r++) {
      g.strokeCircle(this.stageCx, this.stageCy, r * this.gridScale);
    }

    // Minor gridlines
    g.lineStyle(1, 0x284770, 0.24);
    for (let x = -5; x <= 5; x++) {
      const sx = this.stageCx + x * this.gridScale;
      g.lineBetween(sx, this.stageCy - halfH, sx, this.stageCy + halfH);
    }
    for (let y = -4; y <= 4; y++) {
      const sy = this.stageCy - y * this.gridScale;
      g.lineBetween(this.stageCx - halfW, sy, this.stageCx + halfW, sy);
    }

    // Primary X and Y axes
    g.lineStyle(1.5, 0x5f95d4, 0.55);
    g.lineBetween(this.stageCx - halfW, this.stageCy, this.stageCx + halfW, this.stageCy);
    g.lineBetween(this.stageCx, this.stageCy - halfH, this.stageCx, this.stageCy + halfH);
  }

  public stepSimulation(dtSec: number): void {
    const dt = Math.min(dtSec, 0.08);
    this.pollGamepad(dt);

    const prevT = this.t;
    if (this.isPlaying) {
      const speed = this.mode === 'show' ? 1.0 : 0.85;
      this.t += dt * speed;

      if (this.mode === 'show') {
        this.processShowEvents(prevT, this.t);
        if (this.t >= this.level.duration && this.mode === 'show') {
          this.t = this.level.duration;
          this.finishShowSuccess();
        }
      } else {
        if (this.t >= this.level.duration) {
          this.t -= this.level.duration;
          this.resetRunTriggers();
        }
        this.processPreviewEffects(prevT, this.t);
      }
      this.bus.emit('timeUpdated', this.t);
    }

    this.updateParticles(dt);
    this.renderDynamicFrame();
  }

  override update(_time: number, delta: number): void {
    this.stepSimulation(delta / 1000);
  }

  private pollGamepad(dt: number): void {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    const pad = pads.find((p) => p && p.connected);
    if (!pad) return;

    const axisX = pad.axes[0] ?? 0;
    if (Math.abs(axisX) > 0.22 && this.screen === 'playing' && this.mode !== 'show') {
      this.isPlaying = false;
      let nextT = this.t + axisX * dt * 2.4;
      nextT = ((nextT % this.level.duration) + this.level.duration) % this.level.duration;
      this.setTime(nextT, true);
    }

    const btnA = Boolean(pad.buttons[0]?.pressed);
    const btnX = Boolean(pad.buttons[2]?.pressed);
    if (btnA && !this.prevGamepadButtons[0]) {
      if (this.screen === 'title') {
        this.startFromTitle();
      } else {
        this.togglePlayPause();
      }
    }
    if (btnX && !this.prevGamepadButtons[2] && this.screen === 'playing') {
      this.launchShow();
    }
    this.prevGamepadButtons[0] = btnA;
    this.prevGamepadButtons[2] = btnX;
  }

  private checkScrubEffects(prevT: number, currT: number): void {
    if (!this.analysis) return;
    for (let i = 0; i < this.analysis.collisions.length; i++) {
      const col = this.analysis.collisions[i];
      if (Math.abs(currT - col.t) < 0.08 && Math.abs(prevT - col.t) >= 0.08) {
        const pt = this.worldToScreen(col.x, col.y);
        this.spawnBurst(pt.x, pt.y, 0xff4d6d, 22, 170);
        this.rings.push({ x: pt.x, y: pt.y, radius: 6, maxRadius: 68, life: 0.4, maxLife: 0.4, color: 0xff4d6d });
        this.soundManager?.playSfx('collision', { volume: 0.55 });
      }
    }
  }

  private processPreviewEffects(prevT: number, currT: number): void {
    if (!this.analysis) return;

    // Trigger golden sparkles when second drone passes a safe crossing
    for (const cr of this.analysis.crossings) {
      if (cr.isCollision) continue;
      const triggerT = Math.max(cr.tA, cr.tB);
      if (!this.triggeredCrossings.has(cr.id) && prevT <= triggerT && currT >= triggerT) {
        this.triggeredCrossings.add(cr.id);
        const pt = this.worldToScreen(cr.x, cr.y);
        this.spawnBurst(pt.x, pt.y, 0xffd166, 20, 145);
        this.rings.push({ x: pt.x, y: pt.y, radius: 4, maxRadius: 46, life: 0.5, maxLife: 0.5, color: 0xffd166 });
        if (this.screen === 'playing') {
          this.soundManager?.playSfx('sparkle', { volume: 0.45 });
        }
      }
    }

    // Trigger collision sparks on preview pass
    for (let i = 0; i < this.analysis.collisions.length; i++) {
      const col = this.analysis.collisions[i];
      if (!this.triggeredCollisions.has(i) && prevT <= col.t && currT >= col.t) {
        this.triggeredCollisions.add(i);
        const pt = this.worldToScreen(col.x, col.y);
        this.spawnBurst(pt.x, pt.y, 0xff4d6d, 26, 180);
        this.rings.push({ x: pt.x, y: pt.y, radius: 6, maxRadius: 72, life: 0.45, maxLife: 0.45, color: 0xff4d6d });
        if (this.screen === 'playing') {
          this.soundManager?.playSfx('collision', { volume: 0.5 });
        }
      }
    }

    // Wind sound cue
    const wind = evaluateWind(currT, this.level.windGusts);
    if (wind.intensity > 0.15 && !this.lastWindActive && this.screen === 'playing') {
      this.soundManager?.playSfx('wind', { volume: 0.45 });
    }
    this.lastWindActive = wind.intensity > 0.15;
  }

  private processShowEvents(prevT: number, currT: number): void {
    if (!this.analysis) return;

    // 1. Check strict timestamp collision!
    for (let i = 0; i < this.analysis.collisions.length; i++) {
      const col = this.analysis.collisions[i];
      if (prevT <= col.t && currT >= col.t) {
        this.t = col.t;
        const pt = this.worldToScreen(col.x, col.y);
        this.spawnBurst(pt.x, pt.y, 0xff4d6d, 44, 240);
        this.spawnBurst(pt.x, pt.y, 0xffffff, 18, 180);
        this.rings.push({ x: pt.x, y: pt.y, radius: 8, maxRadius: 110, life: 0.65, maxLife: 0.65, color: 0xff4d6d });
        this.cameras.main.shake(260, 0.012);
        this.cameras.main.flash(180, 255, 65, 95, false);
        this.soundManager?.playSfx('collision', { volume: 0.85 });
        navigator.vibrate?.(40);

        this.mode = 'result';
        this.isPlaying = false;
        this.bus.emit('modeChanged', this.mode);
        this.bus.emit('showFinished', {
          won: false,
          score: 0,
          stars: 0,
          safeCrossings: this.analysis.safeCrossingsCount,
          multiplier: this.analysis.multiplier,
          collisionT: col.t,
          collisionX: col.x,
          collisionY: col.y,
          reason: `Drones collided at t = ${col.t.toFixed(2)}s near (${col.x.toFixed(1)}, ${col.y.toFixed(1)})! Adjust phase shift φ or frequency ω so they cross at different timestamps.`,
        } as ShowResultPayload);
        return;
      }
    }

    // 2. Checkpoints lock-in chime & sparkle
    for (const cp of this.level.checkpoints) {
      const res = this.analysis.checkpointHits[cp.id];
      if (res?.hit && res.hitT !== null && !this.triggeredCheckpoints.has(cp.id)) {
        if (prevT <= res.hitT && currT >= res.hitT) {
          this.triggeredCheckpoints.add(cp.id);
          const pt = this.worldToScreen(cp.x, cp.y);
          this.spawnBurst(pt.x, pt.y, 0x00f5ff, 22, 140);
          this.rings.push({ x: pt.x, y: pt.y, radius: 8, maxRadius: 58, life: 0.45, maxLife: 0.45, color: 0x00f5ff });
          this.soundManager?.playSfx('checkpoint', { volume: 0.7 });
          navigator.vibrate?.(12);
        }
      }
    }

    // 3. Safe crossing golden sparkle bursts!
    for (const cr of this.analysis.crossings) {
      if (cr.isCollision) continue;
      const triggerT = Math.max(cr.tA, cr.tB);
      if (!this.triggeredCrossings.has(cr.id) && prevT <= triggerT && currT >= triggerT) {
        this.triggeredCrossings.add(cr.id);
        const pt = this.worldToScreen(cr.x, cr.y);
        this.spawnBurst(pt.x, pt.y, 0xffd166, 34, 190);
        this.spawnBurst(pt.x, pt.y, 0xfff3b0, 14, 120);
        this.rings.push({ x: pt.x, y: pt.y, radius: 6, maxRadius: 70, life: 0.6, maxLife: 0.6, color: 0xffd166 });
        this.soundManager?.playSfx('sparkle', { volume: 0.78 });
        navigator.vibrate?.(15);
      }
    }

    // 4. Wind gust cue
    const wind = evaluateWind(currT, this.level.windGusts);
    if (wind.intensity > 0.15 && !this.lastWindActive) {
      this.soundManager?.playSfx('wind', { volume: 0.65 });
    }
    this.lastWindActive = wind.intensity > 0.15;
  }

  private finishShowSuccess(): void {
    this.mode = 'result';
    this.isPlaying = false;
    this.bus.emit('modeChanged', this.mode);

    const a = this.analysis;
    if (a.checkpointsHitCount < a.checkpointsTotal) {
      this.soundManager?.playSfx('collision', { volume: 0.5 });
      this.bus.emit('showFinished', {
        won: false,
        score: 0,
        stars: 0,
        safeCrossings: a.safeCrossingsCount,
        multiplier: a.multiplier,
        reason: `No collisions, but only ${a.checkpointsHitCount}/${a.checkpointsTotal} sky beacons were lit! Tune amplitude or offset to sweep every beacon.`,
      } as ShowResultPayload);
      return;
    }

    if (a.safeCrossingsCount < this.level.minSafeCrossings) {
      this.soundManager?.playSfx('collision', { volume: 0.5 });
      this.bus.emit('showFinished', {
        won: false,
        score: 0,
        stars: 0,
        safeCrossings: a.safeCrossingsCount,
        multiplier: a.multiplier,
        reason: `All beacons lit, but the show needs at least ${this.level.minSafeCrossings} safe path crossings (you had ${a.safeCrossingsCount}).`,
      } as ShowResultPayload);
      return;
    }

    const earned = a.projectedScore;
    this.score += earned;
    const stars = earned >= this.level.parScore * 1.15 ? 3 : earned >= this.level.parScore * 0.8 ? 2 : 1;

    this.soundManager?.playSfx('victory', { volume: 0.85 });
    this.spawnBurst(this.stageCx, this.stageCy, 0xffd166, 48, 260);
    this.spawnBurst(this.stageCx, this.stageCy, 0x00f5ff, 26, 210);
    this.spawnBurst(this.stageCx, this.stageCy, 0xff45b5, 26, 210);

    this.bus.emit('showFinished', {
      won: true,
      score: earned,
      stars,
      safeCrossings: a.safeCrossingsCount,
      multiplier: a.multiplier,
    } as ShowResultPayload);
    this.bus.emit('stateChanged');
  }

  private spawnBurst(x: number, y: number, color: number, count: number, maxSpeed: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = maxSpeed * (0.28 + Math.random() * 0.72);
      const maxLife = 0.45 + Math.random() * 0.45;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: maxLife,
        maxLife,
        size: 2.2 + Math.random() * 3.0,
        color,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.radius = r.maxRadius * prog;
    }
  }

  private renderDynamicFrame(): void {
    if (!this.analysis) return;

    const tg = this.trailGfx;
    const og = this.overlayGfx;
    const wg = this.windGfx;
    const pg = this.particleGfx;
    tg.clear();
    og.clear();
    wg.clear();
    pg.clear();

    // 1. Wind gust visual ribbons
    const wind = evaluateWind(this.t, this.level.windGusts);
    if (wind.intensity > 0.04) {
      const halfW = GRID_LIMIT * this.gridScale;
      const halfH = 4.2 * this.gridScale;
      const wAng = Math.atan2(-wind.dy, wind.dx);
      const cosA = Math.cos(wAng);
      const sinA = Math.sin(wAng);
      wg.lineStyle(2, 0x5ce1e6, 0.35 * wind.intensity);
      const phase = (this.time.now * 0.25) % 90;
      for (let row = -3; row <= 3; row++) {
        const bx = this.stageCx + ((phase - 45) * cosA) - row * 48 * sinA;
        const by = this.stageCy + ((phase - 45) * sinA) + row * 48 * cosA;
        const len = 54 + 40 * wind.intensity;
        const x1 = Phaser.Math.Clamp(bx - cosA * len * 0.5, this.stageCx - halfW, this.stageCx + halfW);
        const y1 = Phaser.Math.Clamp(by - sinA * len * 0.5, this.stageCy - halfH, this.stageCy + halfH);
        const x2 = Phaser.Math.Clamp(bx + cosA * len * 0.5, this.stageCx - halfW, this.stageCx + halfW);
        const y2 = Phaser.Math.Clamp(by + sinA * len * 0.5, this.stageCy - halfH, this.stageCy + halfH);
        wg.lineBetween(x1, y1, x2, y2);
      }
      if (this.screen === 'playing') {
        this.windBannerText
          .setText(`≈ ${wind.activeLabel ?? 'WIND GUST'} (${wind.dx >= 0 ? '+' : ''}${wind.dx.toFixed(1)}, ${wind.dy >= 0 ? '+' : ''}${wind.dy.toFixed(1)})`)
          .setVisible(true);
      } else {
        this.windBannerText.setVisible(false);
      }
    } else {
      this.windBannerText.setVisible(false);
    }

    // 2. Full preview curves (outer glow + crisp inner path)
    this.drawCurve(tg, this.analysis.samplesA, 0x00f5ff, 6, 0.14);
    this.drawCurve(tg, this.analysis.samplesA, 0x00f5ff, 2, 0.42);
    this.drawCurve(tg, this.analysis.samplesB, 0xff45b5, 6, 0.14);
    this.drawCurve(tg, this.analysis.samplesB, 0xff70c8, 2, 0.44);

    // 3. Active lit trail up to live timestamp t
    this.drawActiveTrail(tg, this.analysis.samplesA, this.t, 0x00f5ff, 7, 0.25);
    this.drawActiveTrail(tg, this.analysis.samplesA, this.t, 0x9cfcff, 2.5, 0.92);
    this.drawActiveTrail(tg, this.analysis.samplesB, this.t, 0xff45b5, 7, 0.28);
    this.drawActiveTrail(tg, this.analysis.samplesB, this.t, 0xffb3e2, 2.5, 0.94);

    // 4. Timestamp tick dots along both curves every 1.0s
    for (let sec = 0; sec <= Math.floor(this.level.duration); sec++) {
      const pA = evaluateDrone(this.paramsA, sec, this.level.windGusts);
      const pB = evaluateDrone(this.paramsB, sec, this.level.windGusts);
      const sA = this.worldToScreen(pA.x, pA.y);
      const sB = this.worldToScreen(pB.x, pB.y);
      og.fillStyle(0x00f5ff, 0.72);
      og.fillCircle(sA.x, sA.y, 3.2);
      og.fillStyle(0xff66c4, 0.72);
      og.fillCircle(sB.x, sB.y, 3.2);
    }

    // 5. Crossing & collision markers
    const pulse = 0.5 + 0.5 * Math.sin(this.time.now * 0.006);
    for (const cr of this.analysis.crossings) {
      const pt = this.worldToScreen(cr.x, cr.y);
      if (cr.isCollision) {
        og.lineStyle(2.2, 0xff4d6d, 0.75 + 0.25 * pulse);
        og.strokeCircle(pt.x, pt.y, 11 + pulse * 4);
        og.lineBetween(pt.x - 6, pt.y - 6, pt.x + 6, pt.y + 6);
        og.lineBetween(pt.x + 6, pt.y - 6, pt.x - 6, pt.y + 6);
      } else {
        // Golden diamond for safe crossing
        const r = 7 + pulse * 2;
        og.lineStyle(2, 0xffd166, 0.85);
        og.fillStyle(0xffd166, 0.25);
        og.beginPath();
        og.moveTo(pt.x, pt.y - r);
        og.lineTo(pt.x + r, pt.y);
        og.lineTo(pt.x, pt.y + r);
        og.lineTo(pt.x - r, pt.y);
        og.closePath();
        og.fillPath();
        og.strokePath();
      }
    }

    // Update crossing badge label screen positions
    for (const lbl of this.markerLabels) {
      const wx = lbl.getData('worldX') as number;
      const wy = lbl.getData('worldY') as number;
      const offY = (lbl.getData('offsetY') as number) ?? -14;
      const pt = this.worldToScreen(wx, wy);
      lbl.setPosition(pt.x, pt.y + offY);
      lbl.setVisible(this.screen === 'playing');
    }

    // 6. Animate checkpoint rings
    for (const cp of this.level.checkpoints) {
      const sp = this.checkpointSprites.get(cp.id);
      if (!sp) continue;
      sp.rotation += 0.008;
      const hitInfo = this.analysis.checkpointHits[cp.id];
      const isLit =
        this.mode === 'show'
          ? this.triggeredCheckpoints.has(cp.id)
          : Boolean(hitInfo?.hit);
      sp.setAlpha(isLit ? 1.0 : 0.45);
      if (isLit) {
        const pt = this.worldToScreen(cp.x, cp.y);
        og.lineStyle(2, 0xffd166, 0.55);
        og.strokeCircle(pt.x, pt.y, cp.radius * this.gridScale * 0.92);
      }
    }

    // 7. Position drones at live timestamp t
    const posA = evaluateDrone(this.paramsA, this.t, this.level.windGusts);
    const posB = evaluateDrone(this.paramsB, this.t, this.level.windGusts);
    const velA = evaluateVelocity(this.paramsA, this.t, this.level.windGusts);
    const velB = evaluateVelocity(this.paramsB, this.t, this.level.windGusts);

    const sA = this.worldToScreen(posA.x, posA.y);
    const sB = this.worldToScreen(posB.x, posB.y);

    this.droneASprite.setPosition(sA.x, sA.y);
    this.droneBSprite.setPosition(sB.x, sB.y);
    this.droneAGlow.setPosition(sA.x, sA.y);
    this.droneBGlow.setPosition(sB.x, sB.y);

    if (Math.hypot(velA.vx, velA.vy) > 0.05) {
      this.droneASprite.setRotation(Math.atan2(-velA.vy, velA.vx) + Math.PI / 2);
    }
    if (Math.hypot(velB.vx, velB.vy) > 0.05) {
      this.droneBSprite.setRotation(Math.atan2(-velB.vy, velB.vx) + Math.PI / 2);
    }

    // Proximity warning ring when drones get close
    const dist = Math.hypot(posA.x - posB.x, posA.y - posB.y);
    if (dist < this.level.collisionRadius * 2.2) {
      const danger = dist < this.level.collisionRadius;
      og.lineStyle(danger ? 3 : 1.5, danger ? 0xff4d6d : 0xffd166, danger ? 0.95 : 0.55);
      og.lineBetween(sA.x, sA.y, sB.x, sB.y);
      if (danger) {
        og.strokeCircle((sA.x + sB.x) * 0.5, (sA.y + sB.y) * 0.5, this.level.collisionRadius * this.gridScale * 0.65);
      }
    }

    // 8. Render sparkle particles & shockwave rings
    for (const r of this.rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      pg.lineStyle(2.5, r.color, alpha * 0.85);
      pg.strokeCircle(r.x, r.y, r.radius);
    }
    for (const p of this.sparks) {
      const alpha = Math.max(0, p.life / p.maxLife);
      pg.fillStyle(p.color, alpha);
      pg.fillCircle(p.x, p.y, p.size * (0.4 + 0.6 * alpha));
    }
  }

  private drawCurve(
    g: Phaser.GameObjects.Graphics,
    samples: Array<{ t: number; x: number; y: number }>,
    color: number,
    width: number,
    alpha: number,
  ): void {
    if (samples.length < 2) return;
    g.lineStyle(width, color, alpha);
    g.beginPath();
    const first = this.worldToScreen(samples[0].x, samples[0].y);
    g.moveTo(first.x, first.y);
    for (let i = 1; i < samples.length; i++) {
      const pt = this.worldToScreen(samples[i].x, samples[i].y);
      g.lineTo(pt.x, pt.y);
    }
    g.strokePath();
  }

  private drawActiveTrail(
    g: Phaser.GameObjects.Graphics,
    samples: Array<{ t: number; x: number; y: number }>,
    currentT: number,
    color: number,
    width: number,
    alpha: number,
  ): void {
    if (samples.length < 2 || currentT <= 0.01) return;
    g.lineStyle(width, color, alpha);
    g.beginPath();
    let started = false;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (s.t > currentT) break;
      const pt = this.worldToScreen(s.x, s.y);
      if (!started) {
        g.moveTo(pt.x, pt.y);
        started = true;
      } else {
        g.lineTo(pt.x, pt.y);
      }
    }
    if (started) {
      g.strokePath();
    }
  }
}
