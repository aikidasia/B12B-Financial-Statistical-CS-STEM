import Phaser from 'phaser';
import EventEmitter from 'eventemitter3';
import { ProductOption, ProductSpriteKey } from '../types';
import { formatUnitPrice, getUnitPricePer100 } from '../data/aisles';

export interface ScaleComparePayload {
  left: ProductOption | null;
  right: ProductOption | null;
  laserSide: 'left' | 'right' | 'none';
}

export interface PickEffectPayload {
  isBest: boolean;
  label: string;
  sublabel: string;
}

const SPRITE_KEYS: ProductSpriteKey[] = [
  'cereal',
  'pasta',
  'juice',
  'snacks',
  'detergent',
  'coffee',
];

export class MarketScene extends Phaser.Scene {
  private bus!: EventEmitter;
  private bg!: Phaser.GameObjects.Image;
  private vignette!: Phaser.GameObjects.Graphics;

  // Balance scale fulcrum hierarchy
  private scaleRoot!: Phaser.GameObjects.Container;
  private pedestalGfx!: Phaser.GameObjects.Graphics;
  private beamContainer!: Phaser.GameObjects.Container;
  private beamGfx!: Phaser.GameObjects.Graphics;

  private leftPanContainer!: Phaser.GameObjects.Container;
  private rightPanContainer!: Phaser.GameObjects.Container;
  private leftPanGfx!: Phaser.GameObjects.Graphics;
  private rightPanGfx!: Phaser.GameObjects.Graphics;
  private leftSprite!: Phaser.GameObjects.Image;
  private rightSprite!: Phaser.GameObjects.Image;
  private leftTagBg!: Phaser.GameObjects.Graphics;
  private rightTagBg!: Phaser.GameObjects.Graphics;
  private leftTagText!: Phaser.GameObjects.Text;
  private rightTagText!: Phaser.GameObjects.Text;
  private leftNameText!: Phaser.GameObjects.Text;
  private rightNameText!: Phaser.GameObjects.Text;
  private centerBadgeText!: Phaser.GameObjects.Text;

  private laserGfx!: Phaser.GameObjects.Graphics;
  private laserTween: Phaser.Tweens.Tween | null = null;
  private laserProgress = { t: 0 };
  private laserTargetSide: 'left' | 'right' | 'none' = 'none';

  // Ambient motes
  private motes: Array<{
    dot: Phaser.GameObjects.Arc;
    vx: number;
    vy: number;
    phase: number;
  }> = [];

  // Animation state
  private currentTilt = 0; // radians
  private targetTilt = 0;
  private tiltVelocity = 0;
  private idleDemoMode = true;
  private elapsed = 0;
  private beamHalfLen = 175;
  private panDrop = 54;
  private scaleUnit = 1;

  // Current compared options
  private leftOpt: ProductOption | null = null;
  private rightOpt: ProductOption | null = null;

  // Bound listener refs for clean shutdown
  private onResizeBound?: (gameSize: Phaser.Structs.Size) => void;
  private onCompareBound?: (payload: ScaleComparePayload) => void;
  private onPickBound?: (payload: PickEffectPayload) => void;
  private onModeBound?: (mode: 'title' | 'playing' | 'coupon' | 'gameover') => void;

  constructor(bus?: EventEmitter) {
    super({ key: 'MarketScene' });
    this.bus = bus ?? new EventEmitter();
  }

  public init(data?: { bus?: EventEmitter }): void {
    if (data?.bus) {
      this.bus = data.bus;
    }
    this.currentTilt = 0;
    this.targetTilt = 0;
    this.tiltVelocity = 0;
    this.idleDemoMode = true;
    this.elapsed = 0;
    this.leftOpt = null;
    this.rightOpt = null;
    this.motes = [];
  }

  public preload(): void {
    this.load.image('grocery_bg', 'assets/backgrounds/grocery_aisle_bg.png');
    for (const key of SPRITE_KEYS) {
      this.load.image(key, `assets/sprites/${key}.png`);
    }
  }

  public create(): void {
    // Soft particle dot texture (guard against global texture persistence across restarts)
    if (!this.textures.exists('sparkle_dot')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillCircle(8, 8, 8);
      g.generateTexture('sparkle_dot', 16, 16);
      g.destroy();
    }

    // Background image
    this.bg = this.add.image(0, 0, 'grocery_bg').setOrigin(0.5, 0.5);
    this.vignette = this.add.graphics();

    // Ambient floating sunlit motes
    for (let i = 0; i < 16; i++) {
      const dot = this.add.circle(
        Phaser.Math.Between(40, 1240),
        Phaser.Math.Between(40, 680),
        Phaser.Math.Between(2, 5),
        i % 2 === 0 ? 0xfef08a : 0x99f6e4,
        0.38
      );
      this.motes.push({
        dot,
        vx: Phaser.Math.FloatBetween(-8, 8),
        vy: Phaser.Math.FloatBetween(-12, -4),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }

    // Build Balance Scale Fulcrum
    this.scaleRoot = this.add.container(0, 0);
    this.pedestalGfx = this.add.graphics();
    this.scaleRoot.add(this.pedestalGfx);

    this.beamContainer = this.add.container(0, -68);
    this.beamGfx = this.add.graphics();
    this.beamContainer.add(this.beamGfx);
    this.scaleRoot.add(this.beamContainer);

    // Left & right pans (children of scaleRoot so they stay upright while tracking beam endpoints)
    this.leftPanContainer = this.add.container(-this.beamHalfLen, -68);
    this.rightPanContainer = this.add.container(this.beamHalfLen, -68);

    this.leftPanGfx = this.add.graphics();
    this.rightPanGfx = this.add.graphics();

    this.leftSprite = this.add.image(0, this.panDrop - 4, 'cereal').setOrigin(0.5, 1.0);
    this.rightSprite = this.add.image(0, this.panDrop - 4, 'juice').setOrigin(0.5, 1.0);

    this.leftTagBg = this.add.graphics();
    this.rightTagBg = this.add.graphics();

    const tagStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: '"Space Mono", monospace',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#ffffff',
      align: 'center',
    };
    const nameStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: '"Lilita One", sans-serif',
      fontSize: '15px',
      color: '#1e293b',
      align: 'center',
      stroke: '#ffffff',
      strokeThickness: 4,
    };

    this.leftTagText = this.add.text(0, -104, '$0.90/100g', tagStyle).setOrigin(0.5, 0.5);
    this.rightTagText = this.add.text(0, -104, '$1.10/100g', tagStyle).setOrigin(0.5, 0.5);

    this.leftNameText = this.add.text(0, this.panDrop + 20, 'Standard', nameStyle).setOrigin(0.5, 0.5);
    this.rightNameText = this.add.text(0, this.panDrop + 20, 'Family Size', nameStyle).setOrigin(0.5, 0.5);

    this.leftPanContainer.add([
      this.leftPanGfx,
      this.leftSprite,
      this.leftTagBg,
      this.leftTagText,
      this.leftNameText,
    ]);
    this.rightPanContainer.add([
      this.rightPanGfx,
      this.rightSprite,
      this.rightTagBg,
      this.rightTagText,
      this.rightNameText,
    ]);

    this.scaleRoot.add([this.leftPanContainer, this.rightPanContainer]);

    this.centerBadgeText = this.add
      .text(0, 48, 'UNIT COST SCALE', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: '14px',
        color: '#ffffff',
        align: 'center',
      })
      .setOrigin(0.5, 0.5);
    this.scaleRoot.add(this.centerBadgeText);

    this.laserGfx = this.add.graphics();
    this.scaleRoot.add(this.laserGfx);

    this.drawScaleGeometry();
    this.showDemoScale();

    // Layout immediately + subscribe to resize
    this.layout(this.scale.width, this.scale.height);
    this.onResizeBound = (gameSize: Phaser.Structs.Size) => {
      this.layout(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', this.onResizeBound);

    // Subscribe to game controller events
    this.onCompareBound = (payload: ScaleComparePayload) => this.applyCompare(payload);
    this.onPickBound = (payload: PickEffectPayload) => this.playPickFeedback(payload);
    this.onModeBound = (mode) => {
      if (mode === 'title') {
        this.idleDemoMode = true;
        this.showDemoScale();
      } else {
        this.idleDemoMode = false;
      }
    };

    this.bus.on('scale:compare', this.onCompareBound);
    this.bus.on('audit:pick', this.onPickBound);
    this.bus.on('game:mode', this.onModeBound);

    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
      if (this.onCompareBound) this.bus.off('scale:compare', this.onCompareBound);
      if (this.onPickBound) this.bus.off('audit:pick', this.onPickBound);
      if (this.onModeBound) this.bus.off('game:mode', this.onModeBound);
    });

    this.bus.emit('scene:ready');
  }

  private drawScaleGeometry(): void {
    // Pedestal & fulcrum triangle
    const p = this.pedestalGfx;
    p.clear();

    // Soft drop shadow on counter
    p.fillStyle(0x0f172a, 0.18);
    p.fillEllipse(0, 74, 240, 26);

    // Base plate
    p.fillStyle(0x0d9488, 1);
    p.lineStyle(4, 0x1e293b, 1);
    p.fillRoundedRect(-96, 28, 192, 40, 14);
    p.strokeRoundedRect(-96, 28, 192, 40, 14);

    // Top highlight on base
    p.fillStyle(0x14b8a6, 0.9);
    p.fillRoundedRect(-86, 33, 172, 10, 5);

    // Central pillar
    p.fillStyle(0xf8fafc, 1);
    p.lineStyle(4, 0x1e293b, 1);
    p.fillRoundedRect(-14, -74, 28, 106, 8);
    p.strokeRoundedRect(-14, -74, 28, 106, 8);

    // Brass fulcrum triangle
    p.fillStyle(0xf59e0b, 1);
    p.beginPath();
    p.moveTo(0, -86);
    p.lineTo(22, -52);
    p.lineTo(-22, -52);
    p.closePath();
    p.fillPath();
    p.strokePath();

    // Rotating beam
    const b = this.beamGfx;
    b.clear();
    b.fillStyle(0x1e293b, 1);
    b.fillRoundedRect(-this.beamHalfLen - 10, -8, (this.beamHalfLen + 10) * 2, 16, 8);
    b.fillStyle(0xfbbf24, 1);
    b.fillRoundedRect(-this.beamHalfLen - 4, -4, (this.beamHalfLen + 4) * 2, 8, 4);

    // Pivot pin
    b.fillStyle(0xffffff, 1);
    b.lineStyle(3, 0x1e293b, 1);
    b.fillCircle(0, 0, 10);
    b.strokeCircle(0, 0, 10);

    // End hooks
    b.fillCircle(-this.beamHalfLen, 0, 6);
    b.strokeCircle(-this.beamHalfLen, 0, 6);
    b.fillCircle(this.beamHalfLen, 0, 6);
    b.strokeCircle(this.beamHalfLen, 0, 6);

    // Pans
    this.drawPan(this.leftPanGfx);
    this.drawPan(this.rightPanGfx);
  }

  private drawPan(g: Phaser.GameObjects.Graphics): void {
    g.clear();
    // Suspension chains
    g.lineStyle(3, 0x334155, 0.9);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-54, this.panDrop);
    g.moveTo(0, 0);
    g.lineTo(54, this.panDrop);
    g.strokePath();

    // Tray bowl
    g.fillStyle(0xf8fafc, 1);
    g.lineStyle(3.5, 0x1e293b, 1);
    g.fillRoundedRect(-64, this.panDrop - 4, 128, 16, 8);
    g.strokeRoundedRect(-64, this.panDrop - 4, 128, 16, 8);

    // Tray mint trim
    g.fillStyle(0x2dd4bf, 1);
    g.fillRoundedRect(-54, this.panDrop, 108, 6, 3);
  }

  private drawUnitTag(
    g: Phaser.GameObjects.Graphics,
    color: number,
    barRatio: number,
    visible: boolean
  ): void {
    g.clear();
    if (!visible) return;
    const w = 136;
    const h = 44;
    const y = -124;

    g.fillStyle(color, 0.96);
    g.lineStyle(3, 0x1e293b, 1);
    g.fillRoundedRect(-w / 2, y, w, h, 10);
    g.strokeRoundedRect(-w / 2, y, w, h, 10);

    // Live mini scale bar inside the floating tag
    g.fillStyle(0x0f172a, 0.35);
    g.fillRoundedRect(-w / 2 + 10, y + 31, w - 20, 7, 3);
    g.fillStyle(0xffffff, 0.95);
    g.fillRoundedRect(-w / 2 + 10, y + 31, Math.max(8, (w - 20) * Phaser.Math.Clamp(barRatio, 0.15, 1)), 7, 3);
  }

  private showDemoScale(): void {
    this.leftSprite.setTexture('cereal').setVisible(true).setScale(0.35);
    this.rightSprite.setTexture('pasta').setVisible(true).setScale(0.39);
    this.leftTagText.setText('$0.90/100g').setVisible(true);
    this.rightTagText.setText('$1.15/100g').setVisible(true);
    this.leftNameText.setText('BEST VALUE').setVisible(true);
    this.rightNameText.setText('BULK TRAP').setVisible(true);
    this.drawUnitTag(this.leftTagBg, 0x10b981, 0.65, true);
    this.drawUnitTag(this.rightTagBg, 0xef4444, 0.96, true);
  }

  private applyCompare(payload: ScaleComparePayload): void {
    this.idleDemoMode = false;
    this.leftOpt = payload.left;
    this.rightOpt = payload.right;

    // Configure left pan
    if (this.leftOpt) {
      this.leftSprite
        .setTexture(this.leftOpt.spriteKey)
        .setVisible(true)
        .setScale(0.36 * this.leftOpt.visualScale);
      this.leftTagText.setText(formatUnitPrice(this.leftOpt)).setVisible(true);
      this.leftNameText.setText(this.leftOpt.label).setVisible(true);
    } else {
      this.leftSprite.setVisible(false);
      this.leftTagText.setText('SCAN ITEM').setVisible(true);
      this.leftNameText.setText('Tap any pack below').setVisible(true);
      this.drawUnitTag(this.leftTagBg, 0x64748b, 0.25, true);
    }

    // Configure right pan
    if (this.rightOpt) {
      this.rightSprite
        .setTexture(this.rightOpt.spriteKey)
        .setVisible(true)
        .setScale(0.36 * this.rightOpt.visualScale);
      this.rightTagText.setText(formatUnitPrice(this.rightOpt)).setVisible(true);
      this.rightNameText.setText(this.rightOpt.label).setVisible(true);
    } else {
      this.rightSprite.setVisible(false);
      this.rightTagText.setText('COMPARE').setVisible(true);
      this.rightNameText.setText('Scan 2nd pack').setVisible(true);
      this.drawUnitTag(this.rightTagBg, 0x64748b, 0.25, true);
    }

    // Compute unit price comparison & target tilt!
    // Higher $/100g is HEAVIER (sinks down); lower $/100g is LIGHTER (lifts up in green!).
    if (this.leftOpt && this.rightOpt) {
      const uL = getUnitPricePer100(this.leftOpt);
      const uR = getUnitPricePer100(this.rightOpt);
      const maxU = Math.max(uL, uR, 0.01);
      const diffRatio = (uR - uL) / maxU; // positive => right is more expensive => tilts clockwise (+angle)
      this.targetTilt = Phaser.Math.Clamp(diffRatio * 0.72, -0.25, 0.25);

      const leftCheaper = uL <= uR;
      this.drawUnitTag(this.leftTagBg, leftCheaper ? 0x10b981 : 0xef4444, uL / maxU, true);
      this.drawUnitTag(this.rightTagBg, !leftCheaper ? 0x10b981 : 0xef4444, uR / maxU, true);
    } else if (this.leftOpt) {
      this.targetTilt = -0.14;
      this.drawUnitTag(this.leftTagBg, 0x0284c7, 0.65, true);
    } else {
      this.targetTilt = 0;
    }

    // Pop bounce + laser sweep on scanned side
    if (payload.laserSide !== 'none') {
      const targetSprite = payload.laserSide === 'left' ? this.leftSprite : this.rightSprite;
      const baseScale = targetSprite.scaleX;
      this.tweens.add({
        targets: targetSprite,
        scaleX: baseScale * 1.12,
        scaleY: baseScale * 1.12,
        duration: 120,
        yoyo: true,
        ease: 'Back.easeOut',
      });
      this.triggerLaserSweep(payload.laserSide);
    }
  }

  private triggerLaserSweep(side: 'left' | 'right'): void {
    this.laserTargetSide = side;
    if (this.laserTween) {
      this.laserTween.stop();
    }
    this.laserProgress.t = 0;
    this.laserTween = this.tweens.add({
      targets: this.laserProgress,
      t: 1,
      duration: 380,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.laserTargetSide = 'none';
        this.laserGfx.clear();
      },
    });
  }

  private playPickFeedback(payload: PickEffectPayload): void {
    const cx = this.scale.width * 0.5;
    const cy = this.scaleRoot.y - 30;
    const color = payload.isBest ? 0x10b981 : 0xef4444;

    // Particle burst
    const emitter = this.add.particles(cx, cy, 'sparkle_dot', {
      speed: { min: 90, max: 240 },
      angle: { min: 200, max: 340 },
      scale: { start: 0.9, end: 0 },
      tint: payload.isBest ? [0x10b981, 0xfbbf24, 0x34d399] : [0xef4444, 0xf97316, 0xfca5a5],
      lifespan: 620,
      gravityY: 260,
      quantity: payload.isBest ? 22 : 14,
      emitting: false,
    });
    emitter.explode(payload.isBest ? 22 : 14);
    this.time.delayedCall(750, () => emitter.destroy());

    // Floating callout text
    const txt = this.add
      .text(cx, cy - 10, `${payload.label}\n${payload.sublabel}`, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: '24px',
        color: payload.isBest ? '#065f46' : '#991b1b',
        stroke: '#ffffff',
        strokeThickness: 6,
        align: 'center',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(50);

    this.tweens.add({
      targets: txt,
      y: cy - 82,
      alpha: 0,
      duration: 1150,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });

    if (!payload.isBest) {
      this.cameras.main.shake(180, 0.004);
    } else {
      // Gentle celebratory glow pulse on base
      this.tweens.add({
        targets: this.scaleRoot,
        scaleX: this.scaleUnit * 1.04,
        scaleY: this.scaleUnit * 1.04,
        duration: 130,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    }
    void color;
  }

  public layout(width: number, height: number): void {
    // Cover-scale background
    if (this.bg && this.bg.texture) {
      const texW = this.bg.width || 2048;
      const texH = this.bg.height || 1024;
      const scale = Math.max(width / texW, height / texH);
      this.bg.setPosition(width * 0.5, height * 0.5).setScale(scale);
    }

    // Soft framing scrim so scale & HUD pop cleanly
    if (this.vignette) {
      this.vignette.clear();
      this.vignette.fillStyle(0xfffbf2, 0.14);
      this.vignette.fillRect(0, 0, width, height);
    }

    // Reserve vertical space for top HUD and bottom product dock
    const isShort = height < 500;
    const topReserve = isShort ? 56 : 86;
    const bottomReserve = isShort ? 168 : 254;
    const availH = Math.max(110, height - topReserve - bottomReserve);
    const centerY = topReserve + availH * (isShort ? 0.72 : 0.68);

    // Fit scale cleanly in available stage (total span ~310px including raised tags)
    const sW = (width * 0.84) / 520;
    const sH = availH / (isShort ? 345 : 295);
    this.scaleUnit = Phaser.Math.Clamp(Math.min(sW, sH), 0.36, 1.05);

    this.scaleRoot.setPosition(width * 0.5, centerY).setScale(this.scaleUnit);
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;

    // Idle gentle rocking on title screen
    if (this.idleDemoMode) {
      this.targetTilt = Math.sin(this.elapsed * 1.35) * 0.14;
    }

    // Spring-damper physics on Balance Scale Fulcrum
    const stiffness = 36;
    const damping = 7.2;
    const accel = (this.targetTilt - this.currentTilt) * stiffness - this.tiltVelocity * damping;
    this.tiltVelocity += accel * dt;
    this.currentTilt += this.tiltVelocity * dt;

    this.beamContainer.setRotation(this.currentTilt);

    // Keep pans level while tracking rotated beam ends
    const cos = Math.cos(this.currentTilt);
    const sin = Math.sin(this.currentTilt);
    const pivotY = this.beamContainer.y;

    this.leftPanContainer.setPosition(-this.beamHalfLen * cos, pivotY - this.beamHalfLen * sin);
    this.rightPanContainer.setPosition(this.beamHalfLen * cos, pivotY + this.beamHalfLen * sin);

    // Draw sweeping barcode laser if active
    if (this.laserTargetSide !== 'none') {
      const pan = this.laserTargetSide === 'left' ? this.leftPanContainer : this.rightPanContainer;
      const sweepY = pan.y + this.panDrop - 12 - this.laserProgress.t * 95;
      this.laserGfx.clear();
      this.laserGfx.lineStyle(4, 0x06b6d4, 0.9);
      this.laserGfx.beginPath();
      this.laserGfx.moveTo(pan.x - 56, sweepY);
      this.laserGfx.lineTo(pan.x + 56, sweepY);
      this.laserGfx.strokePath();

      this.laserGfx.lineStyle(2, 0xffffff, 0.95);
      this.laserGfx.beginPath();
      this.laserGfx.moveTo(pan.x - 48, sweepY);
      this.laserGfx.lineTo(pan.x + 48, sweepY);
      this.laserGfx.strokePath();
    }

    // Float ambient motes
    const w = this.scale.width;
    const h = this.scale.height;
    for (const m of this.motes) {
      m.dot.x += (m.vx + Math.sin(this.elapsed + m.phase) * 4) * dt;
      m.dot.y += m.vy * dt;
      if (m.dot.y < -10) {
        m.dot.y = h + 10;
        m.dot.x = Phaser.Math.Between(20, Math.max(40, w - 20));
      }
      if (m.dot.x < -10) m.dot.x = w + 10;
      if (m.dot.x > w + 10) m.dot.x = -10;
    }
  }
}
