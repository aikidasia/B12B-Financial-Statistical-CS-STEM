import Phaser from 'phaser';
import { CONE_HEIGHT, CONE_RADIUS, LADDER_LENGTH, RIPPLE_MAX_R, SCENARIOS } from '../scenarios';
import type { LabAudio } from '../systems/audio';
import type { LabHud } from '../systems/hud';
import type { LabSimulation } from '../systems/simulation';

interface Bubble {
  xNorm: number; // -1..1 within cone width at its height
  yNorm: number; // 0..1 within water height
  r: number;
  speed: number;
  phase: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: number;
}

interface StageBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class LabScene extends Phaser.Scene {
  private sim!: LabSimulation;
  private audio!: LabAudio;
  private hud!: LabHud;

  private backdrop!: Phaser.GameObjects.Image;
  private gfx!: Phaser.GameObjects.Graphics;
  private overlayGfx!: Phaser.GameObjects.Graphics;
  private pumpSprite!: Phaser.GameObjects.Image;
  private valveSprite!: Phaser.GameObjects.Image;

  // Dynamic text labels (created once, repositioned cleanly on resize/frame)
  private dimLabels: Record<string, Phaser.GameObjects.Text> = {};
  private gaugeTexts: {
    title: Phaser.GameObjects.Text;
    value: Phaser.GameObjects.Text;
    unit: Phaser.GameObjects.Text;
  }[] = [];

  private bubbles: Bubble[] = [];
  private sparks: Spark[] = [];
  private flowPhase = 0;
  private valveAngle = 0;
  private draggingValve = false;
  private dragStartY = 0;
  private dragStartFlow = 0;
  private screenShake = 0;
  private liveReadoutTimer = 0;

  // Layout anchors updated in layoutStage()
  private stage: StageBounds = { x: 20, y: 66, w: 800, h: 560 };
  private clogPos = { x: 240, y: 200 };
  private pressureGaugePos = { x: 600, y: 520 };

  constructor() {
    super({ key: 'LabScene' });
  }

  public bindSystems(sim: LabSimulation, audio: LabAudio, hud: LabHud): void {
    this.sim = sim;
    this.audio = audio;
    this.hud = hud;
  }

  public preload(): void {
    this.load.image('lab_backdrop', 'assets/backgrounds/lab_backdrop.png');
    this.load.image('valve_wheel', 'assets/sprites/valve_wheel.png');
    this.load.image('pump_unit', 'assets/sprites/pump_unit.png');
  }

  public create(): void {
    // Reset per-run state cleanly
    this.draggingValve = false;
    this.screenShake = 0;
    this.flowPhase = 0;
    this.valveAngle = 0;
    this.liveReadoutTimer = 0;
    this.sparks = [];
    this.bubbles = [];
    for (let i = 0; i < 28; i++) {
      this.bubbles.push({
        xNorm: (Math.random() * 2 - 1) * 0.78,
        yNorm: Math.random(),
        r: 2 + Math.random() * 3.8,
        speed: 0.16 + Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Backdrop
    this.backdrop = this.add.image(0, 0, 'lab_backdrop').setOrigin(0.5, 0.5).setDepth(0);

    // Main graphics layers
    this.gfx = this.add.graphics().setDepth(2);
    this.overlayGfx = this.add.graphics().setDepth(6);

    // Raster hydraulic sprites
    this.pumpSprite = this.add.image(0, 0, 'pump_unit').setOrigin(0.5, 0.5).setDepth(4);
    this.valveSprite = this.add
      .image(0, 0, 'valve_wheel')
      .setOrigin(0.5, 0.5)
      .setDepth(5)
      .setInteractive({ useHandCursor: true });

    // Interactive valve wheel drag on canvas
    this.valveSprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      void this.audio.unlockAndStart();
      this.draggingValve = true;
      this.dragStartY = pointer.y;
      this.dragStartFlow = this.sim.flowRate;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.draggingValve) return;
      const def = SCENARIOS[this.sim.scenario];
      const dy = this.dragStartY - pointer.y;
      const delta = (dy / 90) * def.maxInputRate;
      const prev = this.sim.flowRate;
      this.sim.setFlowRate(this.dragStartFlow + delta);
      if (Math.abs(this.sim.flowRate - prev) >= 0.1) {
        this.audio.playValveClick(this.sim.flowRate / Math.max(1, def.maxInputRate));
      }
    });

    this.input.on('pointerup', () => {
      this.draggingValve = false;
    });

    // Create clean canvas typography labels
    const labelStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: '"Space Mono", monospace',
      fontSize: '13px',
      color: '#bae6fd',
      backgroundColor: 'rgba(7, 17, 31, 0.78)',
      padding: { x: 6, y: 3 },
    };

    const labelKeys = ['primary', 'secondary', 'const', 'rateVec', 'valveHint', 'sparklineTitle'];
    this.dimLabels = {};
    labelKeys.forEach((k) => {
      this.dimLabels[k] = this.add
        .text(0, 0, '', labelStyle)
        .setOrigin(0.5, 0.5)
        .setDepth(8);
    });
    this.dimLabels.rateVec.setColor('#34d399').setFontStyle('bold');
    this.dimLabels.valveHint.setColor('#fbbf24').setFontSize('11px');
    this.dimLabels.sparklineTitle.setColor('#7dd3fc').setFontSize('11px');

    // 3 synchronized telemetry gauge labels
    this.gaugeTexts = [];
    for (let i = 0; i < 3; i++) {
      const title = this.add
        .text(0, 0, '', {
          fontFamily: '"Chakra Petch", sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#94c5e8',
        })
        .setOrigin(0.5, 0.5)
        .setDepth(8);
      const value = this.add
        .text(0, 0, '0.00', {
          fontFamily: '"Space Mono", monospace',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#67e8f9',
        })
        .setOrigin(0.5, 0.5)
        .setDepth(8);
      const unit = this.add
        .text(0, 0, '', {
          fontFamily: '"Space Mono", monospace',
          fontSize: '11px',
          color: '#7aa5c4',
        })
        .setOrigin(0.5, 0.5)
        .setDepth(8);
      this.gaugeTexts.push({ title, value, unit });
    }

    // Listen for simulation spark & blowout events
    const onSpark = (intensity: number) => {
      this.spawnSparks(this.clogPos.x, this.clogPos.y, Math.ceil(6 + intensity * 10));
      this.spawnSparks(this.pressureGaugePos.x, this.pressureGaugePos.y, Math.ceil(4 + intensity * 6));
      this.audio.playSpark();
      this.screenShake = Math.max(this.screenShake, 2.5 + intensity * 4);
    };
    const onBlowout = () => {
      this.spawnSparks(this.clogPos.x, this.clogPos.y, 32);
      this.spawnSparks(this.pressureGaugePos.x, this.pressureGaugePos.y, 24);
      this.screenShake = 12;
    };

    this.sim.on('sparkBurst', onSpark);
    this.sim.on('pipeBlowout', onBlowout);

    const onResize = () => this.layoutStage();
    this.scale.on('resize', onResize);

    this.events.once('shutdown', () => {
      this.sim.off('sparkBurst', onSpark);
      this.sim.off('pipeBlowout', onBlowout);
      this.scale.off('resize', onResize);
    });

    this.layoutStage();
  }

  private layoutStage(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    // Cover backdrop cleanly
    this.backdrop.setPosition(w / 2, h / 2);
    const scaleX = w / this.backdrop.width;
    const scaleY = h / this.backdrop.height;
    this.backdrop.setScale(Math.max(scaleX, scaleY));
    this.backdrop.setAlpha(0.76);

    // Reserve safe margins for top bar, bottom bar, and right Equation Lab panel
    const topMargin = h < 480 ? 54 : 68;
    const bottomMargin = h < 480 ? 60 : 72;
    const rightReserve = this.hud && this.hud.isLabPanelOpen() ? Math.min(370, w * 0.34) : 18;
    const leftMargin = 16;

    this.stage = {
      x: leftMargin,
      y: topMargin,
      w: Math.max(260, w - leftMargin - rightReserve),
      h: Math.max(200, h - topMargin - bottomMargin),
    };
  }

  private spawnSparks(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        life: 0.25 + Math.random() * 0.35,
        maxLife: 0.55,
        color: Math.random() > 0.35 ? 0xfbbf24 : 0xf87171,
      });
    }
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    this.layoutStage();

    // Advance deterministic simulation
    this.sim.step(dt);

    // Update continuous audio
    const def = SCENARIOS[this.sim.scenario];
    const flowNorm = this.sim.flowRate / Math.max(0.1, def.maxInputRate);
    const isRunning = this.sim.screen === 'playing' && !this.sim.paused;
    this.audio.updateContinuous(isRunning, flowNorm, this.sim.pressure, this.sim.clogActive);

    // Sync live HUD readouts smoothly (~12 Hz)
    this.liveReadoutTimer += dt;
    if (this.liveReadoutTimer >= 0.08) {
      this.liveReadoutTimer = 0;
      this.hud.tickLiveReadouts();
    }

    // Advance visual animations
    const flowSpeed = isRunning || this.sim.screen === 'title' ? 0.6 + flowNorm * 3.8 : 0;
    this.flowPhase += dt * flowSpeed;

    // Smoothly rotate valve wheel to match flow rate
    const targetValveAngle = flowNorm * Math.PI * 2.5;
    this.valveAngle += (targetValveAngle - this.valveAngle) * Math.min(1, dt * 10);
    this.valveSprite.setRotation(this.valveAngle);

    // Update bubbles
    for (const b of this.bubbles) {
      if (isRunning || this.sim.screen === 'title') {
        b.yNorm += b.speed * dt * (0.4 + flowNorm * 1.4);
        if (b.yNorm > 1) {
          b.yNorm = 0.02;
          b.xNorm = (Math.random() * 2 - 1) * 0.78;
        }
      }
    }

    // Update sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
      } else {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 420 * dt;
      }
    }

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 18);
    }

    this.renderFrame();
  }

  private renderFrame(): void {
    this.gfx.clear();
    this.overlayGfx.clear();

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;

    const st = {
      x: this.stage.x + shakeX,
      y: this.stage.y + shakeY,
      w: this.stage.w,
      h: this.stage.h,
    };

    // Split stage vertically: top ~72% for apparatus + intake pipe, bottom ~28% for synchronized live gauges
    const gaugeBandH = Math.min(148, Math.max(96, st.h * 0.27));
    const appArea = {
      x: st.x,
      y: st.y,
      w: st.w,
      h: st.h - gaugeBandH - 10,
    };
    const gaugeArea = {
      x: st.x,
      y: st.y + appArea.h + 10,
      w: st.w,
      h: gaugeBandH,
    };

    // Subtle translucent lab stage glass plate
    this.gfx.fillStyle(0x061224, 0.58);
    this.gfx.fillRoundedRect(appArea.x, appArea.y, appArea.w, appArea.h, 14);
    this.gfx.lineStyle(1.5, 0x38bdf8, 0.25);
    this.gfx.strokeRoundedRect(appArea.x, appArea.y, appArea.w, appArea.h, 14);

    // Draw scenario-specific hydraulics
    if (this.sim.scenario === 'cone') {
      this.drawConicalTankScenario(appArea);
    } else if (this.sim.scenario === 'ripple') {
      this.drawRippleScenario(appArea);
    } else {
      this.drawLadderScenario(appArea);
    }

    // Draw synchronized live derivative gauges + sparkline
    this.drawGaugeDeck(gaugeArea);

    // Render electric sparks on top
    for (const s of this.sparks) {
      const alpha = Math.max(0, s.life / s.maxLife);
      this.overlayGfx.lineStyle(2, s.color, alpha);
      this.overlayGfx.beginPath();
      this.overlayGfx.moveTo(s.x, s.y);
      this.overlayGfx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
      this.overlayGfx.strokePath();
      this.overlayGfx.fillStyle(0xffffff, alpha);
      this.overlayGfx.fillCircle(s.x, s.y, 1.8);
    }
  }

  private drawIntakePipeAndPump(
    app: StageBounds,
    pipeEndX: number,
    pipeEndY: number,
    verticalDropToY?: number
  ): void {
    const pumpX = app.x + Math.min(110, app.w * 0.16);
    const pipeY = Math.max(app.y + 52, pipeEndY);

    // Position pump & valve sprites cleanly
    const pumpScale = Math.min(0.42, Math.max(0.24, app.w / 1850));
    this.pumpSprite.setPosition(pumpX, pipeY + 14).setScale(pumpScale).setVisible(true);

    const valveX = pumpX + (pipeEndX - pumpX) * 0.44;
    const valveScale = Math.min(0.32, Math.max(0.19, app.w / 2200));
    this.valveSprite.setPosition(valveX, pipeY).setScale(valveScale).setVisible(true);

    this.dimLabels.valveHint
      .setText('DRAG VALVE')
      .setPosition(valveX, pipeY + 256 * valveScale * 0.58 + 10)
      .setVisible(app.h > 250);

    // Glass intake pipe outer & inner
    const pipeStartX = pumpX + 512 * pumpScale * 0.36;
    const pipeR = 11;
    const pNorm = Math.max(0, Math.min(1, this.sim.pressure / 100));
    const isCritical = this.sim.clogActive || pNorm > 0.7;

    // Pipe glow
    this.gfx.lineStyle(pipeR * 2 + 6, isCritical ? 0xef4444 : 0x0ea5e9, isCritical ? 0.28 + Math.sin(this.sim.elapsed * 16) * 0.14 : 0.14);
    this.gfx.beginPath();
    this.gfx.moveTo(pipeStartX, pipeY);
    this.gfx.lineTo(pipeEndX, pipeY);
    if (verticalDropToY !== undefined) {
      this.gfx.lineTo(pipeEndX, verticalDropToY);
    }
    this.gfx.strokePath();

    // Pipe dark glass interior
    this.gfx.lineStyle(pipeR * 2 - 2, 0x082036, 0.9);
    this.gfx.beginPath();
    this.gfx.moveTo(pipeStartX, pipeY);
    this.gfx.lineTo(pipeEndX, pipeY);
    if (verticalDropToY !== undefined) {
      this.gfx.lineTo(pipeEndX, verticalDropToY);
    }
    this.gfx.strokePath();

    // Animated glowing fluid inside pipe
    const fluidColor = isCritical && pNorm > 0.75 ? 0xf97316 : 0x22d3ee;
    this.gfx.lineStyle(pipeR * 1.15, fluidColor, 0.55);
    this.gfx.beginPath();
    this.gfx.moveTo(pipeStartX, pipeY);
    this.gfx.lineTo(pipeEndX, pipeY);
    if (verticalDropToY !== undefined) {
      this.gfx.lineTo(pipeEndX, verticalDropToY);
    }
    this.gfx.strokePath();

    // Animated flow dashes
    if (this.sim.flowRate > 0.05) {
      const len = Math.max(10, pipeEndX - pipeStartX);
      const spacing = 26;
      const offset = (this.flowPhase * 42) % spacing;
      this.gfx.lineStyle(4, 0xa5f3fc, 0.85);
      for (let d = offset; d < len - 12; d += spacing) {
        const sx = pipeStartX + d;
        const ex = Math.min(pipeEndX - 4, sx + 11);
        this.gfx.beginPath();
        this.gfx.moveTo(sx, pipeY);
        this.gfx.lineTo(ex, pipeY);
        this.gfx.strokePath();
      }
    }

    // Translucent glass highlight rim
    this.gfx.lineStyle(2, 0x93c5fd, 0.65);
    this.gfx.beginPath();
    this.gfx.moveTo(pipeStartX, pipeY - pipeR);
    this.gfx.lineTo(pipeEndX + (verticalDropToY !== undefined ? pipeR : 0), pipeY - pipeR);
    this.gfx.strokePath();
    this.gfx.beginPath();
    this.gfx.moveTo(pipeStartX, pipeY + pipeR);
    this.gfx.lineTo(pipeEndX - (verticalDropToY !== undefined ? pipeR : 0), pipeY + pipeR);
    this.gfx.strokePath();

    // Clog debris & pressure bulge on intake pipe
    const clogX = valveX + (pipeEndX - valveX) * 0.52;
    this.clogPos = { x: clogX, y: pipeY };
    if (this.sim.clogActive) {
      const pulse = 0.5 + 0.5 * Math.sin(this.sim.elapsed * 18);
      const bulgeR = pipeR + 4 + pNorm * 8 + pulse * 3;
      this.overlayGfx.fillStyle(0xef4444, 0.32 + pulse * 0.25);
      this.overlayGfx.fillCircle(clogX, pipeY, bulgeR + 6);
      this.overlayGfx.fillStyle(0xb91c1c, 0.92);
      this.overlayGfx.fillRoundedRect(clogX - 15, pipeY - pipeR + 1, 30, (pipeR - 1) * 2, 6);
      this.overlayGfx.lineStyle(2, 0xfca5a5, 0.95);
      this.overlayGfx.strokeRoundedRect(clogX - 15, pipeY - pipeR + 1, 30, (pipeR - 1) * 2, 6);
    }
  }

  private drawConicalTankScenario(app: StageBounds): void {
    const m = this.sim.metrics;
    const cx = app.x + app.w * 0.62;
    const coneH = Math.min(app.h * 0.72, 310);
    const coneTopR = Math.min(app.w * 0.23, coneH * 0.54);
    const coneTopY = app.y + (app.h - coneH) * 0.56;
    const coneBotY = coneTopY + coneH;

    // Intake pipe leading directly over the center of the cone
    const nozzleY = coneTopY - 8;
    this.drawIntakePipeAndPump(app, cx, Math.max(app.y + 38, coneTopY - 34), nozzleY);

    // Water height & radius in pixels
    const fillFrac = Math.max(0.05, Math.min(1, m.primaryVal / CONE_HEIGHT));
    const waterTopY = coneBotY - coneH * fillFrac;
    const waterTopR = coneTopR * fillFrac;

    // Pouring water jet from nozzle to water surface
    if (this.sim.flowRate > 0.05) {
      const jetW = 3 + (this.sim.flowRate / 12) * 8;
      this.gfx.fillStyle(0x38bdf8, 0.68);
      this.gfx.fillRect(cx - jetW / 2, nozzleY, jetW, Math.max(4, waterTopY - nozzleY));
      this.gfx.fillStyle(0xe0f2fe, 0.7);
      this.gfx.fillRect(cx - jetW * 0.22, nozzleY, jetW * 0.44, Math.max(4, waterTopY - nozzleY));
    }

    // Translucent glass tank interior shadow
    this.gfx.fillStyle(0x0b223d, 0.48);
    this.gfx.beginPath();
    this.gfx.moveTo(cx - coneTopR, coneTopY);
    this.gfx.lineTo(cx + coneTopR, coneTopY);
    this.gfx.lineTo(cx, coneBotY);
    this.gfx.closePath();
    this.gfx.fillPath();

    // Glowing aqua water polygon inside inverted cone
    this.gfx.fillStyle(0x0284c7, 0.62);
    this.gfx.beginPath();
    this.gfx.moveTo(cx - waterTopR, waterTopY);
    const waveSegs = 18;
    for (let i = 0; i <= waveSegs; i++) {
      const t = i / waveSegs;
      const wx = cx - waterTopR + t * (waterTopR * 2);
      const waveAmp = (1.5 + (this.sim.flowRate / 12) * 3.5) * Math.sin(t * Math.PI);
      const wy = waterTopY + Math.sin(t * Math.PI * 3 + this.sim.elapsed * 6) * waveAmp;
      this.gfx.lineTo(wx, wy);
    }
    this.gfx.lineTo(cx, coneBotY);
    this.gfx.closePath();
    this.gfx.fillPath();

    // Bright cyan inner caustic glow layer
    this.gfx.fillStyle(0x22d3ee, 0.34);
    this.gfx.beginPath();
    this.gfx.moveTo(cx - waterTopR * 0.72, waterTopY + 3);
    this.gfx.lineTo(cx + waterTopR * 0.72, waterTopY + 3);
    this.gfx.lineTo(cx, coneBotY - 8);
    this.gfx.closePath();
    this.gfx.fillPath();

    // Surface meniscus ellipse highlight
    this.gfx.lineStyle(2.5, 0xa5f3fc, 0.95);
    this.gfx.strokeEllipse(cx, waterTopY, waterTopR * 2, Math.max(8, waterTopR * 0.22));

    // Rising bubbles clipped inside cone water
    for (const b of this.bubbles) {
      const by = coneBotY - b.yNorm * (coneBotY - waterTopY - 8);
      const hFracAtB = (coneBotY - by) / coneH;
      const maxRAtB = coneTopR * hFracAtB * 0.82;
      const bx = cx + b.xNorm * maxRAtB + Math.sin(this.sim.elapsed * 3 + b.phase) * 2;
      this.gfx.fillStyle(0xe0f2fe, 0.55);
      this.gfx.fillCircle(bx, by, b.r * (0.5 + 0.5 * fillFrac));
    }

    // Crisp translucent glass cone outline + specular reflections
    this.gfx.lineStyle(3.5, 0x7dd3fc, 0.92);
    this.gfx.beginPath();
    this.gfx.moveTo(cx - coneTopR, coneTopY);
    this.gfx.lineTo(cx, coneBotY);
    this.gfx.lineTo(cx + coneTopR, coneTopY);
    this.gfx.strokePath();

    // Top glass rim ellipse
    this.gfx.lineStyle(3, 0xbae6fd, 0.9);
    this.gfx.strokeEllipse(cx, coneTopY, coneTopR * 2, Math.max(14, coneTopR * 0.22));

    // Specular glass highlight stripe along left slant
    this.gfx.lineStyle(2, 0xffffff, 0.32);
    this.gfx.beginPath();
    this.gfx.moveTo(cx - coneTopR * 0.84, coneTopY + 12);
    this.gfx.lineTo(cx - coneTopR * 0.14, coneBotY - 26);
    this.gfx.strokePath();

    // Metallic support cradle at apex
    this.gfx.fillStyle(0x334155, 0.95);
    this.gfx.fillRoundedRect(cx - 28, coneBotY, 56, 12, 4);
    this.gfx.lineStyle(1.5, 0x94a3b8, 0.8);
    this.gfx.strokeRoundedRect(cx - 28, coneBotY, 56, 12, 4);

    // Height scale ruler ticks to the right of cone
    const rulerX = cx + coneTopR + 24;
    this.gfx.lineStyle(1.5, 0x38bdf8, 0.55);
    this.gfx.beginPath();
    this.gfx.moveTo(rulerX, coneTopY);
    this.gfx.lineTo(rulerX, coneBotY);
    this.gfx.strokePath();
    for (let i = 0; i <= 8; i += 2) {
      const ty = coneBotY - (i / 8) * coneH;
      this.gfx.beginPath();
      this.gfx.moveTo(rulerX - 6, ty);
      this.gfx.lineTo(rulerX + 6, ty);
      this.gfx.strokePath();
    }

    // Live height bracket & radius dashed line
    this.overlayGfx.lineStyle(2, 0x22d3ee, 0.9);
    this.overlayGfx.beginPath();
    this.overlayGfx.moveTo(cx, waterTopY);
    this.overlayGfx.lineTo(cx + waterTopR, waterTopY);
    this.overlayGfx.strokePath();

    // Live dh/dt velocity vector arrow (visibly shrinks as cone widens!)
    const arrowLen = Math.min(82, Math.max(10, m.outputRate * 58));
    const arrowX = cx + waterTopR + 14;
    this.overlayGfx.lineStyle(3.5, 0x34d399, 0.95);
    this.overlayGfx.beginPath();
    this.overlayGfx.moveTo(arrowX, waterTopY);
    this.overlayGfx.lineTo(arrowX, waterTopY - arrowLen);
    this.overlayGfx.strokePath();
    // Arrowhead
    this.overlayGfx.fillStyle(0x34d399, 1);
    this.overlayGfx.fillTriangle(
      arrowX,
      waterTopY - arrowLen - 8,
      arrowX - 6,
      waterTopY - arrowLen + 2,
      arrowX + 6,
      waterTopY - arrowLen + 2
    );

    // Position dimension labels
    this.dimLabels.const
      .setText(`R = ${CONE_RADIUS}m  |  H = ${CONE_HEIGHT}m`)
      .setPosition(cx, coneBotY + 24)
      .setVisible(true);
    this.dimLabels.primary
      .setText(`h = ${m.primaryVal.toFixed(2)} m`)
      .setPosition(rulerX + 46, waterTopY)
      .setVisible(true);
    this.dimLabels.secondary
      .setText(`r = ${m.secondaryVal.toFixed(2)} m`)
      .setPosition(cx + waterTopR * 0.5, waterTopY + 18)
      .setVisible(waterTopR > 26);
    this.dimLabels.rateVec
      .setText(`dh/dt = ${m.outputRate.toFixed(2)} m/s`)
      .setPosition(Math.min(app.x + app.w - 74, arrowX + 54), waterTopY - arrowLen - 14)
      .setVisible(true);
  }

  private drawRippleScenario(app: StageBounds): void {
    const m = this.sim.metrics;
    const cx = app.x + app.w * 0.62;
    const cy = app.y + app.h * 0.54;
    const maxPxR = Math.min(app.w * 0.28, app.h * 0.41, 155);

    this.drawIntakePipeAndPump(app, cx - maxPxR - 6, cy);

    // Outer circular glass observation basin
    this.gfx.fillStyle(0x071a30, 0.72);
    this.gfx.fillCircle(cx, cy, maxPxR);
    this.gfx.lineStyle(3, 0x7dd3fc, 0.88);
    this.gfx.strokeCircle(cx, cy, maxPxR);

    // Polar grid rings
    this.gfx.lineStyle(1, 0x38bdf8, 0.18);
    for (let frac = 0.25; frac < 1; frac += 0.25) {
      this.gfx.strokeCircle(cx, cy, maxPxR * frac);
    }

    // Active expanding ripple area A = πr²
    const curR = Math.max(12, (m.primaryVal / RIPPLE_MAX_R) * maxPxR);
    this.gfx.fillStyle(0x0ea5e9, 0.32);
    this.gfx.fillCircle(cx, cy, curR);

    // Concentric secondary wave trails
    for (let k = 1; k <= 3; k++) {
      const tr = curR - k * 16;
      if (tr > 6) {
        this.gfx.lineStyle(2, 0x67e8f9, 0.45 / k);
        this.gfx.strokeCircle(cx, cy, tr);
      }
    }

    // Leading ripple wavefront
    this.gfx.lineStyle(3.5, 0x67e8f9, 0.98);
    this.gfx.strokeCircle(cx, cy, curR);

    // Radius vector & outward arrow
    this.overlayGfx.lineStyle(2.5, 0x34d399, 0.95);
    this.overlayGfx.beginPath();
    this.overlayGfx.moveTo(cx, cy);
    this.overlayGfx.lineTo(cx + curR, cy);
    this.overlayGfx.strokePath();
    this.overlayGfx.fillStyle(0x34d399, 1);
    this.overlayGfx.fillCircle(cx, cy, 4);

    this.dimLabels.const
      .setText('Circular Basin  |  A = πr²')
      .setPosition(cx, cy - maxPxR - 18)
      .setVisible(true);
    this.dimLabels.primary
      .setText(`r = ${m.primaryVal.toFixed(2)} m`)
      .setPosition(cx + curR * 0.5, cy - 16)
      .setVisible(true);
    this.dimLabels.secondary
      .setText(`A = ${m.secondaryVal.toFixed(1)} m²`)
      .setPosition(cx, cy + 20)
      .setVisible(true);
    this.dimLabels.rateVec
      .setText(`dA/dt = ${m.outputRate.toFixed(1)} m²/s`)
      .setPosition(cx, cy + maxPxR - 20)
      .setVisible(true);
  }

  private drawLadderScenario(app: StageBounds): void {
    const m = this.sim.metrics;
    const originX = app.x + app.w * 0.44;
    const floorY = app.y + app.h * 0.84;
    const scalePx = Math.min((app.w * 0.46) / LADDER_LENGTH, (app.h * 0.68) / LADDER_LENGTH);

    // Hydraulic actuator pipe feeding base rail
    this.drawIntakePipeAndPump(app, originX - 10, floorY - 12);

    const wallH = LADDER_LENGTH * scalePx + 14;
    const floorW = LADDER_LENGTH * scalePx + 24;

    // Brushed steel wall & floor rails
    this.gfx.fillStyle(0x1e293b, 0.9);
    this.gfx.fillRect(originX - 14, floorY - wallH, 14, wallH + 14);
    this.gfx.fillRect(originX - 14, floorY, floorW + 14, 14);
    this.gfx.lineStyle(2, 0x64748b, 0.85);
    this.gfx.strokeRect(originX - 14, floorY - wallH, 14, wallH + 14);
    this.gfx.strokeRect(originX - 14, floorY, floorW + 14, 14);

    // Ladder endpoints
    const baseX = originX + m.primaryVal * scalePx;
    const topY = floorY - m.secondaryVal * scalePx;

    // Glowing hydraulic piston rod pushing base along floor
    this.gfx.lineStyle(6, 0x0ea5e9, 0.75);
    this.gfx.beginPath();
    this.gfx.moveTo(originX, floorY - 6);
    this.gfx.lineTo(baseX, floorY - 6);
    this.gfx.strokePath();

    // Ladder beam (L = 10m)
    this.gfx.lineStyle(8, 0x38bdf8, 0.35);
    this.gfx.beginPath();
    this.gfx.moveTo(originX + 4, topY);
    this.gfx.lineTo(baseX, floorY - 4);
    this.gfx.strokePath();

    this.gfx.lineStyle(4, 0xe0f2fe, 0.95);
    this.gfx.beginPath();
    this.gfx.moveTo(originX + 4, topY);
    this.gfx.lineTo(baseX, floorY - 4);
    this.gfx.strokePath();

    // Articulated roller joints
    this.overlayGfx.fillStyle(0xf59e0b, 1);
    this.overlayGfx.fillCircle(originX + 4, topY, 6);
    this.overlayGfx.fillCircle(baseX, floorY - 4, 6);

    // Downward dy/dt velocity arrow at top joint
    const arrowLen = Math.min(76, Math.max(12, Math.abs(m.outputRate) * 20));
    this.overlayGfx.lineStyle(3.5, 0x34d399, 0.95);
    this.overlayGfx.beginPath();
    this.overlayGfx.moveTo(originX + 20, topY);
    this.overlayGfx.lineTo(originX + 20, topY + arrowLen);
    this.overlayGfx.strokePath();
    this.overlayGfx.fillStyle(0x34d399, 1);
    this.overlayGfx.fillTriangle(
      originX + 20,
      topY + arrowLen + 8,
      originX + 14,
      topY + arrowLen - 2,
      originX + 26,
      topY + arrowLen - 2
    );

    this.dimLabels.const
      .setText('L = 10.0 m')
      .setPosition((originX + baseX) * 0.5 + 24, (topY + floorY) * 0.5 - 14)
      .setVisible(true);
    this.dimLabels.primary
      .setText(`x = ${m.primaryVal.toFixed(2)} m`)
      .setPosition((originX + baseX) * 0.5, floorY + 24)
      .setVisible(true);
    this.dimLabels.secondary
      .setText(`y = ${m.secondaryVal.toFixed(2)} m`)
      .setPosition(originX - 54, (topY + floorY) * 0.5)
      .setVisible(true);
    this.dimLabels.rateVec
      .setText(`dy/dt = ${m.outputRate.toFixed(2)} m/s`)
      .setPosition(originX + 86, topY + arrowLen * 0.5)
      .setVisible(true);
  }

  private drawGaugeDeck(area: StageBounds): void {
    const m = this.sim.metrics;
    const def = SCENARIOS[this.sim.scenario];

    // Deck background panel
    this.gfx.fillStyle(0x061224, 0.78);
    this.gfx.fillRoundedRect(area.x, area.y, area.w, area.h, 12);
    this.gfx.lineStyle(1.5, 0x38bdf8, 0.28);
    this.gfx.strokeRoundedRect(area.x, area.y, area.w, area.h, 12);

    const showSparkline = area.w >= 540;
    const sparkW = showSparkline ? Math.min(200, area.w * 0.27) : 0;
    const gaugesW = area.w - sparkW - (showSparkline ? 14 : 0);
    const colW = gaugesW / 3;
    const cy = area.y + area.h * 0.54;
    const dialR = Math.min(colW * 0.34, area.h * 0.36, 46);

    const pNorm = Math.max(0, Math.min(1, this.sim.pressure / 100));
    const isCritical = this.sim.clogActive || pNorm > 0.72;
    const pulse = 0.5 + 0.5 * Math.sin(this.sim.elapsed * 16);

    const gauges = [
      {
        title: `INPUT ${m.inputRateLabel}`,
        valText: m.inputRate.toFixed(1),
        unit: m.inputRateUnit,
        norm: m.inputRate / Math.max(0.1, def.maxInputRate),
        color: 0xf59e0b,
        textColor: '#fbbf24',
        danger: false,
      },
      {
        title: `LIVE ${m.outputRateLabel}`,
        valText: m.outputRate.toFixed(2),
        unit: m.outputRateUnit,
        norm: Math.min(1, Math.abs(m.outputRate) / def.maxOutputGauge),
        color: 0x22d3ee,
        textColor: '#67e8f9',
        danger: false,
      },
      {
        title: this.sim.clogActive ? 'CLOG PRESSURE!' : 'PIPE PRESSURE',
        valText: `${Math.round(this.sim.pressure)}%`,
        unit: this.sim.clogActive ? 'CRITICAL' : 'NOMINAL',
        norm: pNorm,
        color: isCritical ? 0xef4444 : pNorm > 0.5 ? 0xf59e0b : 0x10b981,
        textColor: isCritical ? (pulse > 0.5 ? '#fecaca' : '#ef4444') : '#34d399',
        danger: isCritical,
      },
    ];

    gauges.forEach((g, idx) => {
      const gx = area.x + colW * (idx + 0.5);
      if (idx === 2) {
        this.pressureGaugePos = { x: gx, y: cy };
      }

      // Danger pulsing glow plate behind pressure gauge
      if (g.danger) {
        this.gfx.fillStyle(0xef4444, 0.16 + pulse * 0.22);
        this.gfx.fillRoundedRect(gx - colW * 0.45, area.y + 6, colW * 0.9, area.h - 12, 10);
        this.gfx.lineStyle(2, 0xf87171, 0.55 + pulse * 0.4);
        this.gfx.strokeRoundedRect(gx - colW * 0.45, area.y + 6, colW * 0.9, area.h - 12, 10);
      }

      // Arc track (210 deg to -30 deg)
      const startDeg = 145;
      const endDeg = 395;
      const sweepRad = Phaser.Math.DegToRad(endDeg - startDeg);
      const startRad = Phaser.Math.DegToRad(startDeg);

      this.gfx.lineStyle(6, 0x162b47, 0.95);
      this.gfx.beginPath();
      this.gfx.arc(gx, cy + 4, dialR, startRad, startRad + sweepRad, false);
      this.gfx.strokePath();

      // Active filled arc
      const clamped = Math.max(0.01, Math.min(1, g.norm));
      this.gfx.lineStyle(6, g.color, 0.95);
      this.gfx.beginPath();
      this.gfx.arc(gx, cy + 4, dialR, startRad, startRad + sweepRad * clamped, false);
      this.gfx.strokePath();

      // Needle
      const needleAng = startRad + sweepRad * clamped;
      this.overlayGfx.lineStyle(2.5, 0xffffff, 0.92);
      this.overlayGfx.beginPath();
      this.overlayGfx.moveTo(gx, cy + 4);
      this.overlayGfx.lineTo(
        gx + Math.cos(needleAng) * (dialR - 5),
        cy + 4 + Math.sin(needleAng) * (dialR - 5)
      );
      this.overlayGfx.strokePath();

      const t = this.gaugeTexts[idx];
      t.title
        .setText(g.title)
        .setColor(g.danger ? '#fca5a5' : '#94c5e8')
        .setPosition(gx, area.y + 16);
      t.value
        .setText(g.valText)
        .setColor(g.textColor)
        .setFontSize(area.h < 110 ? '14px' : '18px')
        .setPosition(gx, cy + 20);
      t.unit
        .setText(g.unit)
        .setColor(g.danger ? '#f87171' : '#7aa5c4')
        .setPosition(gx, area.y + area.h - 13);
    });

    // Live derivative trend sparkline on right of gauge deck
    if (showSparkline) {
      const sx = area.x + gaugesW + 6;
      const sy = area.y + 26;
      const sw = sparkW - 14;
      const sh = area.h - 38;

      this.gfx.fillStyle(0x040d1a, 0.85);
      this.gfx.fillRoundedRect(sx, sy, sw, sh, 8);
      this.gfx.lineStyle(1, 0x38bdf8, 0.3);
      this.gfx.strokeRoundedRect(sx, sy, sw, sh, 8);

      this.dimLabels.sparklineTitle
        .setText(`${m.outputRateLabel} TREND`)
        .setPosition(sx + sw / 2, area.y + 14)
        .setVisible(true);

      const hist = this.sim.rateHistory;
      if (hist.length > 1) {
        const maxVal = Math.max(def.maxOutputGauge * 0.5, ...hist);
        this.overlayGfx.lineStyle(2.2, 0x22d3ee, 0.95);
        this.overlayGfx.beginPath();
        hist.forEach((v, i) => {
          const px = sx + 6 + (i / (hist.length - 1)) * (sw - 12);
          const py = sy + sh - 6 - (Math.min(maxVal, v) / maxVal) * (sh - 12);
          if (i === 0) this.overlayGfx.moveTo(px, py);
          else this.overlayGfx.lineTo(px, py);
        });
        this.overlayGfx.strokePath();
      }
    } else {
      this.dimLabels.sparklineTitle.setVisible(false);
    }
  }
}
