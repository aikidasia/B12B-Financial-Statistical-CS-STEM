import Phaser from 'phaser';
import type { BotVisualState, Direction, LevelDef, StepEvent } from '../types';

const DIR_ANGLE_DEG: Record<Direction, number> = {
  E: 0,
  S: 90,
  W: 180,
  N: -90,
};

export class GridScene extends Phaser.Scene {
  private level: LevelDef | null = null;
  private botState: BotVisualState | null = null;

  private bgImage: Phaser.GameObjects.Image | null = null;
  private boardContainer: Phaser.GameObjects.Container | null = null;
  private botContainer: Phaser.GameObjects.Container | null = null;
  private botSprite: Phaser.GameObjects.Image | null = null;
  private botBeam: Phaser.GameObjects.Graphics | null = null;
  private botHalo: Phaser.GameObjects.Graphics | null = null;
  private botCargoBadge: Phaser.GameObjects.Text | null = null;
  private crateSprites: Map<string, Phaser.GameObjects.Image> = new Map();
  private padSprite: Phaser.GameObjects.Image | null = null;
  private padGlow: Phaser.GameObjects.Graphics | null = null;
  private statusLights: Phaser.GameObjects.Arc[] = [];
  private fxLayer: Phaser.GameObjects.Container | null = null;

  private tileSize = 72;
  private originX = 0;
  private originY = 0;
  private isReady = false;
  private pulseTime = 0;
  private isVictorySpinning = false;
  private victoryFlashTimer = 0;
  private onSceneReady?: () => void;

  constructor() {
    super({ key: 'GridScene' });
  }

  public setReadyCallback(cb: () => void): void {
    this.onSceneReady = cb;
  }

  public preload(): void {
    this.load.image('circuit_bg', 'assets/backgrounds/circuit_bg.png');
    this.load.image('delivery_bot', 'assets/sprites/delivery_bot.png');
    this.load.image('delivery_pad', 'assets/sprites/delivery_pad.png');
    this.load.image('hazard_tile', 'assets/sprites/hazard_tile.png');
    this.load.image('crate_pickup', 'assets/sprites/crate_pickup.png');
  }

  public create(): void {
    this.isReady = true;
    this.pulseTime = 0;
    this.isVictorySpinning = false;
    this.victoryFlashTimer = 0;
    this.crateSprites.clear();
    this.statusLights = [];

    this.bgImage = this.add.image(0, 0, 'circuit_bg').setOrigin(0.5, 0.5).setAlpha(0.55);
    this.boardContainer = this.add.container(0, 0);
    this.fxLayer = this.add.container(0, 0);

    const handleResize = () => {
      this.layoutScene();
    };
    this.scale.on('resize', handleResize);
    this.events.once('shutdown', () => {
      this.isReady = false;
      this.scale.off('resize', handleResize);
    });

    this.layoutScene();
    if (this.level && this.botState) {
      this.buildLevel(this.level, this.botState);
    }
    this.onSceneReady?.();
  }

  public buildLevel(level: LevelDef, botState: BotVisualState): void {
    this.level = level;
    this.botState = { ...botState, cratesCollected: [...botState.cratesCollected] };
    this.isVictorySpinning = false;
    this.victoryFlashTimer = 0;

    if (!this.isReady || !this.boardContainer) return;

    this.tweens.killAll();
    this.boardContainer.removeAll(true);
    this.fxLayer?.removeAll(true);
    this.crateSprites.clear();
    this.statusLights = [];
    this.padSprite = null;
    this.padGlow = null;
    this.botContainer = null;
    this.botSprite = null;
    this.botBeam = null;
    this.botHalo = null;
    this.botCargoBadge = null;

    this.computeGridMetrics();

    const g = this.add.graphics();
    this.boardContainer.add(g);

    // Draw subtle track backing frame
    for (let row = 0; row < level.gridRows; row++) {
      for (let col = 0; col < level.gridCols; col++) {
        const kind = level.tiles[row][col];
        const cx = this.originX + col * this.tileSize + this.tileSize / 2;
        const cy = this.originY + row * this.tileSize + this.tileSize / 2;
        const half = this.tileSize / 2;

        if (kind === 'void') {
          // Subtle blueprint ghost cell
          g.lineStyle(1, 0x1e3a5f, 0.25);
          g.strokeRect(cx - half + 4, cy - half + 4, this.tileSize - 8, this.tileSize - 8);
          continue;
        }

        // Active track tile base
        g.fillStyle(0x10223b, 0.92);
        g.fillRoundedRect(cx - half + 3, cy - half + 3, this.tileSize - 6, this.tileSize - 6, 8);
        g.lineStyle(1.5, 0x38bdf8, 0.45);
        g.strokeRoundedRect(cx - half + 3, cy - half + 3, this.tileSize - 6, this.tileSize - 6, 8);

        // Inner micro-crosshair
        g.lineStyle(1, 0x38bdf8, 0.16);
        g.beginPath();
        g.moveTo(cx - 8, cy);
        g.lineTo(cx + 8, cy);
        g.moveTo(cx, cy - 8);
        g.lineTo(cx, cy + 8);
        g.strokePath();

        // Tile coordinate label in top-left corner for easy variable tracing
        const coordText = this.add
          .text(cx - half + 7, cy - half + 5, `${col},${row}`, {
            fontFamily: '"Space Mono", monospace',
            fontSize: `${Math.max(10, Math.round(this.tileSize * 0.14))}px`,
            color: '#64748b',
          })
          .setOrigin(0, 0);
        this.boardContainer.add(coordText);

        if (kind === 'pad') {
          this.padGlow = this.add.graphics();
          this.padGlow.setPosition(cx, cy);
          this.boardContainer.add(this.padGlow);

          this.padSprite = this.add
            .image(cx, cy, 'delivery_pad')
            .setDisplaySize(this.tileSize * 0.88, this.tileSize * 0.88);
          this.boardContainer.add(this.padSprite);

          const padLabel = this.add
            .text(cx, cy + half - 10, 'PAD', {
              fontFamily: '"Chakra Petch", sans-serif',
              fontSize: `${Math.max(10, Math.round(this.tileSize * 0.15))}px`,
              fontStyle: 'bold',
              color: '#4ade80',
              stroke: '#020617',
              strokeThickness: 3,
            })
            .setOrigin(0.5, 0.5);
          this.boardContainer.add(padLabel);
        } else if (kind === 'hazard') {
          const hz = this.add
            .image(cx, cy, 'hazard_tile')
            .setDisplaySize(this.tileSize * 0.88, this.tileSize * 0.88);
          this.boardContainer.add(hz);
        }
      }
    }

    // Crates (if any)
    if (level.crates) {
      for (const crate of level.crates) {
        const key = `${crate.x},${crate.y}`;
        if (botState.cratesCollected.includes(key)) continue;
        const pos = this.gridToWorld(crate.x, crate.y);
        const spr = this.add
          .image(pos.x, pos.y, 'crate_pickup')
          .setDisplaySize(this.tileSize * 0.62, this.tileSize * 0.62);
        this.boardContainer.add(spr);
        this.crateSprites.set(key, spr);
      }
    }

    // Delivery-Bot container
    const startWorld = this.gridToWorld(botState.x, botState.y);
    const botContainer = this.add.container(startWorld.x, startWorld.y);

    // Directional headlight cone
    const beam = this.add.graphics();
    beam.fillStyle(0x38bdf8, 0.22);
    beam.beginPath();
    beam.moveTo(this.tileSize * 0.22, -this.tileSize * 0.16);
    beam.lineTo(this.tileSize * 0.68, -this.tileSize * 0.34);
    beam.lineTo(this.tileSize * 0.68, this.tileSize * 0.34);
    beam.lineTo(this.tileSize * 0.22, this.tileSize * 0.16);
    beam.closePath();
    beam.fillPath();
    botContainer.add(beam);
    this.botBeam = beam;

    // Halo ring for celebratory flash or alert
    const halo = this.add.graphics();
    botContainer.add(halo);
    this.botHalo = halo;

    const botImg = this.add
      .image(0, 0, 'delivery_bot')
      .setDisplaySize(this.tileSize * 0.78, this.tileSize * 0.78);
    botContainer.add(botImg);
    this.botSprite = botImg;

    // Four corner celebratory LED lights on the bot
    const ledOffsets: Array<[number, number]> = [
      [-0.24, -0.24],
      [0.24, -0.24],
      [-0.24, 0.24],
      [0.24, 0.24],
    ];
    for (const [ox, oy] of ledOffsets) {
      const led = this.add.circle(
        ox * this.tileSize,
        oy * this.tileSize,
        Math.max(3, this.tileSize * 0.055),
        0x38bdf8,
        0.9
      );
      botContainer.add(led);
      this.statusLights.push(led);
    }

    botContainer.setAngle(DIR_ANGLE_DEG[botState.dir]);
    this.boardContainer.add(botContainer);
    this.botContainer = botContainer;

    // Floating cargo badge (unrotated, follows bot)
    const cargoBadge = this.add
      .text(startWorld.x, startWorld.y - this.tileSize * 0.44, '', {
        fontFamily: '"Space Mono", monospace',
        fontSize: `${Math.max(11, Math.round(this.tileSize * 0.17))}px`,
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#0f172a',
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5, 0.5)
      .setVisible(botState.cargo > 0);
    if (botState.cargo > 0) {
      cargoBadge.setText(`CARGO: ${botState.cargo}`);
    }
    this.boardContainer.add(cargoBadge);
    this.botCargoBadge = cargoBadge;
  }

  public applyStepEvent(ev: StepEvent): void {
    this.botState = { ...ev.bot, cratesCollected: [...ev.bot.cratesCollected] };
    if (!this.botContainer || !this.level) return;

    const targetPos = this.gridToWorld(ev.bot.x, ev.bot.y);
    const targetAngle = DIR_ANGLE_DEG[ev.bot.dir];

    // Remove any collected crates with a pop
    for (const key of ev.bot.cratesCollected) {
      const spr = this.crateSprites.get(key);
      if (spr) {
        this.spawnBurst(spr.x, spr.y, 0x2dd4bf, 10);
        spr.destroy();
        this.crateSprites.delete(key);
      }
    }

    // Update cargo badge
    if (this.botCargoBadge) {
      if (ev.bot.cargo > 0) {
        this.botCargoBadge.setVisible(true);
        this.botCargoBadge.setText(`CARGO: ${ev.bot.cargo}`);
      } else {
        this.botCargoBadge.setVisible(false);
      }
    }

    // Tween bot movement & rotation
    this.tweens.add({
      targets: this.botContainer,
      x: targetPos.x,
      y: targetPos.y,
      angle: targetAngle,
      duration: 210,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        if (this.botCargoBadge && this.botContainer) {
          this.botCargoBadge.setPosition(
            this.botContainer.x,
            this.botContainer.y - this.tileSize * 0.44
          );
        }
      },
    });

    if (ev.botAction === 'load') {
      this.spawnBurst(this.botContainer.x, this.botContainer.y, 0x4ade80, 8);
      this.tweens.add({
        targets: this.botSprite,
        scaleX: (this.botSprite?.scaleX ?? 1) * 1.12,
        scaleY: (this.botSprite?.scaleY ?? 1) * 1.12,
        duration: 110,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    } else if (ev.botAction === 'crash') {
      this.triggerCrashEffect(targetPos.x, targetPos.y);
    } else if (ev.botAction === 'victory') {
      this.triggerVictoryCelebration(targetPos.x, targetPos.y);
    }
  }

  private triggerCrashEffect(x: number, y: number): void {
    this.cameras.main.shake(220, 0.012);
    this.spawnBurst(x, y, 0xef4444, 18);
    this.spawnBurst(x, y, 0xf59e0b, 10);
    if (this.botSprite) {
      this.botSprite.setTint(0xff4444).setTintMode(Phaser.TintModes.FILL);
      this.time.delayedCall(280, () => {
        if (this.botSprite && this.botSprite.active) {
          this.botSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
        }
      });
    }
    for (const led of this.statusLights) {
      led.setFillStyle(0xef4444, 1);
    }
  }

  private triggerVictoryCelebration(x: number, y: number): void {
    this.isVictorySpinning = true;
    this.victoryFlashTimer = 0;
    this.spawnBurst(x, y, 0x4ade80, 22);
    this.spawnBurst(x, y, 0x38bdf8, 16);
    this.spawnBurst(x, y, 0xfacc15, 14);

    if (this.botContainer) {
      // Celebratory 360-degree spin + joyful bounce
      const startAngle = this.botContainer.angle;
      this.tweens.add({
        targets: this.botContainer,
        angle: startAngle + 360,
        duration: 680,
        ease: 'Back.easeInOut',
      });
      this.tweens.add({
        targets: this.botContainer,
        scaleX: 1.18,
        scaleY: 1.18,
        duration: 240,
        yoyo: true,
        repeat: 1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private spawnBurst(x: number, y: number, color: number, count: number): void {
    if (!this.fxLayer) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = this.tileSize * (0.35 + Math.random() * 0.55);
      const p = this.add.circle(x, y, 3 + Math.random() * 3, color, 1);
      this.fxLayer.add(p);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        alpha: 0,
        scale: 0.2,
        duration: 420 + Math.random() * 240,
        ease: 'Cubic.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.pulseTime += dt;

    // Gentle glowing pulse on Delivery Pad
    if (this.padGlow) {
      const pulse = 0.55 + 0.45 * Math.sin(this.pulseTime * 3.8);
      this.padGlow.clear();
      this.padGlow.lineStyle(3, 0x4ade80, 0.25 + pulse * 0.45);
      this.padGlow.strokeRoundedRect(
        -this.tileSize * 0.46,
        -this.tileSize * 0.46,
        this.tileSize * 0.92,
        this.tileSize * 0.92,
        10
      );
    }

    // Celebratory flashing lights on victory
    if (this.isVictorySpinning && this.botHalo) {
      this.victoryFlashTimer += dt;
      const colors = [0x4ade80, 0x38bdf8, 0xfacc15, 0xf472b6];
      const colorIdx = Math.floor(this.victoryFlashTimer * 10) % colors.length;
      for (let i = 0; i < this.statusLights.length; i++) {
        this.statusLights[i].setFillStyle(colors[(colorIdx + i) % colors.length], 1);
      }
      const r = this.tileSize * (0.44 + 0.08 * Math.sin(this.victoryFlashTimer * 12));
      this.botHalo.clear();
      this.botHalo.lineStyle(3.5, colors[colorIdx], 0.85);
      this.botHalo.strokeCircle(0, 0, r);
    }
  }

  private computeGridMetrics(): void {
    if (!this.level) return;
    const w = this.scale.width;
    const h = this.scale.height;
    const padX = 24;
    const padY = 24;
    const availW = Math.max(120, w - padX * 2);
    const availH = Math.max(100, h - padY * 2);

    this.tileSize = Math.floor(
      Math.min(availW / this.level.gridCols, availH / this.level.gridRows, 96)
    );
    const totalW = this.tileSize * this.level.gridCols;
    const totalH = this.tileSize * this.level.gridRows;
    this.originX = Math.floor((w - totalW) / 2);
    this.originY = Math.floor((h - totalH) / 2);
  }

  private gridToWorld(col: number, row: number): { x: number; y: number } {
    return {
      x: this.originX + col * this.tileSize + this.tileSize / 2,
      y: this.originY + row * this.tileSize + this.tileSize / 2,
    };
  }

  private layoutScene(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    if (this.bgImage) {
      this.bgImage.setPosition(w / 2, h / 2);
      const scale = Math.max(w / 1024, h / 1024);
      this.bgImage.setScale(scale);
    }
    if (this.level && this.botState) {
      this.buildLevel(this.level, this.botState);
    }
  }
}
