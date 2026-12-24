import {
  MAX_RADAR_R,
  evalPolarR,
  polarToRect,
} from './polarMath';
import type { PolarSimulation } from './simulation';
import type { PointerTelemetry } from './types';

const RADIAN_LABELS: { deg: number; label: string }[] = [
  { deg: 0, label: '0° / 0' },
  { deg: 30, label: '30°' },
  { deg: 60, label: '60°' },
  { deg: 90, label: '90° / π/2' },
  { deg: 120, label: '120°' },
  { deg: 150, label: '150°' },
  { deg: 180, label: '180° / π' },
  { deg: 210, label: '210°' },
  { deg: 240, label: '240°' },
  { deg: 270, label: '270° / 3π/2' },
  { deg: 300, label: '300°' },
  { deg: 330, label: '330°' },
];

export class RadarRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 600;
  private height = 600;
  private cx = 300;
  private cy = 300;
  private radiusPx = 240;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D Canvas context unavailable');
    this.ctx = ctx;
  }

  resize(cssWidth: number, cssHeight: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(200, Math.floor(cssWidth));
    this.height = Math.max(200, Math.floor(cssHeight));
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.cx = this.width * 0.5;
    this.cy = this.height * 0.5;
    const margin = Math.max(38, Math.min(this.width, this.height) * 0.11);
    this.radiusPx = Math.max(80, Math.min(this.width, this.height) * 0.5 - margin);
  }

  /**
   * Converts canvas CSS pixel coordinates into polar world coordinates (r, thetaRad, x, y).
   */
  screenToPolar(clientX: number, clientY: number): { r: number; thetaRad: number; x: number; y: number; inside: boolean } {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const dx = px - this.cx;
    const dy = -(py - this.cy); // Math +Y is up
    const r = (Math.hypot(dx, dy) / this.radiusPx) * MAX_RADAR_R;
    let thetaRad = Math.atan2(dy, dx);
    if (thetaRad < 0) thetaRad += Math.PI * 2;
    return {
      r,
      thetaRad,
      x: (dx / this.radiusPx) * MAX_RADAR_R,
      y: (dy / this.radiusPx) * MAX_RADAR_R,
      inside: r <= MAX_RADAR_R * 1.08,
    };
  }

  private worldToScreen(wx: number, wy: number): { sx: number; sy: number } {
    const scale = this.radiusPx / MAX_RADAR_R;
    return {
      sx: this.cx + wx * scale,
      sy: this.cy - wy * scale,
    };
  }

  render(sim: PolarSimulation, pointer: PointerTelemetry): void {
    const ctx = this.ctx;
    const { width, height, cx, cy, radiusPx } = this;

    // 1. Deep oscilloscope background
    ctx.clearRect(0, 0, width, height);
    const bgGrad = ctx.createRadialGradient(cx, cy, radiusPx * 0.05, cx, cy, Math.max(width, height) * 0.72);
    bgGrad.addColorStop(0, '#072227');
    bgGrad.addColorStop(0.55, '#041419');
    bgGrad.addColorStop(1, '#020a0d');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle circular scope aperture disc
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx + 4, 0, Math.PI * 2);
    const scopeGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radiusPx);
    scopeGrad.addColorStop(0, 'rgba(16, 78, 72, 0.24)');
    scopeGrad.addColorStop(0.75, 'rgba(7, 36, 42, 0.22)');
    scopeGrad.addColorStop(1, 'rgba(3, 18, 22, 0.55)');
    ctx.fillStyle = scopeGrad;
    ctx.fill();
    ctx.strokeStyle = sim.interferenceFlash > 0.1
      ? `rgba(255, 92, 92, ${0.45 + sim.interferenceFlash * 0.45})`
      : 'rgba(56, 242, 255, 0.34)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 2. Polar Grid (concentric rings + radial spokes + degree/radian labels)
    this.drawPolarGrid(sim);

    // 3. Rotating Radar Sweep Arm + Phosphor Fade Cone
    this.drawRadarSweep(sim.sweepAngleRad);

    // 4. Interference Squalls (underneath lobe stroke so overlaps are unmistakable)
    this.drawSqualls(sim);

    // 5. Sculpted Polar Sensitivity Lobe
    this.drawSculptedLobe(sim);

    // 6. Target Signal Beacons
    this.drawTargets(sim);

    // 7. Capture Particles & Floating Data Popups
    this.drawEffects(sim);

    // 8. Pointer Polar Reticle & Live (r, theta) <-> (x, y) Coordinate Tag
    if (pointer.active) {
      this.drawPointerReticle(pointer);
    }

    // 9. Subtle Sector Banner on Radar Top
    if (sim.sectorBannerTimer > 0 && sim.screen === 'playing') {
      this.drawSectorBanner(sim.sectorBannerText, Math.min(1, sim.sectorBannerTimer));
    }

    // 10. Crisp Scope Corner Brackets
    this.drawBezelCorners();
  }

  private drawPolarGrid(sim: PolarSimulation): void {
    const ctx = this.ctx;
    const { cx, cy, radiusPx } = this;
    const compact = radiusPx < 155;

    ctx.save();
    // Concentric range rings r = 1..5
    for (let r = 1; r <= MAX_RADAR_R; r++) {
      const rr = (r / MAX_RADAR_R) * radiusPx;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.strokeStyle = r === MAX_RADAR_R ? 'rgba(52, 245, 168, 0.35)' : 'rgba(52, 245, 168, 0.16)';
      ctx.lineWidth = r === MAX_RADAR_R ? 1.5 : 1;
      if (r < MAX_RADAR_R && r % 2 === 1) {
        ctx.setLineDash([4, 4]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.stroke();

      // Ring radius label cleanly inside each ring along +X axis
      ctx.setLineDash([]);
      ctx.font = `600 ${compact ? 10 : 11}px "SpaceMono", monospace`;
      ctx.fillStyle = 'rgba(116, 255, 214, 0.56)';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`r=${r}`, cx + rr - 5, cy - 3);
    }

    // Angular radial lines every 30 degrees
    ctx.setLineDash([]);
    for (const item of RADIAN_LABELS) {
      const rad = (item.deg * Math.PI) / 180;
      const isAxis = item.deg % 90 === 0;
      const ex = cx + Math.cos(rad) * radiusPx;
      const ey = cy - Math.sin(rad) * radiusPx;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = isAxis ? 'rgba(56, 242, 255, 0.28)' : 'rgba(52, 245, 168, 0.12)';
      ctx.lineWidth = isAxis ? 1.2 : 0.9;
      ctx.stroke();

      // Skip intermediate angle labels on tiny phones so nothing crowds
      if (compact && !isAxis && item.deg % 60 !== 0) continue;

      const labelDist = radiusPx + (compact ? 13 : 16);
      let lx = cx + Math.cos(rad) * labelDist;
      const ly = cy - Math.sin(rad) * labelDist;
      ctx.font = `${isAxis ? '700' : '400'} ${compact ? 10 : 11}px "SpaceMono", monospace`;
      ctx.fillStyle = isAxis ? 'rgba(130, 248, 255, 0.85)' : 'rgba(100, 232, 196, 0.54)';
      ctx.textBaseline = 'middle';
      if (item.deg === 0) {
        ctx.textAlign = 'left';
        lx = cx + radiusPx + 8;
      } else if (item.deg === 180) {
        ctx.textAlign = 'right';
        lx = cx - radiusPx - 8;
      } else {
        ctx.textAlign = 'center';
      }
      ctx.fillText(compact && isAxis ? `${item.deg}°` : item.label, lx, ly);
    }

    // Origin crosshair
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = sim.shieldGlow > 0.1 ? '#34f5a8' : '#38f2ff';
    ctx.fill();
    ctx.restore();
  }

  private drawRadarSweep(sweepAngleRad: number): void {
    const ctx = this.ctx;
    const { cx, cy, radiusPx } = this;

    ctx.save();
    // Phosphor fade wedge trailing behind sweepAngleRad (counter-clockwise math angle)
    const trailArc = 0.95; // ~55 deg
    const steps = 18;
    for (let i = 0; i < steps; i++) {
      const f0 = i / steps;
      const f1 = (i + 1) / steps;
      const a0 = sweepAngleRad - f0 * trailArc;
      const a1 = sweepAngleRad - f1 * trailArc;
      const alpha = (1 - f0) * (1 - f0) * 0.14;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      // Canvas arc angles are clockwise (+Y down), so negate math angles
      ctx.arc(cx, cy, radiusPx, -a0, -a1, false);
      ctx.closePath();
      ctx.fillStyle = `rgba(52, 245, 168, ${alpha.toFixed(4)})`;
      ctx.fill();
    }

    // Leading bright sweep needle
    const sx = cx + Math.cos(sweepAngleRad) * radiusPx;
    const sy = cy - Math.sin(sweepAngleRad) * radiusPx;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(sx, sy);
    ctx.strokeStyle = 'rgba(110, 255, 210, 0.82)';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#34f5a8';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.restore();
  }

  private drawSculptedLobe(sim: PolarSimulation): void {
    const ctx = this.ctx;
    const { cx, cy, radiusPx } = this;
    const scale = radiusPx / MAX_RADAR_R;
    const params = sim.curve;
    const hasOverlap = sim.squalls.some((s) => s.overlapping);

    const samples = 360;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const theta = (i / samples) * Math.PI * 2;
      const r = evalPolarR(theta, params);
      // Standard polar plotting: x = r cos(theta), y = r sin(theta) naturally flips r < 0 to theta + PI!
      const clampedR = Math.max(-MAX_RADAR_R, Math.min(MAX_RADAR_R, r));
      const px = cx + clampedR * Math.cos(theta) * scale;
      const py = cy - clampedR * Math.sin(theta) * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    // Translucent phosphor inner fill
    const fillGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radiusPx * 0.92);
    if (hasOverlap) {
      fillGrad.addColorStop(0, 'rgba(255, 115, 76, 0.24)');
      fillGrad.addColorStop(1, 'rgba(255, 82, 82, 0.14)');
    } else if (sim.shieldGlow > 0.15) {
      fillGrad.addColorStop(0, 'rgba(52, 245, 168, 0.30)');
      fillGrad.addColorStop(1, 'rgba(56, 242, 255, 0.16)');
    } else {
      fillGrad.addColorStop(0, 'rgba(52, 245, 168, 0.22)');
      fillGrad.addColorStop(1, 'rgba(56, 242, 255, 0.12)');
    }
    ctx.fillStyle = fillGrad;
    ctx.fill('evenodd');

    // Outer glowing vector stroke
    ctx.strokeStyle = hasOverlap ? '#ff7a59' : '#38f2ff';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = hasOverlap ? '#ff4d4d' : '#34f5a8';
    ctx.shadowBlur = 14;
    ctx.stroke();

    // Subtle aim axis indicator for theta0
    const aimRad = (params.theta0Deg * Math.PI) / 180;
    const ax = cx + Math.cos(aimRad) * (radiusPx * 0.96);
    const ay = cy - Math.sin(aimRad) * (radiusPx * 0.96);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ax, ay);
    ctx.strokeStyle = 'rgba(56, 242, 255, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Aim handle knob on perimeter
    ctx.beginPath();
    ctx.arc(ax, ay, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#38f2ff';
    ctx.fill();
    ctx.restore();
  }

  private drawSqualls(sim: PolarSimulation): void {
    const ctx = this.ctx;
    const scale = this.radiusPx / MAX_RADAR_R;

    for (const s of sim.squalls) {
      const pos = polarToRect(s.r, s.thetaRad);
      const { sx, sy } = this.worldToScreen(pos.x, pos.y);
      const rPx = s.radius * scale;

      ctx.save();
      // Storm body gradient
      const grad = ctx.createRadialGradient(sx, sy, rPx * 0.1, sx, sy, rPx);
      if (s.overlapping) {
        grad.addColorStop(0, 'rgba(255, 68, 68, 0.56)');
        grad.addColorStop(0.7, 'rgba(255, 118, 48, 0.34)');
        grad.addColorStop(1, 'rgba(255, 68, 68, 0.08)');
      } else {
        grad.addColorStop(0, 'rgba(255, 92, 64, 0.38)');
        grad.addColorStop(0.72, 'rgba(235, 86, 48, 0.22)');
        grad.addColorStop(1, 'rgba(255, 92, 64, 0.04)');
      }
      ctx.beginPath();
      ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Rotating dashed interference perimeter
      ctx.beginPath();
      ctx.arc(sx, sy, rPx, sim.elapsed * 1.4, sim.elapsed * 1.4 + Math.PI * 2);
      ctx.strokeStyle = s.overlapping ? '#ff4d4d' : 'rgba(255, 126, 78, 0.72)';
      ctx.lineWidth = s.overlapping ? 2.4 : 1.5;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner turbulence ring
      const pulseR = rPx * (0.45 + 0.12 * Math.sin(sim.elapsed * 5 + s.id));
      ctx.beginPath();
      ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 165, 90, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Clean-block shield shimmer ring
      if (s.shieldPulse > 0.05) {
        ctx.beginPath();
        ctx.arc(sx, sy, rPx + 6, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(52, 245, 168, ${s.shieldPulse * 0.9})`;
        ctx.lineWidth = 2.6;
        ctx.shadowColor = '#34f5a8';
        ctx.shadowBlur = 12;
        ctx.stroke();
      }

      // Concise hazard label
      ctx.shadowBlur = 0;
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.fillStyle = s.overlapping ? '#ffd2d2' : 'rgba(255, 178, 138, 0.85)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.overlapping ? 'NOISE!' : 'SQUALL', sx, sy);
      ctx.restore();
    }
  }

  private drawTargets(sim: PolarSimulation): void {
    const ctx = this.ctx;

    for (const t of sim.targets) {
      const pos = polarToRect(t.r, t.thetaRad);
      const { sx, sy } = this.worldToScreen(pos.x, pos.y);
      const healthAlpha = Math.max(0.28, t.signalHealth / 100);
      const baseColor = t.isPriority ? '#fbbf24' : '#38f2ff';
      const glowColor = t.locked ? '#34f5a8' : baseColor;

      ctx.save();
      ctx.globalAlpha = healthAlpha;

      // Sweep ping expanding ring
      if (t.pingFlash > 0.05) {
        const ringR = 11 + (1 - t.pingFlash) * 20;
        ctx.beginPath();
        ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = glowColor;
        ctx.globalAlpha = t.pingFlash * 0.7 * healthAlpha;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.globalAlpha = healthAlpha;
      }

      // Signal decay warning outer ring (shrinks as signal fades)
      const healthArc = (t.signalHealth / 100) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 17, -Math.PI / 2, -Math.PI / 2 + healthArc);
      ctx.strokeStyle = t.signalHealth < 35 ? '#ff5c5c' : 'rgba(130, 248, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Lock-on progress arc (fills bright emerald)
      if (t.lockProgress > 0.5) {
        const lockArc = (t.lockProgress / 100) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 12.5, -Math.PI / 2, -Math.PI / 2 + lockArc);
        ctx.strokeStyle = t.isPriority ? '#fde047' : '#34f5a8';
        ctx.lineWidth = 3.2;
        ctx.shadowColor = '#34f5a8';
        ctx.shadowBlur = 10;
        ctx.stroke();
      }

      // Beacon core diamond/circle
      ctx.beginPath();
      ctx.arc(sx, sy, t.locked ? 6.5 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = t.locked ? '#e6fff9' : baseColor;
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = t.locked ? 16 : 9;
      ctx.fill();

      // Coordinate tag (r, theta)
      ctx.shadowBlur = 0;
      const deg = Math.round((t.thetaRad * 180) / Math.PI) % 360;
      const tag = `(${t.r.toFixed(1)}, ${deg}°)`;
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(2, 14, 18, 0.82)';
      const tw = ctx.measureText(tag).width + 8;
      ctx.fillRect(sx - tw / 2, sy + 19, tw, 14);
      ctx.fillStyle = t.locked ? '#74ffd6' : t.signalHealth < 35 ? '#ff8a8a' : '#b8f3ff';
      ctx.fillText(tag, sx, sy + 21);

      ctx.restore();
    }
  }

  private drawEffects(sim: PolarSimulation): void {
    const ctx = this.ctx;
    ctx.save();
    for (const p of sim.particles) {
      const { sx, sy } = this.worldToScreen(p.x, p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 13px "ChakraPetch", sans-serif';
    for (const ft of sim.floatingTexts) {
      const { sx, sy } = this.worldToScreen(ft.x, ft.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.fillStyle = '#021014';
      ctx.fillText(ft.text, sx + 1, sy + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, sy);
    }
    ctx.restore();
  }

  private drawPointerReticle(pointer: PointerTelemetry): void {
    const ctx = this.ctx;
    const { sx, sy } = this.worldToScreen(pointer.x, pointer.y);

    ctx.save();
    ctx.strokeStyle = 'rgba(56, 242, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy);
    ctx.lineTo(sx + 8, sy);
    ctx.moveTo(sx, sy - 8);
    ctx.lineTo(sx, sy + 8);
    ctx.stroke();

    // Compact polar <-> rectangular readout in bottom-left of radar canvas
    const text = `POLAR (${pointer.r.toFixed(1)}, ${Math.round(pointer.thetaDeg)}°)  ↔  RECT (${pointer.x.toFixed(1)}, ${pointer.y.toFixed(1)})`;
    ctx.font = '400 11px "SpaceMono", monospace';
    const padX = 10;
    const boxW = ctx.measureText(text).width + padX * 2;
    const bx = 14;
    const by = this.height - 32;
    ctx.fillStyle = 'rgba(3, 18, 24, 0.84)';
    ctx.strokeStyle = 'rgba(56, 242, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.fillRect(bx, by, boxW, 22);
    ctx.strokeRect(bx, by, boxW, 22);
    ctx.fillStyle = '#8ef9ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + padX, by + 11);
    ctx.restore();
  }

  private drawSectorBanner(text: string, alpha: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = '700 13px "ChakraPetch", sans-serif';
    const w = ctx.measureText(text).width + 28;
    const x = this.cx - w / 2;
    const y = 16;
    ctx.fillStyle = 'rgba(4, 24, 30, 0.9)';
    ctx.strokeStyle = 'rgba(52, 245, 168, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, w, 28);
    ctx.strokeRect(x, y, w, 28);
    ctx.fillStyle = '#74ffd6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, this.cx, y + 14);
    ctx.restore();
  }

  private drawBezelCorners(): void {
    const ctx = this.ctx;
    const { width, height } = this;
    const len = 18;
    const m = 10;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 242, 255, 0.38)';
    ctx.lineWidth = 2;
    const corners: [number, number, number, number][] = [
      [m, m, 1, 1],
      [width - m, m, -1, 1],
      [m, height - m, 1, -1],
      [width - m, height - m, -1, -1],
    ];
    for (const [x, y, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + dx * len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * len);
      ctx.stroke();
    }
    ctx.restore();
  }
}
