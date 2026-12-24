import Phaser from 'phaser';
import { INSURANCE_TIERS, formatMoney } from '../data';
import { TierId } from '../types';

export interface WorkbenchVisualState {
  tierId: TierId;
  annualPremium: number;
  deductible: number;
  oopMax: number;
  projectedSavings: number;
  debt: number;
  strain: number;
  simulating: boolean;
  simMonth: number; // 0..12
  year: 1 | 2 | 3;
}

interface FloatingCallout {
  text: Phaser.GameObjects.Text;
  vy: number;
  life: number;
  maxLife: number;
}

interface DroppedToken {
  sprite: Phaser.GameObjects.Image;
  vy: number;
  landed: boolean;
  offsetX: number;
  targetYOffset: number;
  alpha: number;
}

export class WorkbenchScene extends Phaser.Scene {
  private bg!: Phaser.GameObjects.Image;
  private scaleGfx!: Phaser.GameObjects.Graphics;
  private timelineGfx!: Phaser.GameObjects.Graphics;
  private shieldSprite!: Phaser.GameObjects.Image;
  private leftLabelTitle!: Phaser.GameObjects.Text;
  private leftLabelVal!: Phaser.GameObjects.Text;
  private rightLabelTitle!: Phaser.GameObjects.Text;
  private rightLabelVal!: Phaser.GameObjects.Text;
  private centerStatusText!: Phaser.GameObjects.Text;
  private monthTexts: Phaser.GameObjects.Text[] = [];

  private callouts: FloatingCallout[] = [];
  private droppedTokens: DroppedToken[] = [];

  // Physics state for Balance Scale Fulcrum
  private beamAngle = 0; // radians
  private beamAngularVel = 0;
  private targetBeamAngle = 0;
  private shieldPulse = 0;
  private strainFlash = 0;
  private elapsed = 0;

  // Layout geometry (computed in layout())
  private cx = 640;
  private cy = 360;
  private scaleUnit = 1;
  private pivotY = 260;
  private beamHalfLen = 155;
  private panDrop = 98;

  private visualState: WorkbenchVisualState = {
    tierId: 'silver',
    annualPremium: 4200,
    deductible: 1500,
    oopMax: 4500,
    projectedSavings: 3420,
    debt: 0,
    strain: 0,
    simulating: false,
    simMonth: 0,
    year: 1,
  };

  private readyCallback?: () => void;

  constructor() {
    super({ key: 'WorkbenchScene' });
  }

  setReadyCallback(cb: () => void): void {
    this.readyCallback = cb;
  }

  preload(): void {
    this.load.image('desk_bg', 'assets/backgrounds/desk_bg.png');
    this.load.spritesheet('shields', 'assets/sprites/shield_emblems_4x1.png', {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet('tokens', 'assets/sprites/event_tokens_4x1.png', {
      frameWidth: 256,
      frameHeight: 256,
    });
  }

  create(): void {
    // Reset per-run collections on scene restart
    this.callouts = [];
    this.droppedTokens = [];
    this.monthTexts = [];
    this.beamAngle = 0;
    this.beamAngularVel = 0;
    this.shieldPulse = 0;
    this.strainFlash = 0;
    this.elapsed = 0;

    this.bg = this.add.image(0, 0, 'desk_bg').setOrigin(0.5);
    this.scaleGfx = this.add.graphics();
    this.timelineGfx = this.add.graphics();

    this.shieldSprite = this.add
      .image(0, 0, 'shields', INSURANCE_TIERS[this.visualState.tierId].shieldFrame)
      .setOrigin(0.5)
      .setDepth(12);

    const titleStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'ChakraPetch, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#94a3b8',
      align: 'center',
    };
    const valStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'SpaceMono, monospace',
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#f8fafc',
      align: 'center',
      stroke: '#09111e',
      strokeThickness: 4,
    };

    this.leftLabelTitle = this.add
      .text(0, 0, 'FIXED PREMIUM', titleStyle)
      .setOrigin(0.5)
      .setDepth(14);
    this.leftLabelVal = this.add
      .text(0, 0, '$4,200/yr', { ...valStyle, color: '#e2b354' })
      .setOrigin(0.5)
      .setDepth(14);

    this.rightLabelTitle = this.add
      .text(0, 0, 'DEDUCTIBLE / RISK', titleStyle)
      .setOrigin(0.5)
      .setDepth(14);
    this.rightLabelVal = this.add
      .text(0, 0, '$1,500 ded', { ...valStyle, color: '#38bdf8' })
      .setOrigin(0.5)
      .setDepth(14);

    this.centerStatusText = this.add
      .text(0, 0, 'BALANCED FULCRUM', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#2dd4bf',
        stroke: '#09111e',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(14);

    const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
    for (const m of months) {
      const mt = this.add
        .text(0, 0, m, {
          fontFamily: 'SpaceMono, monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#64748b',
        })
        .setOrigin(0.5)
        .setDepth(10);
      this.monthTexts.push(mt);
    }

    this.layout(this.scale.width, this.scale.height);
    this.scale.on('resize', this.handleResize, this);

    this.events.once('shutdown', () => {
      this.scale.off('resize', this.handleResize, this);
      this.clearTokens();
      this.clearCallouts();
    });

    this.recomputeTargetAngle();
    this.drawWorkbench();
    this.readyCallback?.();
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layout(gameSize.width, gameSize.height);
  }

  private layout(width: number, height: number): void {
    if (!this.bg) return;

    this.cx = width * 0.5;
    // Slight vertical shift to sit comfortably beneath top HUD bar
    const hudOffset = height < 480 ? 22 : 34;
    this.cy = height * 0.5 + hudOffset * 0.45;

    // Cover background cleanly
    const bgScale = Math.max(width / 2048, height / 1024);
    this.bg.setPosition(width * 0.5, height * 0.5).setScale(bgScale);

    // Available open center width between side panels
    const panelReserve = width <= 960 ? 495 : 620;
    const openW = Math.max(240, width - panelReserve);
    const openH = Math.max(220, height - (height < 480 ? 90 : 140));

    this.scaleUnit = Math.min(openW / 420, openH / 360, 1.18);
    this.scaleUnit = Math.max(0.56, this.scaleUnit);

    this.beamHalfLen = 148 * this.scaleUnit;
    this.panDrop = 88 * this.scaleUnit;
    this.pivotY = this.cy - 64 * this.scaleUnit;

    const shieldScale = 0.29 * this.scaleUnit;
    this.shieldSprite.setPosition(this.cx, this.pivotY + 60 * this.scaleUnit).setScale(shieldScale);

    this.centerStatusText.setPosition(this.cx, this.pivotY + 146 * this.scaleUnit);
    this.centerStatusText.setFontSize(Math.max(11, Math.round(13 * this.scaleUnit)));

    const titlePx = Math.max(10, Math.round(11.5 * this.scaleUnit));
    const valPx = Math.max(13, Math.round(16 * this.scaleUnit));
    this.leftLabelTitle.setFontSize(titlePx);
    this.leftLabelVal.setFontSize(valPx);
    this.rightLabelTitle.setFontSize(titlePx);
    this.rightLabelVal.setFontSize(valPx);

    // Timeline bar cleanly below the scale pedestal and tilted pan labels
    const trackW = Math.min(openW * 0.9, 380 * this.scaleUnit);
    const trackY = Math.min(height - 24, this.pivotY + 206 * this.scaleUnit);
    const startX = this.cx - trackW * 0.5;
    for (let i = 0; i < this.monthTexts.length; i++) {
      const mx = startX + (trackW * i) / 11;
      this.monthTexts[i].setPosition(mx, trackY + 14);
    }

    this.drawWorkbench();
  }

  public syncState(next: WorkbenchVisualState): void {
    const tierChanged = next.tierId !== this.visualState.tierId;
    this.visualState = { ...next };

    if (this.shieldSprite && this.shieldSprite.scene) {
      const tier = INSURANCE_TIERS[next.tierId];
      this.shieldSprite.setFrame(tier.shieldFrame);
      if (tierChanged) {
        this.shieldPulse = 1.0;
        this.beamAngularVel += (next.tierId === 'gold' ? -0.9 : next.tierId === 'bronze' ? 0.9 : 0.35);
      }
      this.leftLabelVal.setText(`${formatMoney(next.annualPremium)}/yr`);
      this.rightLabelVal.setText(`${formatMoney(next.deductible)} ded`);
    }

    this.recomputeTargetAngle();
  }

  public dropEventToken(frame: number, label: string, color: string, weightImpulse = 1.1): void {
    if (!this.scene || !this.scaleGfx) return;
    const rightX = this.cx + Math.cos(this.beamAngle) * this.beamHalfLen;
    const rightPanY = this.pivotY + Math.sin(this.beamAngle) * this.beamHalfLen + this.panDrop;
    const offsetX = (this.droppedTokens.length % 3 - 1) * 20 * this.scaleUnit;

    const sprite = this.add
      .image(rightX + offsetX, rightPanY - 120 * this.scaleUnit, 'tokens', frame)
      .setScale(0.21 * this.scaleUnit)
      .setDepth(13);

    this.droppedTokens.push({
      sprite,
      vy: 40,
      landed: false,
      offsetX,
      targetYOffset: -18 * this.scaleUnit - Math.min(2, this.droppedTokens.length) * 8 * this.scaleUnit,
      alpha: 1,
    });

    this.beamAngularVel += weightImpulse;
    this.spawnCallout(rightX, rightPanY - 40 * this.scaleUnit, label, color);
  }

  public pulseShield(label?: string): void {
    this.shieldPulse = 1.25;
    if (label && this.shieldSprite) {
      this.spawnCallout(this.cx, this.pivotY + 12 * this.scaleUnit, label, '#2dd4bf');
    }
  }

  public flashStrain(label?: string): void {
    this.strainFlash = 1.2;
    this.beamAngularVel += 1.2;
    if (label) {
      this.spawnCallout(this.cx, this.pivotY + 12 * this.scaleUnit, label, '#f45b69');
    }
  }

  public spawnCallout(x: number, y: number, text: string, color = '#f8fafc'): void {
    if (!this.add) return;
    const obj = this.add
      .text(x, y, text, {
        fontFamily: 'SpaceMono, monospace',
        fontSize: `${Math.max(12, Math.round(14 * this.scaleUnit))}px`,
        fontStyle: 'bold',
        color,
        stroke: '#08101c',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.callouts.push({ text: obj, vy: -34, life: 0, maxLife: 1.8 });
  }

  public clearTokens(): void {
    for (const t of this.droppedTokens) {
      t.sprite.destroy();
    }
    this.droppedTokens = [];
  }

  private clearCallouts(): void {
    for (const c of this.callouts) {
      c.text.destroy();
    }
    this.callouts = [];
  }

  private recomputeTargetAngle(): void {
    // Compare Fixed Premium weight (left, negative angle) vs Effective Risk Exposure (right, positive angle)
    const premiumWeight = this.visualState.annualPremium;
    // Uncovered deductible/OOP risk decreases as projected savings grow
    const bufferRatio = Math.min(
      1,
      this.visualState.projectedSavings / Math.max(1, this.visualState.deductible)
    );
    const riskWeight =
      this.visualState.deductible * (1.25 - 0.55 * bufferRatio) +
      this.visualState.oopMax * 0.28 +
      this.visualState.debt * 0.65;

    const diff = (riskWeight - premiumWeight) / 5500;
    this.targetBeamAngle = Phaser.Math.Clamp(diff * 0.34, -0.28, 0.28);

    if (this.centerStatusText) {
      if (this.visualState.debt > 0 || this.visualState.strain >= 50) {
        this.centerStatusText.setText('FINANCIAL STRAIN');
        this.centerStatusText.setColor('#f45b69');
      } else if (Math.abs(this.targetBeamAngle) < 0.08) {
        this.centerStatusText.setText('OPTIMAL EQUILIBRIUM');
        this.centerStatusText.setColor('#2dd4bf');
      } else if (this.targetBeamAngle < 0) {
        this.centerStatusText.setText('HIGH FIXED PREMIUM');
        this.centerStatusText.setColor('#e2b354');
      } else {
        this.centerStatusText.setText('DEDUCTIBLE EXPOSURE');
        this.centerStatusText.setColor('#f59e0b');
      }
    }
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    this.stepVisuals(dt);
  }

  public stepVisuals(dt: number): void {
    this.elapsed += dt;

    // Spring-damper fulcrum physics
    const stiffness = 24;
    const damping = 5.4;
    const gentleBreath = Math.sin(this.elapsed * 1.4) * 0.008;
    const accel = (this.targetBeamAngle + gentleBreath - this.beamAngle) * stiffness - this.beamAngularVel * damping;
    this.beamAngularVel += accel * dt;
    this.beamAngle = Phaser.Math.Clamp(this.beamAngle + this.beamAngularVel * dt, -0.36, 0.36);

    if (this.shieldPulse > 0) {
      this.shieldPulse = Math.max(0, this.shieldPulse - dt * 2.2);
    }
    if (this.strainFlash > 0) {
      this.strainFlash = Math.max(0, this.strainFlash - dt * 1.8);
    }

    // Update shield pulse scale
    if (this.shieldSprite) {
      const baseScale = 0.29 * this.scaleUnit;
      this.shieldSprite.setScale(baseScale * (1 + this.shieldPulse * 0.14));
      if (this.strainFlash > 0.05) {
        this.shieldSprite.setTint(0xf45b69);
      } else {
        this.shieldSprite.clearTint();
      }
    }

    // Update dropped event tokens resting on the right pan
    const rightX = this.cx + Math.cos(this.beamAngle) * this.beamHalfLen;
    const rightPanY = this.pivotY + Math.sin(this.beamAngle) * this.beamHalfLen + this.panDrop;
    for (const token of this.droppedTokens) {
      if (!token.landed) {
        token.vy += 680 * dt;
        token.sprite.y += token.vy * dt;
        token.sprite.x = rightX + token.offsetX;
        if (token.sprite.y >= rightPanY + token.targetYOffset) {
          token.sprite.y = rightPanY + token.targetYOffset;
          token.landed = true;
          token.vy = 0;
        }
      } else {
        token.sprite.x = rightX + token.offsetX;
        token.sprite.y = rightPanY + token.targetYOffset;
      }
    }

    // Update floating callouts
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life += dt;
      c.text.y += c.vy * dt;
      c.text.setAlpha(Math.max(0, 1 - c.life / c.maxLife));
      if (c.life >= c.maxLife) {
        c.text.destroy();
        this.callouts.splice(i, 1);
      }
    }

    this.drawWorkbench();
  }

  private drawWorkbench(): void {
    if (!this.scaleGfx) return;
    const g = this.scaleGfx;
    g.clear();

    const u = this.scaleUnit;
    const cx = this.cx;
    const py = this.pivotY;
    const tier = INSURANCE_TIERS[this.visualState.tierId];

    // Subtle actuarial target reticle rings behind fulcrum
    g.lineStyle(1, 0x2dd4bf, 0.14);
    g.strokeCircle(cx, py + 58 * u, 132 * u);
    g.lineStyle(1, 0xe2b354, 0.12);
    g.strokeCircle(cx, py + 58 * u, 170 * u);

    // Shield protection halo ring around center shield
    const bufferRatio = Phaser.Math.Clamp(
      this.visualState.projectedSavings / Math.max(1, this.visualState.deductible),
      0,
      1
    );
    const haloColor =
      this.strainFlash > 0.1 || this.visualState.debt > 0
        ? 0xf45b69
        : bufferRatio >= 0.95
        ? 0x2dd4bf
        : bufferRatio >= 0.5
        ? 0xf59e0b
        : 0xf45b69;
    const haloRadius = (46 + this.shieldPulse * 14) * u;
    g.lineStyle(3 * u, haloColor, 0.25 + this.shieldPulse * 0.4);
    g.strokeCircle(cx, py + 62 * u, haloRadius);

    // Pedestal base (stepped slate + brass trim)
    const baseY = py + 114 * u;
    g.fillStyle(0x1e293b, 0.96);
    g.lineStyle(2 * u, 0xe2b354, 0.75);
    g.fillRoundedRect(cx - 72 * u, baseY, 144 * u, 16 * u, 5 * u);
    g.strokeRoundedRect(cx - 72 * u, baseY, 144 * u, 16 * u, 5 * u);

    g.fillStyle(0x334155, 0.98);
    g.fillRoundedRect(cx - 50 * u, baseY - 12 * u, 100 * u, 14 * u, 4 * u);
    g.fillStyle(0x2dd4bf, 0.7);
    g.fillRect(cx - 38 * u, baseY - 6 * u, 76 * u, 2.5 * u);

    // Vertical brushed-steel pillar
    g.fillStyle(0x28364b, 1);
    g.lineStyle(1.5 * u, 0x64748b, 0.8);
    g.fillRect(cx - 11 * u, py - 10 * u, 22 * u, 114 * u);
    g.strokeRect(cx - 11 * u, py - 10 * u, 22 * u, 114 * u);

    // Brass pointed apex above fulcrum
    g.fillStyle(0xe2b354, 1);
    g.fillTriangle(cx, py - 34 * u, cx - 12 * u, py - 8 * u, cx + 12 * u, py - 8 * u);

    // Tilting beam endpoints
    const dx = Math.cos(this.beamAngle) * this.beamHalfLen;
    const dy = Math.sin(this.beamAngle) * this.beamHalfLen;
    const lx = cx - dx;
    const ly = py - dy;
    const rx = cx + dx;
    const ry = py + dy;

    // Suspension rods & pans (always hang vertically down)
    const panW = 88 * u;
    const panH = 14 * u;
    const leftPanY = ly + this.panDrop;
    const rightPanY = ry + this.panDrop;

    g.lineStyle(1.8 * u, 0x94a3b8, 0.85);
    // Left rods
    g.lineBetween(lx, ly, lx - panW * 0.42, leftPanY);
    g.lineBetween(lx, ly, lx + panW * 0.42, leftPanY);
    // Right rods
    g.lineBetween(rx, ry, rx - panW * 0.42, rightPanY);
    g.lineBetween(rx, ry, rx + panW * 0.42, rightPanY);

    // Left Pan contents: stacked brass premium coins
    const coinCount = this.visualState.tierId === 'gold' ? 5 : this.visualState.tierId === 'silver' ? 3 : 2;
    for (let i = 0; i < coinCount; i++) {
      const cyCoin = leftPanY - (6 + i * 7.5) * u;
      g.fillStyle(0xe2b354, 0.95);
      g.lineStyle(1.2 * u, 0x78350f, 0.8);
      g.fillRoundedRect(lx - 22 * u, cyCoin, 44 * u, 6.5 * u, 3 * u);
      g.strokeRoundedRect(lx - 22 * u, cyCoin, 44 * u, 6.5 * u, 3 * u);
    }

    // Right Pan contents: deductible risk blocks (sized by deductible)
    const blockCount = this.visualState.tierId === 'bronze' ? 4 : this.visualState.tierId === 'silver' ? 2 : 1;
    for (let i = 0; i < blockCount; i++) {
      const byBlock = rightPanY - (7 + i * 8) * u;
      g.fillStyle(tier.colorInt, 0.88);
      g.lineStyle(1.2 * u, 0x0f172a, 0.9);
      g.fillRoundedRect(rx - 20 * u, byBlock, 40 * u, 7 * u, 2 * u);
      g.strokeRoundedRect(rx - 20 * u, byBlock, 40 * u, 7 * u, 2 * u);
    }

    // Draw Left & Right brass-rimmed pans
    this.drawPan(g, lx, leftPanY, panW, panH, 0xe2b354);
    this.drawPan(g, rx, rightPanY, panW, panH, this.visualState.debt > 0 ? 0xf45b69 : 0x38bdf8);

    // Draw tilting balance beam
    g.lineStyle(8 * u, 0x334155, 1);
    g.lineBetween(lx, ly, rx, ry);
    g.lineStyle(2.5 * u, 0xe2b354, 0.95);
    g.lineBetween(lx, ly, rx, ry);

    // Pivot pin & end caps
    g.fillStyle(0xe2b354, 1);
    g.fillCircle(cx, py, 7.5 * u);
    g.fillCircle(lx, ly, 4.5 * u);
    g.fillCircle(rx, ry, 4.5 * u);

    // Position pan labels cleanly below each pan
    this.leftLabelTitle.setPosition(lx, leftPanY + 25 * u);
    this.leftLabelVal.setPosition(lx, leftPanY + 42 * u);
    this.rightLabelTitle.setPosition(rx, rightPanY + 25 * u);
    this.rightLabelVal.setPosition(rx, rightPanY + 42 * u);

    // Draw 12-month actuarial timeline bar
    this.drawTimeline();
  }

  private drawPan(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    rimColor: number
  ): void {
    g.fillStyle(0x1e293b, 0.98);
    g.lineStyle(2 * this.scaleUnit, rimColor, 0.95);
    g.fillRoundedRect(x - w * 0.5, y, w, h, h * 0.5);
    g.strokeRoundedRect(x - w * 0.5, y, w, h, h * 0.5);
  }

  private drawTimeline(): void {
    const tg = this.timelineGfx;
    tg.clear();
    if (this.monthTexts.length < 12) return;

    const first = this.monthTexts[0];
    const last = this.monthTexts[11];
    const y = first.y - 14;
    const x0 = first.x;
    const x1 = last.x;
    const w = x1 - x0;

    // Base track
    tg.lineStyle(4, 0x1e293b, 0.95);
    tg.lineBetween(x0, y, x1, y);

    const progress = Phaser.Math.Clamp(this.visualState.simMonth / 12, 0, 1);
    if (progress > 0) {
      tg.lineStyle(4, 0x2dd4bf, 0.95);
      tg.lineBetween(x0, y, x0 + w * progress, y);
    }

    for (let i = 0; i < 12; i++) {
      const mx = x0 + (w * i) / 11;
      const reached = this.visualState.simMonth >= i + 0.5;
      tg.fillStyle(reached ? 0x2dd4bf : 0x334155, 1);
      tg.fillCircle(mx, y, reached ? 4.5 : 3);
      this.monthTexts[i].setColor(reached ? '#2dd4bf' : '#64748b');
    }
  }
}
