import Phaser from 'phaser';
import { KNOT_TO_PX_PER_SEC, MISSIONS, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../missions';
import type { RadarAudio } from '../audio';
import type {
  FlightPhase,
  GameStateSnapshot,
  LandingResult,
  MissionDef,
  ScreenMode,
  TelemetrySnapshot,
  Vec2,
} from '../types';
import type { RadarUI } from '../ui';

const MAX_LIVES = 3;
/** Vector display scale: pixels per knot for heading/wind/resultant arrows */
const VEC_DISPLAY_SCALE = 1.45;

interface WindParticle {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface TrailDot {
  x: number;
  y: number;
  alpha: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: number;
  radius: number;
}

export class RadarScene extends Phaser.Scene {
  private audio!: RadarAudio;
  private ui!: RadarUI;
  private onSaveBest!: (score: number, sector: number) => void;

  // Game state
  private screenMode: ScreenMode = 'title';
  private phase: FlightPhase = 'aiming';
  private missionIndex = 0;
  private score = 0;
  private bestScore = 0;
  private lives = MAX_LIVES;

  // Craft & physics state in virtual 1280x720 radar space
  private craftPos: Vec2 = { x: 210, y: 380 };
  private headingVec: Vec2 = { x: 115, y: 0 }; // math coords (+x right, +y up)
  private currentWind: Vec2 = { x: 0, y: 38 };
  private flightElapsed = 0;
  private fuelRemaining = 11;
  private dotSampleSum = 0;
  private dotSampleCount = 0;

  // Wind shear state
  private triggeredShears: Set<number> = new Set();
  private warnedShears: Set<number> = new Set();
  private activeShearWarning = false;
  private activeShearCountdown = 0;
  private activeShearCallout = '';

  // Radar animation & visual state
  private radarAngle = 0;
  private pulseTime = 0;
  private isPointerAiming = false;
  private isPaused = false;
  private windParticles: WindParticle[] = [];
  private trailDots: TrailDot[] = [];
  private burstParticles: BurstParticle[] = [];
  private attractTime = 0;

  // Phaser Display Objects
  private bgImage!: Phaser.GameObjects.Image;
  private gridGfx!: Phaser.GameObjects.Graphics;
  private targetSprite!: Phaser.GameObjects.Image;
  private obstacleSprites: Phaser.GameObjects.Image[] = [];
  private craftSprite!: Phaser.GameObjects.Image;
  private vectorGfx!: Phaser.GameObjects.Graphics;
  private fxGfx!: Phaser.GameObjects.Graphics;
  private labelVh!: Phaser.GameObjects.Text;
  private labelVw!: Phaser.GameObjects.Text;
  private labelVr!: Phaser.GameObjects.Text;
  private labelTarget!: Phaser.GameObjects.Text;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyEnter!: Phaser.Input.Keyboard.Key;
  private keyR!: Phaser.Input.Keyboard.Key;
  private gamepadBtnLatch = false;

  // Responsive viewport transform (virtual 1280x720 -> canvas)
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super({ key: 'RadarScene' });
  }

  configure(deps: {
    audio: RadarAudio;
    ui: RadarUI;
    bestScore: number;
    onSaveBest: (score: number, sector: number) => void;
  }): void {
    this.audio = deps.audio;
    this.ui = deps.ui;
    this.bestScore = deps.bestScore;
    this.onSaveBest = deps.onSaveBest;
  }

  preload(): void {
    this.load.image('radar_terrain', 'assets/backgrounds/radar_terrain.png');
    this.load.image('bush_plane', 'assets/sprites/bush_plane.png');
    this.load.image('river_ferry', 'assets/sprites/river_ferry.png');
    this.load.image('airstrip', 'assets/sprites/airstrip.png');
    this.load.image('river_dock', 'assets/sprites/river_dock.png');
    this.load.image('ridge_hazard', 'assets/sprites/ridge_hazard.png');
  }

  create(): void {
    // Reset singleton scene state cleanly
    this.screenMode = 'title';
    this.phase = 'aiming';
    this.missionIndex = 0;
    this.score = 0;
    this.lives = MAX_LIVES;
    this.isPointerAiming = false;
    this.isPaused = false;
    this.obstacleSprites = [];
    this.trailDots = [];
    this.burstParticles = [];
    this.initWindParticles();

    // Background image
    this.bgImage = this.add.image(0, 0, 'radar_terrain').setOrigin(0.5, 0.5).setDepth(0);
    this.bgImage.setAlpha(0.76);

    // Radar grid + sweep + field wind arrows
    this.gridGfx = this.add.graphics().setDepth(1);

    // Target airstrip / dock
    this.targetSprite = this.add.image(0, 0, 'airstrip').setOrigin(0.5, 0.5).setDepth(3);

    // Craft sprite
    this.craftSprite = this.add.image(0, 0, 'bush_plane').setOrigin(0.5, 0.5).setDepth(6);

    // Vector arrows & predicted flight path
    this.vectorGfx = this.add.graphics().setDepth(5);
    this.fxGfx = this.add.graphics().setDepth(7);

    // Floating vector tags on radar
    const tagStyle = (color: string): Phaser.Types.GameObjects.Text.TextStyle => ({
      fontFamily: 'SpaceMono, monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color,
      backgroundColor: 'rgba(5, 14, 26, 0.78)',
      padding: { x: 4, y: 2 },
    });
    this.labelVh = this.add.text(0, 0, 'Vh', tagStyle('#38e8ff')).setOrigin(0.5).setDepth(8);
    this.labelVw = this.add.text(0, 0, 'Vw', tagStyle('#fbbf24')).setOrigin(0.5).setDepth(8);
    this.labelVr = this.add.text(0, 0, 'Vr', tagStyle('#34f5a8')).setOrigin(0.5).setDepth(8);
    this.labelTarget = this.add
      .text(0, 0, 'TARGET LZ', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '12px',
        color: '#34f5a8',
        backgroundColor: 'rgba(5, 14, 26, 0.75)',
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(8);

    // Keyboard bindings
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyEnter = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
      this.keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    }

    // Direct pointer/touch aiming on radar canvas
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.audio.unlockAndStartBgm();
      if (this.screenMode !== 'playing') return;
      if (this.phase !== 'aiming' && this.phase !== 'flying') return;
      this.isPointerAiming = true;
      this.aimHeadingFromScreenPoint(pointer.x, pointer.y);
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isPointerAiming || this.screenMode !== 'playing') return;
      if (this.phase !== 'aiming' && this.phase !== 'flying') return;
      this.aimHeadingFromScreenPoint(pointer.x, pointer.y);
    });

    this.input.on('pointerup', () => {
      this.isPointerAiming = false;
    });

    // Responsive layout
    this.updateViewportLayout(this.scale.width, this.scale.height);
    this.resizeHandler = (gameSize: Phaser.Structs.Size) => {
      this.updateViewportLayout(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
    });

    // Load sector 0 into background attract mode
    this.loadMission(0);
    this.ui.markSceneReady(this.bestScore);
    this.ui.showTitle();
  }

  private initWindParticles(): void {
    this.windParticles = [];
    for (let i = 0; i < 42; i++) {
      this.windParticles.push({
        x: Math.random() * VIRTUAL_WIDTH,
        y: Math.random() * VIRTUAL_HEIGHT,
        life: Math.random() * 2.2,
        maxLife: 1.6 + Math.random() * 1.4,
      });
    }
  }

  private updateViewportLayout(width: number, height: number): void {
    const safeW = Math.max(320, width);
    const safeH = Math.max(240, height);
    this.viewScale = Math.min(safeW / VIRTUAL_WIDTH, safeH / VIRTUAL_HEIGHT);
    this.viewOffsetX = (safeW - VIRTUAL_WIDTH * this.viewScale) * 0.5;
    this.viewOffsetY = (safeH - VIRTUAL_HEIGHT * this.viewScale) * 0.5;

    // Cover background seamlessly across the whole viewport
    if (this.bgImage) {
      const bgScale = Math.max(safeW / 2048, safeH / 1024);
      this.bgImage.setPosition(safeW * 0.5, safeH * 0.5).setScale(bgScale);
    }
  }

  private worldToScreen(wx: number, wy: number): Vec2 {
    return {
      x: this.viewOffsetX + wx * this.viewScale,
      y: this.viewOffsetY + wy * this.viewScale,
    };
  }

  private screenToWorld(sx: number, sy: number): Vec2 {
    return {
      x: (sx - this.viewOffsetX) / this.viewScale,
      y: (sy - this.viewOffsetY) / this.viewScale,
    };
  }

  // Public API invoked from UI & window.game
  startNewCampaign(): void {
    this.audio.unlockAndStartBgm();
    this.audio.playRadarPing();
    this.score = 0;
    this.lives = MAX_LIVES;
    this.missionIndex = 0;
    this.screenMode = 'playing';
    this.loadMission(0);
    this.ui.showPlaying();
  }

  launchFlight(): void {
    if (this.screenMode !== 'playing' || this.phase !== 'aiming') return;
    this.audio.unlockAndStartBgm();
    this.phase = 'flying';
    this.flightElapsed = 0;
    this.dotSampleSum = 0;
    this.dotSampleCount = 0;
    this.trailDots = [];
    this.triggeredShears.clear();
    this.warnedShears.clear();
    this.activeShearWarning = false;
    this.ui.setFlightMode(true);
    this.audio.playLaunch(this.getMission().craft === 'ferry');
  }

  retryCurrentMission(): void {
    if (this.screenMode === 'gameover') {
      this.startNewCampaign();
      return;
    }
    this.audio.unlockAndStartBgm();
    this.audio.playRadarPing();
    this.screenMode = 'playing';
    this.loadMission(this.missionIndex);
    this.ui.showPlaying();
  }

  advanceOrFinish(): void {
    if (this.screenMode === 'gameover') {
      this.startNewCampaign();
      return;
    }
    if (this.phase === 'failed') {
      this.retryCurrentMission();
      return;
    }
    if (this.phase === 'landed') {
      if (this.missionIndex + 1 < MISSIONS.length) {
        this.missionIndex += 1;
        this.loadMission(this.missionIndex);
        this.ui.showPlaying();
        this.audio.playRadarPing();
      } else {
        this.startNewCampaign();
      }
      return;
    }
    if (this.phase === 'victory') {
      this.startNewCampaign();
    }
  }

  setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  getMission(): MissionDef {
    return MISSIONS[this.missionIndex] ?? MISSIONS[0];
  }

  private loadMission(index: number): void {
    this.missionIndex = Math.max(0, Math.min(MISSIONS.length - 1, index));
    const m = this.getMission();

    this.phase = 'aiming';
    this.craftPos = { x: m.start.x, y: m.start.y };
    this.headingVec = { x: m.defaultHeading.x, y: m.defaultHeading.y };
    this.currentWind = { x: m.wind.x, y: m.wind.y };
    this.fuelRemaining = m.fuelSeconds;
    this.flightElapsed = 0;
    this.dotSampleSum = 0;
    this.dotSampleCount = 0;
    this.trailDots = [];
    this.burstParticles = [];
    this.triggeredShears.clear();
    this.warnedShears.clear();
    this.activeShearWarning = false;
    this.activeShearCountdown = 0;
    this.activeShearCallout = '';

    // Swap craft & target textures
    this.craftSprite.setTexture(m.craft === 'ferry' ? 'river_ferry' : 'bush_plane');
    this.targetSprite.setTexture(m.craft === 'ferry' ? 'river_dock' : 'airstrip');
    this.labelTarget.setText(m.craft === 'ferry' ? 'FERRY DOCK' : 'LANDING STRIP');

    // Rebuild obstacle sprites
    for (const obs of this.obstacleSprites) {
      obs.destroy();
    }
    this.obstacleSprites = m.obstacles.map(() =>
      this.add.image(0, 0, 'ridge_hazard').setOrigin(0.5, 0.5).setDepth(3)
    );

    this.ui.setMission(m, this.score, this.lives, MAX_LIVES);
    this.ui.setFlightMode(false);
    this.ui.updateTelemetry(this.computeTelemetry());
  }

  private aimHeadingFromScreenPoint(sx: number, sy: number): void {
    const worldPt = this.screenToWorld(sx, sy);
    const dx = worldPt.x - this.craftPos.x;
    const dyScreen = worldPt.y - this.craftPos.y;
    const dyMath = -dyScreen; // +y is North/Up in math coordinates

    const rawDistPx = Math.hypot(dx, dyMath);
    if (rawDistPx < 6) return;

    const m = this.getMission();
    const speedKnots = Phaser.Math.Clamp(rawDistPx / VEC_DISPLAY_SCALE, m.minThrust, m.maxThrust);
    const angle = Math.atan2(dyMath, dx);

    this.headingVec.x = Math.cos(angle) * speedKnots;
    this.headingVec.y = Math.sin(angle) * speedKnots;

    const tele = this.computeTelemetry();
    this.audio.playVectorTick(tele.alignment);
  }

  private computeTelemetry(): TelemetrySnapshot {
    const vx = this.headingVec.x;
    const vy = this.headingVec.y;
    const wx = this.currentWind.x;
    const wy = this.currentWind.y;
    const rx = vx + wx;
    const ry = vy + wy;

    const resultantSpeed = Math.hypot(rx, ry);
    const bearingDeg = (Math.atan2(ry, rx) * 180) / Math.PI;
    const dotProduct = vx * wx + vy * wy;

    const hMag = Math.hypot(vx, vy);
    const wMag = Math.hypot(wx, wy);
    const alignment = hMag > 0.01 && wMag > 0.01 ? dotProduct / (hMag * wMag) : 0;

    let windRelation: 'TAILWIND' | 'CROSSWIND' | 'HEADWIND' = 'CROSSWIND';
    if (alignment > 0.22) windRelation = 'TAILWIND';
    else if (alignment < -0.22) windRelation = 'HEADWIND';

    const m = this.getMission();
    return {
      vx,
      vy,
      wx,
      wy,
      rx,
      ry,
      resultantSpeed,
      bearingDeg,
      dotProduct,
      alignment,
      windRelation,
      fuelRatio: m.fuelSeconds > 0 ? this.fuelRemaining / m.fuelSeconds : 0,
      shearWarning: this.activeShearWarning,
      shearCountdown: this.activeShearCountdown,
      shearCallout: this.activeShearCallout,
    };
  }

  getStateSnapshot(): GameStateSnapshot {
    const rx = this.headingVec.x + this.currentWind.x;
    const ry = this.headingVec.y + this.currentWind.y;
    return {
      screen: this.screenMode,
      phase: this.phase,
      missionIndex: this.missionIndex,
      missionCount: MISSIONS.length,
      score: this.score,
      bestScore: this.bestScore,
      lives: this.lives,
      player: {
        x: Math.round(this.craftPos.x),
        y: Math.round(this.craftPos.y),
        vx: Math.round(this.headingVec.x),
        vy: Math.round(this.headingVec.y),
        rx: Math.round(rx),
        ry: Math.round(ry),
        fuel: Number(this.fuelRemaining.toFixed(2)),
        craft: this.getMission().craft,
      },
      wind: { x: Math.round(this.currentWind.x), y: Math.round(this.currentWind.y) },
      shearWarning: this.activeShearWarning,
    };
  }

  /** Deterministic step function callable from update() or window.game.sim(seconds) */
  stepSimulation(dt: number): void {
    if (this.isPaused) return;

    this.pulseTime += dt;
    this.radarAngle = (this.radarAngle + dt * 0.72) % (Math.PI * 2);

    // Update ambient wind particles
    for (const p of this.windParticles) {
      p.x += this.currentWind.x * KNOT_TO_PX_PER_SEC * dt * 1.15;
      p.y -= this.currentWind.y * KNOT_TO_PX_PER_SEC * dt * 1.15;
      p.life += dt;
      if (p.life >= p.maxLife || p.x < 0 || p.x > VIRTUAL_WIDTH || p.y < 0 || p.y > VIRTUAL_HEIGHT) {
        p.x = Math.random() * VIRTUAL_WIDTH;
        p.y = Math.random() * VIRTUAL_HEIGHT;
        p.life = 0;
      }
    }

    // Update burst particles
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const b = this.burstParticles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.burstParticles.splice(i, 1);
      }
    }

    // Live animated title attract sweep
    if (this.screenMode === 'title') {
      this.attractTime += dt;
      const angle = Math.sin(this.attractTime * 0.85) * 0.34 - 0.16;
      const spd = 115 + Math.sin(this.attractTime * 1.4) * 14;
      this.headingVec.x = Math.cos(angle) * spd;
      this.headingVec.y = Math.sin(angle) * spd;
      this.renderRadarFrame();
      return;
    }

    if (this.screenMode !== 'playing') {
      this.renderRadarFrame();
      return;
    }

    // Handle keyboard & gamepad controls
    this.handleDiscreteInputs(dt);

    if (this.phase === 'flying') {
      this.stepFlight(dt);
    }

    this.ui.updateTelemetry(this.computeTelemetry());
    this.renderRadarFrame();
  }

  private handleDiscreteInputs(dt: number): void {
    const m = this.getMission();

    // Launch / Advance on Space or Enter
    if (
      (this.keySpace && Phaser.Input.Keyboard.JustDown(this.keySpace)) ||
      (this.keyEnter && Phaser.Input.Keyboard.JustDown(this.keyEnter))
    ) {
      if (this.phase === 'aiming') {
        this.launchFlight();
      } else if (this.phase === 'landed' || this.phase === 'failed' || this.phase === 'victory') {
        this.advanceOrFinish();
      }
    }

    if (this.keyR && Phaser.Input.Keyboard.JustDown(this.keyR)) {
      this.retryCurrentMission();
    }

    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads?.[0];
    if (pad) {
      const btnA = pad.buttons[0]?.pressed ?? false;
      if (btnA && !this.gamepadBtnLatch) {
        this.gamepadBtnLatch = true;
        if (this.phase === 'aiming') this.launchFlight();
        else if (this.phase === 'landed' || this.phase === 'failed' || this.phase === 'victory') {
          this.advanceOrFinish();
        }
      } else if (!btnA) {
        this.gamepadBtnLatch = false;
      }
    }

    if (this.phase !== 'aiming' && this.phase !== 'flying') return;

    // Keyboard heading angle & thrust adjustments
    let angleDelta = 0;
    let speedDelta = 0;
    if (this.cursors?.left.isDown || this.keyA?.isDown) angleDelta += 1.45 * dt;
    if (this.cursors?.right.isDown || this.keyD?.isDown) angleDelta -= 1.45 * dt;
    if (this.cursors?.up.isDown || this.keyW?.isDown) speedDelta += 85 * dt;
    if (this.cursors?.down.isDown || this.keyS?.isDown) speedDelta -= 85 * dt;

    // Hardware Gamepad analog stick aiming
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      const mag = Math.hypot(ax, ay);
      if (mag > 0.22) {
        const targetAng = Math.atan2(-ay, ax);
        const curSpeed = Math.hypot(this.headingVec.x, this.headingVec.y);
        const desiredSpeed = Phaser.Math.Clamp(
          m.minThrust + (m.maxThrust - m.minThrust) * Math.min(1, (mag - 0.2) / 0.8),
          m.minThrust,
          m.maxThrust
        );
        const blendedSpeed = Phaser.Math.Linear(curSpeed, desiredSpeed, Math.min(1, dt * 8));
        this.headingVec.x = Math.cos(targetAng) * blendedSpeed;
        this.headingVec.y = Math.sin(targetAng) * blendedSpeed;
      }
    }

    if (angleDelta !== 0 || speedDelta !== 0) {
      const curAngle = Math.atan2(this.headingVec.y, this.headingVec.x) + angleDelta;
      const curSpeed = Phaser.Math.Clamp(
        Math.hypot(this.headingVec.x, this.headingVec.y) + speedDelta,
        m.minThrust,
        m.maxThrust
      );
      this.headingVec.x = Math.cos(curAngle) * curSpeed;
      this.headingVec.y = Math.sin(curAngle) * curSpeed;
    }
  }

  private stepFlight(dt: number): void {
    const m = this.getMission();
    this.flightElapsed += dt;
    this.fuelRemaining = Math.max(0, this.fuelRemaining - dt);

    // Check wind shear schedule
    this.activeShearWarning = false;
    this.activeShearCountdown = 0;
    this.activeShearCallout = '';

    for (let i = 0; i < m.shears.length; i++) {
      const ev = m.shears[i];
      const shiftAt = ev.warnAt + ev.warnDuration;

      if (this.flightElapsed >= ev.warnAt && this.flightElapsed < shiftAt) {
        this.activeShearWarning = true;
        this.activeShearCountdown = shiftAt - this.flightElapsed;
        this.activeShearCallout = ev.callout;
        if (!this.warnedShears.has(i)) {
          this.warnedShears.add(i);
          this.audio.playShearWarning();
        }
      } else if (this.flightElapsed >= shiftAt && !this.triggeredShears.has(i)) {
        this.triggeredShears.add(i);
        this.currentWind = { x: ev.newWind.x, y: ev.newWind.y };
        this.audio.playGustShift();
        this.spawnBurst(this.craftPos.x, this.craftPos.y, 0xfbbf24, 16);
      }
    }

    // Integrate resultant velocity Vr = Vh + Vw
    const rx = this.headingVec.x + this.currentWind.x;
    const ry = this.headingVec.y + this.currentWind.y;

    this.craftPos.x += rx * KNOT_TO_PX_PER_SEC * dt;
    this.craftPos.y -= ry * KNOT_TO_PX_PER_SEC * dt; // +y math is up -> -y screen

    // Sample tailwind alignment
    const tele = this.computeTelemetry();
    this.dotSampleSum += tele.alignment;
    this.dotSampleCount += 1;

    // Breadcrumb trail
    if (
      this.trailDots.length === 0 ||
      Math.hypot(
        this.craftPos.x - this.trailDots[this.trailDots.length - 1].x,
        this.craftPos.y - this.trailDots[this.trailDots.length - 1].y
      ) > 12
    ) {
      this.trailDots.push({ x: this.craftPos.x, y: this.craftPos.y, alpha: 0.9 });
      if (this.trailDots.length > 90) this.trailDots.shift();
    }

    // Check target landing strip / dock touchdown:
    // Trigger at dead-center core (<= 14px) or at closest point of approach inside the landing zone
    const toTargetX = m.target.x - this.craftPos.x;
    const toTargetY = m.target.y - this.craftPos.y;
    const distToTarget = Math.hypot(toTargetX, toTargetY);
    const landingRadius = m.craft === 'ferry' ? 54 : 52;
    const velScreenX = rx * KNOT_TO_PX_PER_SEC;
    const velScreenY = -ry * KNOT_TO_PX_PER_SEC;
    const approaching = toTargetX * velScreenX + toTargetY * velScreenY > 0;
    if (distToTarget <= 14 || (distToTarget <= landingRadius && !approaching)) {
      this.handleTouchdown(distToTarget, landingRadius);
      return;
    }

    // Check obstacle collision
    for (const obs of m.obstacles) {
      const distObs = Math.hypot(this.craftPos.x - obs.x, this.craftPos.y - obs.y);
      if (distObs <= obs.radius * 0.78 + 14) {
        this.handleFailure(
          m.craft === 'ferry' ? 'HULL STRIKE' : 'TERRAIN IMPACT',
          m.craft === 'ferry'
            ? 'The ferry struck a river rock outcrop. Adjust your vector to clear hazards.'
            : 'Craft clipped a backcountry mountain ridge. Re-route your resultant vector.'
        );
        return;
      }
    }

    // Check out of radar bounds
    if (
      this.craftPos.x < 32 ||
      this.craftPos.x > VIRTUAL_WIDTH - 32 ||
      this.craftPos.y < 32 ||
      this.craftPos.y > VIRTUAL_HEIGHT - 32
    ) {
      this.handleFailure(
        'OFF RADAR COURSE',
        'Crosswind drift carried your craft out of the radar sector. Compensate Vh into the wind.'
      );
      return;
    }

    // Check fuel exhaustion
    if (this.fuelRemaining <= 0) {
      this.handleFailure(
        'FUEL DEPLETED',
        'Fuel ran dry before touchdown. Increase thrust or use tailwind alignment (Vh · Vw > 0).'
      );
    }
  }

  private handleTouchdown(distToCenter: number, landingRadius: number): void {
    const m = this.getMission();
    const precisionRatio = Math.max(0, 1 - distToCenter / landingRadius);
    const precisionPct = Math.round(50 + precisionRatio * 50);
    const centerBonus = Math.round(300 + precisionRatio * 700);

    const avgAlignment = this.dotSampleCount > 0 ? this.dotSampleSum / this.dotSampleCount : 0;
    const tailwindBonus = Math.max(0, Math.round(avgAlignment * 320));
    const fuelBonus = Math.round((this.fuelRemaining / m.fuelSeconds) * 250);
    const totalMissionScore = centerBonus + tailwindBonus + fuelBonus;

    this.score += totalMissionScore;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.onSaveBest(this.bestScore, this.missionIndex + 1);
    }

    const grade =
      precisionPct >= 88
        ? 'DEAD-CENTER ACE'
        : precisionPct >= 72
          ? 'CLEAN TOUCHDOWN'
          : 'ROUGH LANDING';

    const hasNext = this.missionIndex + 1 < MISSIONS.length;
    this.phase = hasNext ? 'landed' : 'victory';
    this.activeShearWarning = false;
    this.ui.setFlightMode(false);
    this.ui.updateStats(this.score, this.lives, MAX_LIVES);
    this.audio.playTouchdown(precisionPct);
    this.spawnBurst(m.target.x, m.target.y, 0x34f5a8, 28);

    const result: LandingResult = {
      success: true,
      reason:
        precisionPct >= 88
          ? 'Textbook vector decomposition — right on the emerald centerline!'
          : 'Safe arrival on the strip. Tighten Vr alignment for an Ace bonus.',
      grade,
      precisionPct,
      centerBonus,
      tailwindBonus,
      fuelBonus,
      totalMissionScore,
    };
    this.ui.showLandingDebrief(result, hasNext, this.score);
  }

  private handleFailure(grade: string, reason: string): void {
    this.lives = Math.max(0, this.lives - 1);
    this.activeShearWarning = false;
    this.ui.setFlightMode(false);
    this.ui.updateStats(this.score, this.lives, MAX_LIVES);
    this.audio.playFail();
    this.spawnBurst(this.craftPos.x, this.craftPos.y, 0xff4d5a, 26);

    if (this.lives <= 0) {
      this.screenMode = 'gameover';
      this.phase = 'failed';
      this.ui.showGameOver(this.score, this.bestScore, reason);
    } else {
      this.phase = 'failed';
      this.ui.showLandingDebrief(
        {
          success: false,
          reason,
          grade,
          precisionPct: 0,
          centerBonus: 0,
          tailwindBonus: 0,
          fuelBonus: 0,
          totalMissionScore: 0,
        },
        false,
        this.score
      );
    }
  }

  private spawnBurst(wx: number, wy: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.35;
      const spd = 45 + Math.random() * 145;
      this.burstParticles.push({
        x: wx,
        y: wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        color,
        radius: 2 + Math.random() * 2.5,
      });
    }
  }

  private renderRadarFrame(): void {
    const m = this.getMission();
    const s = this.viewScale;

    this.gridGfx.clear();
    this.vectorGfx.clear();
    this.fxGfx.clear();

    // 1. Subtle Cartesian radar grid
    this.gridGfx.lineStyle(1, 0x1e4d6b, 0.24);
    const step = 80;
    for (let x = 0; x <= VIRTUAL_WIDTH; x += step) {
      const p1 = this.worldToScreen(x, 0);
      const p2 = this.worldToScreen(x, VIRTUAL_HEIGHT);
      this.gridGfx.lineBetween(p1.x, p1.y, p2.x, p2.y);
    }
    for (let y = 0; y <= VIRTUAL_HEIGHT; y += step) {
      const p1 = this.worldToScreen(0, y);
      const p2 = this.worldToScreen(VIRTUAL_WIDTH, y);
      this.gridGfx.lineBetween(p1.x, p1.y, p2.x, p2.y);
    }

    // 2. Polar range rings centered on radar arena
    const center = this.worldToScreen(VIRTUAL_WIDTH * 0.46, VIRTUAL_HEIGHT * 0.5);
    for (let r = 140; r <= 560; r += 140) {
      this.gridGfx.lineStyle(1, 0x38e8ff, 0.14);
      this.gridGfx.strokeCircle(center.x, center.y, r * s);
    }

    // 3. Rotating radar sweep cone
    const sweepRadius = 600 * s;
    this.gridGfx.fillStyle(0x38e8ff, 0.045);
    this.gridGfx.slice(
      center.x,
      center.y,
      sweepRadius,
      this.radarAngle - 0.38,
      this.radarAngle,
      false
    );
    this.gridGfx.fillPath();
    this.gridGfx.lineStyle(1.5, 0x38e8ff, 0.35);
    this.gridGfx.lineBetween(
      center.x,
      center.y,
      center.x + Math.cos(this.radarAngle) * sweepRadius,
      center.y + Math.sin(this.radarAngle) * sweepRadius
    );

    // 4. Ambient field wind / current vector arrows
    const shearFlashRed = this.activeShearWarning && Math.floor(this.pulseTime * 9) % 2 === 0;
    const windColor = shearFlashRed ? 0xff4d5a : 0xfbbf24;
    const windAlpha = this.activeShearWarning ? 0.62 : 0.3;
    const wAngScreen = Math.atan2(-this.currentWind.y, this.currentWind.x);
    const wLenPx = Phaser.Math.Clamp(Math.hypot(this.currentWind.x, this.currentWind.y) * 0.55, 14, 42) * s;

    for (const p of this.windParticles) {
      const sp = this.worldToScreen(p.x, p.y);
      const fade = Math.sin((p.life / p.maxLife) * Math.PI);
      const ex = sp.x + Math.cos(wAngScreen) * wLenPx;
      const ey = sp.y + Math.sin(wAngScreen) * wLenPx;
      this.gridGfx.lineStyle(1.6, windColor, windAlpha * fade);
      this.gridGfx.lineBetween(sp.x, sp.y, ex, ey);
      // Small chevron tip
      const head = 5 * s;
      this.gridGfx.lineBetween(
        ex,
        ey,
        ex - Math.cos(wAngScreen - 0.55) * head,
        ey - Math.sin(wAngScreen - 0.55) * head
      );
      this.gridGfx.lineBetween(
        ex,
        ey,
        ex - Math.cos(wAngScreen + 0.55) * head,
        ey - Math.sin(wAngScreen + 0.55) * head
      );
    }

    // 5. Obstacles (mountain peaks / river rocks) with amber danger rings
    m.obstacles.forEach((obs, idx) => {
      const spr = this.obstacleSprites[idx];
      if (!spr) return;
      const sp = this.worldToScreen(obs.x, obs.y);
      spr.setPosition(sp.x, sp.y);
      const targetDim = obs.radius * 2.15 * s;
      spr.setScale(targetDim / 256);

      this.gridGfx.lineStyle(1.5, 0xfbbf24, 0.35 + Math.sin(this.pulseTime * 3 + idx) * 0.12);
      this.gridGfx.strokeCircle(sp.x, sp.y, obs.radius * 0.85 * s);
    });

    // 6. Target Airstrip / River Dock + pulsing emerald bullseye
    const tPos = this.worldToScreen(m.target.x, m.target.y);
    this.targetSprite.setPosition(tPos.x, tPos.y);
    this.targetSprite.setRotation(Phaser.Math.DegToRad(m.targetAngleDeg));
    const stripScale = (m.craft === 'ferry' ? 120 / 512 : 138 / 512) * s;
    this.targetSprite.setScale(stripScale);

    const pulseR = (26 + Math.sin(this.pulseTime * 4.2) * 5) * s;
    this.vectorGfx.lineStyle(2, 0x34f5a8, 0.72);
    this.vectorGfx.strokeCircle(tPos.x, tPos.y, pulseR);
    this.vectorGfx.lineStyle(1.2, 0x34f5a8, 0.36);
    this.vectorGfx.strokeCircle(tPos.x, tPos.y, 52 * s);
    this.labelTarget.setPosition(tPos.x, tPos.y - 44 * s);

    // 7. Flight breadcrumb trail
    for (let i = 0; i < this.trailDots.length; i++) {
      const td = this.trailDots[i];
      const sp = this.worldToScreen(td.x, td.y);
      const frac = (i + 1) / this.trailDots.length;
      this.vectorGfx.fillStyle(0x34f5a8, frac * 0.55);
      this.vectorGfx.fillCircle(sp.x, sp.y, 2.6 * s);
    }

    // 8. Craft sprite oriented along Heading Vector (Vh)
    const cPos = this.worldToScreen(this.craftPos.x, this.craftPos.y);
    const headingScreenAngle = Math.atan2(-this.headingVec.y, this.headingVec.x);
    this.craftSprite.setPosition(cPos.x, cPos.y);
    this.craftSprite.setRotation(headingScreenAngle);
    const craftScale = (m.craft === 'ferry' ? 68 / 256 : 74 / 256) * s;
    this.craftSprite.setScale(craftScale);

    // 9. Vector Addition Triangle (Vh + Vw = Vr) & Dashed Predicted Trajectory
    const vhTipWorld: Vec2 = {
      x: this.craftPos.x + this.headingVec.x * VEC_DISPLAY_SCALE,
      y: this.craftPos.y - this.headingVec.y * VEC_DISPLAY_SCALE,
    };
    const rx = this.headingVec.x + this.currentWind.x;
    const ry = this.headingVec.y + this.currentWind.y;
    const vrTipWorld: Vec2 = {
      x: this.craftPos.x + rx * VEC_DISPLAY_SCALE,
      y: this.craftPos.y - ry * VEC_DISPLAY_SCALE,
    };

    const vhTip = this.worldToScreen(vhTipWorld.x, vhTipWorld.y);
    const vrTip = this.worldToScreen(vrTipWorld.x, vrTipWorld.y);

    // Dashed predicted trajectory ray along Vr
    const vrSpeed = Math.hypot(rx, ry);
    if (vrSpeed > 1) {
      const ux = rx / vrSpeed;
      const uy = -ry / vrSpeed;
      this.drawDashedLine(
        this.vectorGfx,
        cPos.x,
        cPos.y,
        cPos.x + ux * 950 * s,
        cPos.y + uy * 950 * s,
        10 * s,
        8 * s,
        0x34f5a8,
        0.48
      );
    }

    // Heading Vector Vh (Glowing Cyan)
    this.drawArrow(this.vectorGfx, cPos.x, cPos.y, vhTip.x, vhTip.y, 0x38e8ff, 3.2, 11 * s);

    // Wind Vector Vw head-to-tail from tip of Vh -> tip of Vr (Amber / Flashing Red)
    const vwArrowColor = shearFlashRed ? 0xff4d5a : 0xfbbf24;
    this.drawArrow(this.vectorGfx, vhTip.x, vhTip.y, vrTip.x, vrTip.y, vwArrowColor, 2.8, 10 * s);

    // Resultant Velocity Vector Vr from craft -> tip of Vr (Bright Emerald)
    this.drawArrow(this.vectorGfx, cPos.x, cPos.y, vrTip.x, vrTip.y, 0x34f5a8, 3.6, 12 * s);

    // Aim handle ring at tip of Vh
    if (this.phase === 'aiming' || this.phase === 'flying') {
      this.vectorGfx.lineStyle(2, 0x38e8ff, 0.85);
      this.vectorGfx.strokeCircle(vhTip.x, vhTip.y, 7 * s);
    }

    // Position crisp vector labels cleanly OUTSIDE the Vh-Vw-Vr triangle so they never overlap
    const triCenterX = (cPos.x + vhTip.x + vrTip.x) / 3;
    const triCenterY = (cPos.y + vhTip.y + vrTip.y) / 3;
    const placeOutside = (ax: number, ay: number, bx: number, by: number, dist: number): Vec2 => {
      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      let ox = mx - triCenterX;
      let oy = my - triCenterY;
      const len = Math.hypot(ox, oy);
      if (len < 1) {
        ox = 0;
        oy = -1;
      } else {
        ox /= len;
        oy /= len;
      }
      return { x: mx + ox * dist, y: my + oy * dist };
    };

    const posVh = placeOutside(cPos.x, cPos.y, vhTip.x, vhTip.y, 20 * s);
    this.labelVh.setPosition(posVh.x, posVh.y);
    this.labelVh.setText(`Vh(${Math.round(this.headingVec.x)},${Math.round(this.headingVec.y)})`);

    const posVw = placeOutside(vhTip.x, vhTip.y, vrTip.x, vrTip.y, 26 * s);
    this.labelVw.setPosition(posVw.x, posVw.y);
    this.labelVw.setText(`Vw(${Math.round(this.currentWind.x)},${Math.round(this.currentWind.y)})`);
    this.labelVw.setColor(shearFlashRed ? '#ff4d5a' : '#fbbf24');

    const posVr = placeOutside(cPos.x, cPos.y, vrTip.x, vrTip.y, 20 * s);
    this.labelVr.setPosition(posVr.x, posVr.y);
    this.labelVr.setText(`Vr ${Math.round(vrSpeed)}kt`);

    // Hide floating labels during title overlay so they don't clutter the title card
    const showLabels = this.screenMode === 'playing';
    this.labelVh.setVisible(showLabels);
    this.labelVw.setVisible(showLabels);
    this.labelVr.setVisible(showLabels);
    this.labelTarget.setVisible(showLabels);

    // 10. Burst particles
    for (const b of this.burstParticles) {
      const sp = this.worldToScreen(b.x, b.y);
      const alpha = Math.max(0, 1 - b.life / b.maxLife);
      this.fxGfx.fillStyle(b.color, alpha);
      this.fxGfx.fillCircle(sp.x, sp.y, b.radius * s);
    }
  }

  private drawArrow(
    gfx: Phaser.GameObjects.Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: number,
    lineWidth: number,
    headLen: number
  ): void {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 2) return;
    const ang = Math.atan2(y2 - y1, x2 - x1);

    // Soft outer glow stroke
    gfx.lineStyle(lineWidth + 4, color, 0.22);
    gfx.lineBetween(x1, y1, x2, y2);

    // Crisp core shaft
    gfx.lineStyle(lineWidth, color, 0.96);
    gfx.lineBetween(x1, y1, x2, y2);

    // Filled triangular arrowhead
    const h1x = x2 - Math.cos(ang - 0.44) * headLen;
    const h1y = y2 - Math.sin(ang - 0.44) * headLen;
    const h2x = x2 - Math.cos(ang + 0.44) * headLen;
    const h2y = y2 - Math.sin(ang + 0.44) * headLen;
    gfx.fillStyle(color, 0.98);
    gfx.fillTriangle(x2, y2, h1x, h1y, h2x, h2y);
  }

  private drawDashedLine(
    gfx: Phaser.GameObjects.Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    dashLen: number,
    gapLen: number,
    color: number,
    alpha: number
  ): void {
    const total = Math.hypot(x2 - x1, y2 - y1);
    if (total < 1) return;
    const dx = (x2 - x1) / total;
    const dy = (y2 - y1) / total;
    gfx.lineStyle(1.6, color, alpha);
    for (let d = 0; d < total; d += dashLen + gapLen) {
      const end = Math.min(total, d + dashLen);
      gfx.lineBetween(x1 + dx * d, y1 + dy * d, x1 + dx * end, y1 + dy * end);
    }
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.stepSimulation(dt);
  }
}
