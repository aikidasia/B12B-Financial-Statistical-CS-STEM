import Phaser from 'phaser';
import { CHALLENGES } from '../data/challenges';
import type { BaseRig } from '../rigs/BaseRig';
import { GearRig } from '../rigs/GearRig';
import { HydraulicRig } from '../rigs/HydraulicRig';
import { LeverRig } from '../rigs/LeverRig';
import { PulleyRig } from '../rigs/PulleyRig';
import type { ChallengeDef, RigTestResult, TelemetryData } from '../types';

export interface WorkshopSceneCallbacks {
  onSceneReady: () => void;
  onTelemetryChanged: (tel: TelemetryData) => void;
}

export class WorkshopScene extends Phaser.Scene {
  private bgImage!: Phaser.GameObjects.Image;
  private bgOverlay!: Phaser.GameObjects.Rectangle;
  private titleGears: Array<{ img: Phaser.GameObjects.Image; speed: number }> = [];
  private activeRig: BaseRig | null = null;
  private activeChallenge: ChallengeDef = CHALLENGES[0];
  private mode: 'title' | 'playing' = 'title';
  private paused = false;
  private callbacks?: WorkshopSceneCallbacks;

  constructor() {
    super({ key: 'WorkshopScene' });
  }

  setCallbacks(callbacks: WorkshopSceneCallbacks): void {
    this.callbacks = callbacks;
  }

  preload(): void {
    this.load.image('workshop_bg', 'assets/backgrounds/workshop_bg.png');
    this.load.image('gear_steel', 'assets/sprites/gear_steel.png');
    this.load.image('pulley_wheel', 'assets/sprites/pulley_wheel.png');
    this.load.image('weight_crate', 'assets/sprites/weight_crate.png');
    this.load.image('fulcrum_wedge', 'assets/sprites/fulcrum_wedge.png');
    this.load.image('pressure_gauge', 'assets/sprites/pressure_gauge.png');
    this.load.image('blueprint_scroll', 'assets/sprites/blueprint_scroll.png');
  }

  create(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    this.bgImage = this.add.image(w / 2, h / 2, 'workshop_bg').setDepth(0);
    // Subtle dark blueprint vignette over background so foreground steel/brass rigs pop cleanly
    this.bgOverlay = this.add.rectangle(w / 2, h / 2, w, h, 0x0b1622, 0.34).setDepth(1);

    // Live animated workshop gears visible behind the title overlay
    this.titleGears = [];
    const g1 = this.add.image(w * 0.16, h * 0.56, 'gear_steel').setDepth(5).setAlpha(0.75);
    const g2 = this.add.image(w * 0.25, h * 0.42, 'gear_steel').setDepth(5).setAlpha(0.7).setTint(0xf2c975);
    const g3 = this.add.image(w * 0.84, h * 0.54, 'gear_steel').setDepth(5).setAlpha(0.75);
    const g4 = this.add.image(w * 0.76, h * 0.40, 'gear_steel').setDepth(5).setAlpha(0.7).setTint(0xf2c975);
    this.titleGears.push(
      { img: g1, speed: 0.45 },
      { img: g2, speed: -0.7 },
      { img: g3, speed: -0.45 },
      { img: g4, speed: 0.7 }
    );

    this.layoutBackground(w, h);

    const onResize = (gameSize: Phaser.Structs.Size) => {
      this.handleResize(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', onResize);

    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
      this.activeRig?.destroy();
      this.activeRig = null;
    });

    this.callbacks?.onSceneReady();
  }

  private layoutBackground(w: number, h: number): void {
    if (!this.bgImage) return;
    const scaleX = w / 2048;
    const scaleY = h / 1024;
    const coverScale = Math.max(scaleX, scaleY);
    this.bgImage.setPosition(w / 2, h / 2).setScale(coverScale);
    this.bgOverlay.setPosition(w / 2, h / 2).setSize(w, h);

    const gScale = Phaser.Math.Clamp(Math.min(w / 1280, h / 720), 0.55, 1.05);
    if (this.titleGears.length === 4) {
      this.titleGears[0].img.setPosition(w * 0.15, h * 0.58).setScale(0.68 * gScale);
      this.titleGears[1].img.setPosition(w * 0.25, h * 0.43).setScale(0.46 * gScale);
      this.titleGears[2].img.setPosition(w * 0.85, h * 0.58).setScale(0.68 * gScale);
      this.titleGears[3].img.setPosition(w * 0.75, h * 0.43).setScale(0.46 * gScale);
    }
  }

  private handleResize(w: number, h: number): void {
    this.layoutBackground(w, h);
    this.activeRig?.resize(w, h);
  }

  enterWorkshop(challenge: ChallengeDef): void {
    this.mode = 'playing';
    for (const tg of this.titleGears) {
      tg.img.setVisible(false);
    }
    this.loadChallenge(challenge);
  }

  loadChallenge(challenge: ChallengeDef): void {
    this.activeChallenge = challenge;
    this.activeRig?.destroy();
    this.activeRig = null;

    if (challenge.discipline === 'pulley') {
      this.activeRig = new PulleyRig(this);
    } else if (challenge.discipline === 'lever') {
      this.activeRig = new LeverRig(this);
    } else if (challenge.discipline === 'gears') {
      this.activeRig = new GearRig(this);
    } else {
      this.activeRig = new HydraulicRig(this);
    }

    this.activeRig.mount(challenge, this.scale.width, this.scale.height);
    this.callbacks?.onTelemetryChanged(this.activeRig.getTelemetry());
  }

  getActiveRig(): BaseRig | null {
    return this.activeRig;
  }

  getActiveChallenge(): ChallengeDef {
    return this.activeChallenge;
  }

  isJammed(): boolean {
    return this.activeRig?.isJammed ?? false;
  }

  testActiveRig(): RigTestResult | null {
    if (!this.activeRig) return null;
    const res = this.activeRig.test();
    this.callbacks?.onTelemetryChanged(this.activeRig.getTelemetry());
    return res;
  }

  resetActiveRig(): void {
    if (!this.activeRig) return;
    this.activeRig.reset();
    this.callbacks?.onTelemetryChanged(this.activeRig.getTelemetry());
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  stepSim(seconds: number): void {
    const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      this.stepPhysics(dt);
    }
  }

  private stepPhysics(dt: number): void {
    if (this.mode === 'title') {
      for (const tg of this.titleGears) {
        tg.img.rotation += tg.speed * dt;
      }
      return;
    }
    this.activeRig?.update(dt);
  }

  update(_time: number, delta: number): void {
    if (this.paused) return;
    const dt = Math.min(0.05, delta / 1000);
    this.stepPhysics(dt);
  }
}
