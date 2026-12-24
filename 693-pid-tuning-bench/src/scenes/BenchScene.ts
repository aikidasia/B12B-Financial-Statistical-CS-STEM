import Phaser from 'phaser';
import EventEmitter from 'eventemitter3';
import { PidSimulation, clamp } from '../pid';
import { TRACKS } from '../tracks';
import { LabAudio } from '../audio';
import { PidGains, ScreenState, SimMetrics, WaveStatus } from '../types';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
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

const COLOR_RED = 0xff2a55;
const COLOR_AMBER = 0xffb020;
const COLOR_CYAN = 0x00f5a0;
const COLOR_LINE = 0x38e8ff;
const COLOR_SLICK = 0x4dd2ff;

function statusColor(status: WaveStatus): number {
  if (status === 'oscillating') return COLOR_RED;
  if (status === 'settled') return COLOR_CYAN;
  return COLOR_AMBER;
}

export class BenchScene extends Phaser.Scene {
  public sim!: PidSimulation;
  public bus!: EventEmitter;
  public audio!: LabAudio;

  public screen: ScreenState = 'title';
  public trackIndex = 0;
  public paused = false;
  public fineMode = false;
  public totalScore = 0;

  private floorTile!: Phaser.GameObjects.TileSprite;
  private floorTintOverlay!: Phaser.GameObjects.Rectangle;
  private trackGfx!: Phaser.GameObjects.Graphics;
  private fxGfx!: Phaser.GameObjects.Graphics;
  private scopeGfx!: Phaser.GameObjects.Graphics;
  private robotShadow!: Phaser.GameObjects.Ellipse;
  private robotSprite!: Phaser.GameObjects.Image;

  private scopeTitleText!: Phaser.GameObjects.Text;
  private scopeStatusText!: Phaser.GameObjects.Text;
  private scopeErrText!: Phaser.GameObjects.Text;
  private scopeOvText!: Phaser.GameObjects.Text;
  private scopePidLabels: Phaser.GameObjects.Text[] = [];
  private trackTagText!: Phaser.GameObjects.Text;
  private slickWarnText!: Phaser.GameObjects.Text;

  private trackRect: Rect = { x: 0, y: 54, w: 1280, h: 320 };
  private scopeRect: Rect = { x: 16, y: 386, w: 1248, h: 175 };
  private sideBySide = false;
  private trackScaleY = 1;

  private sparks: Spark[] = [];
  private uiEmitAccum = 0;
  private windPhase = 0;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super({ key: 'BenchScene' });
  }

  init(data?: { bus?: EventEmitter; audio?: LabAudio; trackIndex?: number; totalScore?: number }): void {
    if (data?.bus) this.bus = data.bus;
    if (data?.audio) this.audio = data.audio;
    if (typeof data?.trackIndex === 'number') {
      this.trackIndex = clamp(Math.floor(data.trackIndex), 0, TRACKS.length - 1);
    }
    if (typeof data?.totalScore === 'number') {
      this.totalScore = data.totalScore;
    }
    this.paused = false;
    this.sparks = [];
    this.uiEmitAccum = 0;
    this.windPhase = 0;
  }

  preload(): void {
    if (!this.textures.exists('lab_floor')) {
      this.load.image('lab_floor', 'assets/backgrounds/lab_floor_tile.png');
    }
    if (!this.textures.exists('delivery_robot')) {
      this.load.image('delivery_robot', 'assets/sprites/delivery_robot.png');
    }
  }

  create(): void {
    if (!this.bus) this.bus = new EventEmitter();
    if (!this.audio) this.audio = new LabAudio();

    this.sim = new PidSimulation(TRACKS[this.trackIndex]);

    // Repeating lab floor tile
    this.floorTile = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'lab_floor');
    this.floorTile.setOrigin(0, 0);
    this.floorTile.setTint(0x6e85a0);
    this.floorTile.setDepth(0);

    // Subtle dark blueprint wash over floor so neon lines pop
    this.floorTintOverlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x060c16, 0.52);
    this.floorTintOverlay.setOrigin(0, 0);
    this.floorTintOverlay.setDepth(1);

    // Track vector graphics (centerline, tolerance band, wind, slick zones, path trail)
    this.trackGfx = this.add.graphics().setDepth(2);

    // Robot shadow & sprite
    this.robotShadow = this.add.ellipse(0, 0, 74, 46, 0x000000, 0.45).setDepth(3);
    this.robotSprite = this.add.image(0, 0, 'delivery_robot').setOrigin(0.5, 0.5).setDepth(4);

    // Thruster / spark effects above robot
    this.fxGfx = this.add.graphics().setDepth(5);

    // Oscilloscope graphics panel
    this.scopeGfx = this.add.graphics().setDepth(10);

    const monoStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: '"Space Mono", monospace',
      fontSize: '12px',
      color: '#93c5fd',
    };

    this.trackTagText = this.add
      .text(0, 0, '', {
        fontFamily: '"Space Mono", monospace',
        fontSize: '11px',
        color: '#67e8f9',
        backgroundColor: 'rgba(6, 13, 24, 0.72)',
        padding: { x: 6, y: 3 },
      })
      .setDepth(12);

    this.slickWarnText = this.add
      .text(0, 0, 'LOW FRICTION', {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#7dd3fc',
        backgroundColor: 'rgba(8, 30, 54, 0.85)',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5, 0)
      .setDepth(12)
      .setVisible(false);

    this.scopeTitleText = this.add
      .text(0, 0, 'LIVE ERROR OSCILLOSCOPE', {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#cbd5e1',
      })
      .setDepth(12);

    this.scopeStatusText = this.add
      .text(0, 0, 'OSCILLATING', {
        fontFamily: '"Space Mono", monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ff2a55',
      })
      .setOrigin(1, 0)
      .setDepth(12);

    this.scopeErrText = this.add.text(0, 0, 'ERR: 0.0', monoStyle).setDepth(12);
    this.scopeOvText = this.add.text(0, 0, 'OVS: 0%', monoStyle).setDepth(12);

    this.scopePidLabels = ['P', 'I', 'D'].map((label, idx) =>
      this.add
        .text(0, 0, label, {
          fontFamily: '"Space Mono", monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: idx === 0 ? '#22d3ee' : idx === 1 ? '#f59e0b' : '#a78bfa',
        })
        .setOrigin(0.5, 0)
        .setDepth(12)
    );

    this.updateLayout(this.scale.width, this.scale.height);

    this.resizeHandler = (gameSize: Phaser.Structs.Size) => {
      this.updateLayout(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', this.resizeHandler);

    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = undefined;
      }
      this.audio.updateMotorHum(0, 0, 0, false);
    });

    // Seed a short warm-up on the title screen so the live waveform is already pulsing
    for (let i = 0; i < 65; i++) {
      this.sim.step(1 / 60, false);
    }

    this.bus.emit('scene:ready');
    this.emitMetrics();
  }

  public updateLayout(w: number, h: number): void {
    const safeW = Math.max(320, w);
    const safeH = Math.max(260, h);

    const isShortLandscape = safeH < 500 && safeW >= 580;
    this.sideBySide = isShortLandscape;

    const topBarH = isShortLandscape ? 42 : 54;
    const bottomBarH = isShortLandscape ? 104 : safeW < 640 ? 182 : 144;
    const pad = isShortLandscape ? 8 : 14;
    const availH = Math.max(120, safeH - topBarH - bottomBarH - pad * 2);

    if (isShortLandscape) {
      const gap = 10;
      const trackW = Math.floor((safeW - pad * 2 - gap) * 0.58);
      const scopeW = safeW - pad * 2 - gap - trackW;
      this.trackRect = { x: pad, y: topBarH + pad * 0.5, w: trackW, h: availH };
      this.scopeRect = { x: pad + trackW + gap, y: topBarH + pad * 0.5, w: scopeW, h: availH };
    } else {
      const gap = 10;
      const trackH = Math.floor(availH * 0.58);
      const scopeH = Math.max(100, availH - trackH - gap);
      this.trackRect = { x: pad, y: topBarH + pad * 0.5, w: safeW - pad * 2, h: trackH };
      this.scopeRect = { x: pad, y: this.trackRect.y + trackH + gap, w: safeW - pad * 2, h: scopeH };
    }

    // Track Y scale maps world [-115, +115] into trackRect height with comfortable rail padding
    this.trackScaleY = clamp((this.trackRect.h - 32) / 235, 0.45, 1.35);

    this.floorTile.setPosition(this.trackRect.x, this.trackRect.y);
    this.floorTile.setSize(this.trackRect.w, this.trackRect.h);
    this.floorTile.setTileScale(0.45, 0.45);

    this.floorTintOverlay.setPosition(this.trackRect.x, this.trackRect.y);
    this.floorTintOverlay.setSize(this.trackRect.w, this.trackRect.h);

    const robotScale = clamp(this.trackScaleY * 0.31, 0.17, 0.34);
    this.robotSprite.setScale(robotScale);
    this.robotShadow.setScale(robotScale * 2.75, robotScale * 2.55);

    // Position static HUD labels
    this.trackTagText.setPosition(this.trackRect.x + 10, this.trackRect.y + 8);
    this.slickWarnText.setPosition(this.trackRect.x + this.trackRect.w * 0.5, this.trackRect.y + 8);

    const sr = this.scopeRect;
    this.scopeTitleText.setPosition(sr.x + 12, sr.y + 8);
    this.scopeTitleText.setFontSize(isShortLandscape ? '11px' : '13px');
    this.scopeStatusText.setPosition(sr.x + sr.w - 12, sr.y + 9);
    this.scopeErrText.setPosition(sr.x + 12, sr.y + sr.h - 20);
    this.scopeOvText.setPosition(sr.x + (isShortLandscape ? 118 : 140), sr.y + sr.h - 20);

    const meterAreaW = isShortLandscape ? 64 : 88;
    const meterStartX = sr.x + sr.w - meterAreaW + 8;
    const barSpacing = (meterAreaW - 16) / 3;
    this.scopePidLabels.forEach((lbl, idx) => {
      lbl.setPosition(meterStartX + idx * barSpacing + barSpacing * 0.5, sr.y + sr.h - 20);
    });
  }

  public startGame(): void {
    this.audio.unlockAndStartBgm();
    this.screen = 'playing';
    this.paused = false;
    this.selectTrack(this.trackIndex, false);
    this.bus.emit('screen:change', this.screen);
  }

  public selectTrack(index: number, playSfx = true): void {
    this.trackIndex = clamp(index, 0, TRACKS.length - 1);
    const cfg = TRACKS[this.trackIndex];
    this.sim.setTrack(cfg);
    this.sparks = [];
    if (this.screen === 'cleared') {
      this.screen = 'playing';
      this.bus.emit('screen:change', this.screen);
    }
    if (playSfx) this.audio.playReset();
    this.bus.emit('track:change', this.trackIndex, this.sim.gains);
    this.emitMetrics();
  }

  public resetTrack(keepGains = true): void {
    const prevGains = { ...this.sim.gains };
    this.sim.reset();
    if (keepGains) {
      this.sim.setGains(prevGains);
    } else {
      this.sim.setGains(TRACKS[this.trackIndex].initialGains);
    }
    this.sparks = [];
    if (this.screen === 'cleared') {
      this.screen = 'playing';
      this.bus.emit('screen:change', this.screen);
    }
    this.audio.playReset();
    this.bus.emit('gains:sync', { ...this.sim.gains });
    this.emitMetrics();
  }

  public setGains(partial: Partial<PidGains>): void {
    this.sim.setGains(partial);
    this.bus.emit('gains:sync', { ...this.sim.gains });
  }

  public stepSimulation(dtSeconds: number): void {
    const canWin = this.screen === 'playing';
    const ev = this.sim.step(dtSeconds, canWin);

    if (this.screen === 'playing') {
      if (ev.enteredSlick) {
        this.audio.playSlip();
      }
      if (ev.oscAlert) {
        this.audio.playOscWarn();
      }
      if (ev.justPassed) {
        const grade = this.sim.computeGrade();
        const pts = grade === 'S' ? 1000 : grade === 'A' ? 750 : 500;
        this.totalScore += pts;
        this.screen = 'cleared';
        this.audio.playSettled();
        this.bus.emit('track:cleared', {
          trackIndex: this.trackIndex,
          grade,
          scoreAwarded: pts,
          totalScore: this.totalScore,
          metrics: this.sim.getMetrics(),
          gains: { ...this.sim.gains },
        });
        this.bus.emit('screen:change', this.screen);
      }
    }

    this.windPhase += dtSeconds * 95;
    this.updateSparks(dtSeconds);
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);

    if (!this.paused) {
      this.stepSimulation(dt);
    }

    const metrics = this.sim.getMetrics();
    this.audio.updateMotorHum(
      Math.abs(metrics.error),
      Math.abs(metrics.vy),
      metrics.oscEnergy,
      !this.paused && this.screen === 'playing'
    );

    this.renderTrack(metrics);
    this.renderOscilloscope(metrics);

    this.uiEmitAccum += dt;
    if (this.uiEmitAccum >= 0.05) {
      this.uiEmitAccum = 0;
      this.emitMetrics();
    }
  }

  private emitMetrics(): void {
    this.bus.emit('sim:metrics', this.sim.getMetrics(), this.trackIndex);
  }

  private updateSparks(dt: number): void {
    const m = this.sim.getMetrics();
    if (m.onSlick && Math.abs(m.vy) > 45 && this.sparks.length < 28) {
      const robotScreen = this.worldToTrackScreen(m.x, m.y);
      this.sparks.push({
        x: robotScreen.x - 14 + (Math.random() - 0.5) * 14,
        y: robotScreen.y + (Math.random() - 0.5) * 20,
        vx: -110 - Math.random() * 80,
        vy: -m.vy * 0.25 + (Math.random() - 0.5) * 50,
        life: 0.32,
        maxLife: 0.32,
        color: 0x7dd3fc,
      });
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) {
        this.sparks.splice(i, 1);
      }
    }
  }

  private worldToTrackScreen(wx: number, wy: number): { x: number; y: number } {
    const tr = this.trackRect;
    const robotAnchorX = tr.x + tr.w * 0.36;
    const scaleX = this.sideBySide ? 0.58 : 0.78;
    return {
      x: robotAnchorX + (wx - this.sim.x) * scaleX,
      y: tr.y + tr.h * 0.5 + wy * this.trackScaleY,
    };
  }

  private renderTrack(m: SimMetrics): void {
    const tr = this.trackRect;
    const cfg = this.sim.track;
    const scaleX = this.sideBySide ? 0.58 : 0.78;
    const robotAnchorX = tr.x + tr.w * 0.36;
    const minWorldX = this.sim.x - (robotAnchorX - tr.x) / scaleX - 40;
    const maxWorldX = this.sim.x + (tr.x + tr.w - robotAnchorX) / scaleX + 40;

    // Scroll floor tile horizontally
    this.floorTile.tilePositionX = this.sim.x * scaleX * 2.2;

    const g = this.trackGfx;
    g.clear();

    // Outer lab track frame & rails
    g.lineStyle(2, 0x1e3a5f, 0.95);
    g.strokeRect(tr.x, tr.y, tr.w, tr.h);

    // Distance ruler grid lines every 120 world units
    const firstTick = Math.floor(minWorldX / 120) * 120;
    g.lineStyle(1, 0x1e3a5f, 0.35);
    for (let wx = firstTick; wx <= maxWorldX; wx += 120) {
      const sx = robotAnchorX + (wx - this.sim.x) * scaleX;
      if (sx < tr.x + 2 || sx > tr.x + tr.w - 2) continue;
      g.lineBetween(sx, tr.y + 2, sx, tr.y + tr.h - 2);
    }

    // Center reference line (y = 0)
    const midY = tr.y + tr.h * 0.5;
    g.lineStyle(1, 0x334155, 0.45);
    g.lineBetween(tr.x + 2, midY, tr.x + tr.w - 2, midY);

    // Low-friction slick zones
    const slickZones = cfg.getSlickZones(minWorldX, maxWorldX);
    for (const z of slickZones) {
      const sx1 = clamp(robotAnchorX + (z.startX - this.sim.x) * scaleX, tr.x + 2, tr.x + tr.w - 2);
      const sx2 = clamp(robotAnchorX + (z.endX - this.sim.x) * scaleX, tr.x + 2, tr.x + tr.w - 2);
      const zw = sx2 - sx1;
      if (zw <= 2) continue;

      g.fillStyle(COLOR_SLICK, 0.14);
      g.fillRect(sx1, tr.y + 4, zw, tr.h - 8);

      // Diagonal frost sheen stripes
      g.lineStyle(2, 0x7dd3fc, 0.25);
      for (let d = -tr.h; d < zw + tr.h; d += 22) {
        const lx1 = clamp(sx1 + d, sx1, sx2);
        const lx2 = clamp(sx1 + d + 28, sx1, sx2);
        if (lx2 > lx1) {
          g.lineBetween(lx1, tr.y + 6, lx2, tr.y + tr.h - 6);
        }
      }
      g.lineStyle(2, 0x38bdf8, 0.72);
      g.lineBetween(sx1, tr.y + 4, sx1, tr.y + tr.h - 4);
      g.lineBetween(sx2, tr.y + 4, sx2, tr.y + tr.h - 4);
    }

    // Crosswind animated chevrons (Track 2 & 4)
    if (cfg.hasWind) {
      g.lineStyle(1.5, 0xf59e0b, 0.28);
      const cols = this.sideBySide ? 6 : 10;
      const colStep = tr.w / cols;
      for (let c = 0; c < cols; c++) {
        const cx = tr.x + colStep * (c + 0.5);
        const yOff = ((this.windPhase + c * 37) % (tr.h - 24)) + tr.y + 12;
        g.lineBetween(cx, yOff - 10, cx, yOff + 8);
        g.lineBetween(cx - 5, yOff + 3, cx, yOff + 9);
        g.lineBetween(cx + 5, yOff + 3, cx, yOff + 9);
      }
    }

    // Target Tolerance Band & Centerline
    const sampleStep = 10;
    const tolH = cfg.tolerancePx * this.trackScaleY;
    const pts: { sx: number; sy: number }[] = [];

    for (let sx = tr.x + 2; sx <= tr.x + tr.w - 2; sx += sampleStep) {
      const wx = this.sim.x + (sx - robotAnchorX) / scaleX;
      const ty = cfg.targetYAt(wx);
      pts.push({ sx, sy: midY + ty * this.trackScaleY });
    }

    if (pts.length > 1) {
      // Translucent tolerance band polygon
      g.fillStyle(COLOR_LINE, 0.11);
      g.beginPath();
      g.moveTo(pts[0].sx, pts[0].sy - tolH);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].sx, pts[i].sy - tolH);
      for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i].sx, pts[i].sy + tolH);
      g.closePath();
      g.fillPath();

      // Outer glow of target centerline
      g.lineStyle(6, COLOR_LINE, 0.22);
      g.beginPath();
      g.moveTo(pts[0].sx, pts[0].sy);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].sx, pts[i].sy);
      g.strokePath();

      // Core target centerline
      g.lineStyle(2, 0x7ef9ff, 0.92);
      g.beginPath();
      g.moveTo(pts[0].sx, pts[0].sy);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].sx, pts[i].sy);
      g.strokePath();
    }

    // Real-time Robot Path Trail (color-coded by error status)
    const path = this.sim.pathPoints;
    if (path.length > 1) {
      for (let i = 1; i < path.length; i++) {
        const p0 = path[i - 1];
        const p1 = path[i];
        const s0 = this.worldToTrackScreen(p0.x, p0.y);
        const s1 = this.worldToTrackScreen(p1.x, p1.y);
        if (s1.x < tr.x + 2 || s0.x > tr.x + tr.w - 2) continue;

        const col = statusColor(p1.status);
        const ageAlpha = clamp(i / path.length, 0.2, 1.0);
        g.lineStyle(5, col, 0.24 * ageAlpha);
        g.lineBetween(s0.x, s0.y, s1.x, s1.y);
        g.lineStyle(2.2, col, 0.92 * ageAlpha);
        g.lineBetween(s0.x, s0.y, s1.x, s1.y);
      }
    }

    // Position Robot Sprite & Shadow
    const rPos = this.worldToTrackScreen(m.x, m.y);
    this.robotSprite.setPosition(rPos.x, rPos.y);
    this.robotSprite.setRotation(m.angle);
    this.robotShadow.setPosition(rPos.x + 3, rPos.y + 6);
    this.robotShadow.setRotation(m.angle);

    // Steering thruster / LED glow & error vector indicator on fxGfx
    const fx = this.fxGfx;
    fx.clear();

    // Vertical error tether line from robot to target centerline
    const targetScreenY = midY + m.targetY * this.trackScaleY;
    const stCol = statusColor(m.status);
    if (Math.abs(targetScreenY - rPos.y) > 3) {
      fx.lineStyle(1.5, stCol, 0.7);
      fx.lineBetween(rPos.x, rPos.y, rPos.x, targetScreenY);
      fx.fillStyle(stCol, 0.95);
      fx.fillCircle(rPos.x, targetScreenY, 3.5);
    }

    // Side correction thruster glow proportional to PID control output
    const thrustNorm = clamp(m.uTotal / 700, -1, 1);
    if (Math.abs(thrustNorm) > 0.08) {
      const side = thrustNorm > 0 ? -1 : 1; // fire opposite thruster to push toward target
      const len = 8 + Math.abs(thrustNorm) * 20;
      const perpX = -Math.sin(m.angle) * side;
      const perpY = Math.cos(m.angle) * side;
      const baseOff = 22 * this.trackScaleY;
      const sx = rPos.x + perpX * baseOff;
      const sy = rPos.y + perpY * baseOff;
      const ex = sx + perpX * len;
      const ey = sy + perpY * len;
      fx.lineStyle(5, stCol, 0.35);
      fx.lineBetween(sx, sy, ex, ey);
      fx.lineStyle(2, 0xffffff, 0.85);
      fx.lineBetween(sx, sy, ex, ey);
    }

    // Slip sparks
    for (const sp of this.sparks) {
      const a = clamp(sp.life / sp.maxLife, 0, 1);
      fx.fillStyle(sp.color, a * 0.9);
      fx.fillCircle(sp.x, sp.y, 2.2 * a + 0.8);
    }

    // Track tag & slick warning badge
    const flags: string[] = [cfg.code];
    if (cfg.hasWind) flags.push('WIND +BIAS');
    if (cfg.hasSlick) flags.push('ICE ZONES');
    this.trackTagText.setText(flags.join(' · '));
    this.slickWarnText.setVisible(m.onSlick);
  }

  private renderOscilloscope(m: SimMetrics): void {
    const sr = this.scopeRect;
    const g = this.scopeGfx;
    g.clear();

    // Panel background
    g.fillStyle(0x060d18, 0.94);
    g.fillRoundedRect(sr.x, sr.y, sr.w, sr.h, 8);

    // Border glows red during wild oscillation!
    const borderCol = m.status === 'oscillating' ? COLOR_RED : m.status === 'settled' ? COLOR_CYAN : 0x1e3a5f;
    const borderAlpha = m.status === 'oscillating' ? 0.85 : m.status === 'settled' ? 0.65 : 0.9;
    g.lineStyle(m.status === 'oscillating' ? 2 : 1.5, borderCol, borderAlpha);
    g.strokeRoundedRect(sr.x, sr.y, sr.w, sr.h, 8);

    const meterAreaW = this.sideBySide ? 64 : 88;
    const plotX = sr.x + 10;
    const plotY = sr.y + 28;
    const plotW = Math.max(80, sr.w - meterAreaW - 18);
    const plotH = Math.max(48, sr.h - 52);
    const plotMidY = plotY + plotH * 0.5;

    // Inner oscilloscope screen well
    g.fillStyle(0x040912, 1);
    g.fillRect(plotX, plotY, plotW, plotH);

    // Blueprint graticule grid
    g.lineStyle(1, 0x162b46, 0.55);
    const cols = 8;
    for (let c = 1; c < cols; c++) {
      const gx = plotX + (plotW * c) / cols;
      g.lineBetween(gx, plotY, gx, plotY + plotH);
    }
    const rows = 4;
    for (let r = 1; r < rows; r++) {
      const gy = plotY + (plotH * r) / rows;
      g.lineBetween(plotX, gy, plotX + plotW, gy);
    }

    // Error scale: ±95px maps to plotH/2
    const maxErrDisplay = 95;
    const errToY = (err: number): number =>
      clamp(plotMidY - (err / maxErrDisplay) * (plotH * 0.46), plotY + 2, plotY + plotH - 2);

    // Tolerance band inside oscilloscope
    const tolPx = this.sim.track.tolerancePx;
    const tolTop = errToY(tolPx);
    const tolBot = errToY(-tolPx);
    g.fillStyle(COLOR_CYAN, 0.09);
    g.fillRect(plotX, tolTop, plotW, tolBot - tolTop);
    g.lineStyle(1, COLOR_CYAN, 0.35);
    g.lineBetween(plotX, tolTop, plotX + plotW, tolTop);
    g.lineBetween(plotX, tolBot, plotX + plotW, tolBot);

    // Zero error centerline
    g.lineStyle(1, 0x38bdf8, 0.55);
    g.lineBetween(plotX, plotMidY, plotX + plotW, plotMidY);

    // Live Error Waveform
    const samples = this.sim.oscSamples;
    if (samples.length > 1) {
      const stepX = plotW / Math.max(1, samples.length - 1);
      for (let i = 1; i < samples.length; i++) {
        const s0 = samples[i - 1];
        const s1 = samples[i];
        const x0 = plotX + (i - 1) * stepX;
        const x1 = plotX + i * stepX;
        const y0 = errToY(s0.error);
        const y1 = errToY(s1.error);

        const col = statusColor(s1.status);
        // Subtle slick marker strip at bottom of scope
        if (s1.onSlick) {
          g.lineStyle(2, COLOR_SLICK, 0.5);
          g.lineBetween(x0, plotY + plotH - 2, x1, plotY + plotH - 2);
        }
        // Wide neon glow
        g.lineStyle(5, col, 0.24);
        g.lineBetween(x0, y0, x1, y1);
        // Crisp bright core
        g.lineStyle(2, col, 0.96);
        g.lineBetween(x0, y0, x1, y1);
      }

      // Live trace dot at right edge
      const last = samples[samples.length - 1];
      const lx = plotX + plotW;
      const ly = errToY(last.error);
      const lCol = statusColor(last.status);
      g.fillStyle(lCol, 0.35);
      g.fillCircle(lx, ly, 6);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(lx, ly, 2.5);
    }

    g.lineStyle(1, 0x1e3a5f, 0.85);
    g.strokeRect(plotX, plotY, plotW, plotH);

    // Right-side Live P / I / D Output Effort Bars
    const meterX = sr.x + sr.w - meterAreaW + 8;
    const barW = Math.max(10, Math.floor((meterAreaW - 24) / 3));
    const barSpacing = (meterAreaW - 16) / 3;
    const barMidY = plotY + plotH * 0.5;
    const barHalfH = plotH * 0.44;
    const terms = [
      { val: m.uP, col: 0x22d3ee },
      { val: m.uI, col: 0xf59e0b },
      { val: m.uD, col: 0xa78bfa },
    ];

    // Zero center tick for PID bars
    g.lineStyle(1, 0x334155, 0.7);
    g.lineBetween(meterX - 2, barMidY, sr.x + sr.w - 8, barMidY);

    terms.forEach((t, idx) => {
      const bx = meterX + idx * barSpacing + (barSpacing - barW) * 0.5;
      g.fillStyle(0x0b1628, 0.9);
      g.fillRect(bx, plotY, barW, plotH);
      const norm = clamp(t.val / 750, -1, 1);
      const bh = Math.abs(norm) * barHalfH;
      if (bh > 1) {
        g.fillStyle(t.col, 0.85);
        if (norm >= 0) {
          g.fillRect(bx + 1, barMidY - bh, barW - 2, bh);
        } else {
          g.fillRect(bx + 1, barMidY, barW - 2, bh);
        }
      }
      g.lineStyle(1, 0x1e3a5f, 0.7);
      g.strokeRect(bx, plotY, barW, plotH);
    });

    // Update crisp scope telemetry text
    if (m.status === 'oscillating') {
      this.scopeStatusText.setText('● OSCILLATING').setColor('#ff2a55');
    } else if (m.status === 'settled') {
      this.scopeStatusText.setText('● SETTLED').setColor('#00f5a0');
    } else {
      this.scopeStatusText.setText('● SETTLING').setColor('#ffb020');
    }

    const errSign = m.error >= 0 ? '+' : '';
    this.scopeErrText.setText(`ERR: ${errSign}${m.error.toFixed(1)}mm`);
    this.scopeOvText.setText(`OVS: ${Math.round(m.peakOvershootPct)}%`);
  }
}
