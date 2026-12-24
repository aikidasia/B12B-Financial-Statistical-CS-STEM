import { evaluateEffectiveSlope } from './levels';
import type { BuoyPoint, LevelDef, LevelPhase, Vec2 } from './types';

export interface PlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RenderContext {
  level: LevelDef;
  phase: LevelPhase;
  isTitle: boolean;
  time: number;
  h: number;
  path: BuoyPoint[];
  anchorUsed: Vec2 | null;
  hoverWorld: Vec2 | null;
  hoverAnchor: Vec2 | null;
  scanProgress: number; // 0..1 during scanning/cleared
  badgeScale: number;   // 0..1 stamp pop
  rebootPulse: number;  // 0..1 fading ring
  rebootOrigin: Vec2 | null;
  warningFlash: number; // 0..1 red/amber edge flash
  lastDriftError: number;
}

export class RadarRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private plot: PlotRect = { x: 64, y: 74, w: 860, h: 580 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
  }

  resize(viewportW: number, viewportH: number, isTitle: boolean): void {
    this.width = Math.max(320, Math.floor(viewportW));
    this.height = Math.max(240, Math.floor(viewportH));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    // Compute non-overlapping plot area based on viewport aspect
    const isCompactPhone = this.width < 720;
    const isShortLandscape = this.height < 460;

    if (isTitle) {
      const padX = Math.max(36, Math.round(this.width * 0.05));
      const padY = Math.max(36, Math.round(this.height * 0.08));
      this.plot = {
        x: padX,
        y: padY,
        w: Math.max(200, this.width - padX * 2),
        h: Math.max(160, this.height - padY * 2),
      };
      return;
    }

    if (isCompactPhone) {
      const topPad = 68;
      const bottomDock = Math.min(255, Math.round(this.height * 0.36));
      this.plot = {
        x: 42,
        y: topPad,
        w: Math.max(220, this.width - 58),
        h: Math.max(180, this.height - topPad - bottomDock - 24),
      };
    } else {
      const rightDock = isShortLandscape ? 276 : Math.min(330, Math.max(280, Math.round(this.width * 0.27)));
      const topPad = isShortLandscape ? 58 : 76;
      const bottomPad = isShortLandscape ? 32 : 46;
      const leftPad = isShortLandscape ? 46 : 60;
      this.plot = {
        x: leftPad,
        y: topPad,
        w: Math.max(260, this.width - leftPad - rightDock - 22),
        h: Math.max(180, this.height - topPad - bottomPad),
      };
    }
  }

  getPlotRect(): PlotRect {
    return this.plot;
  }

  worldToScreen(level: LevelDef, wx: number, wy: number): Vec2 {
    const u = (wx - level.xMin) / (level.xMax - level.xMin);
    const v = (wy - level.yMin) / (level.yMax - level.yMin);
    return {
      x: this.plot.x + u * this.plot.w,
      y: this.plot.y + (1 - v) * this.plot.h,
    };
  }

  screenToWorld(level: LevelDef, sx: number, sy: number): Vec2 {
    const u = (sx - this.plot.x) / this.plot.w;
    const v = 1 - (sy - this.plot.y) / this.plot.h;
    return {
      x: level.xMin + u * (level.xMax - level.xMin),
      y: level.yMin + v * (level.yMax - level.yMin),
    };
  }

  isInsidePlot(sx: number, sy: number): boolean {
    const p = this.plot;
    return sx >= p.x - 16 && sx <= p.x + p.w + 16 && sy >= p.y - 16 && sy <= p.y + p.h + 16;
  }

  render(rc: RenderContext): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this.drawBackdrop(ctx, rc);
    this.drawPlotFrame(ctx, rc);

    // Clip dynamic field content to plot interior
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.plot.x, this.plot.y, this.plot.w, this.plot.h);
    ctx.clip();

    this.drawGrid(ctx, rc.level);
    this.drawRadarRings(ctx, rc);
    this.drawPlumes(ctx, rc.level, rc.time);
    this.drawSlopeField(ctx, rc.level, rc.time);

    if (rc.level.carryingCapacity !== undefined) {
      this.drawCarryingCapacity(ctx, rc.level, rc.level.carryingCapacity, rc.time);
    }

    if (!rc.isTitle) {
      this.drawTargetGate(ctx, rc);
      this.drawExactCurve(ctx, rc);
      this.drawAnchors(ctx, rc);
      this.drawEulerPath(ctx, rc);
      this.drawRebootPulse(ctx, rc);
      if (rc.phase === 'scanning' || rc.phase === 'cleared') {
        this.drawScanLaser(ctx, rc);
      }
    } else {
      this.drawTitleDemoCurves(ctx, rc.level, rc.time);
    }

    ctx.restore();

    // Axis ticks & labels outside clip
    this.drawAxisLabels(ctx, rc.level);

    // Green success badge stamp on top of plot
    if (!rc.isTitle && (rc.phase === 'scanning' || rc.phase === 'cleared') && rc.scanProgress >= 0.58) {
      this.drawSuccessBadge(ctx, rc);
    }

    // Plume / high-drift edge warning flash
    if (rc.warningFlash > 0.01) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 62, 118, ${rc.warningFlash * 0.65})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(this.plot.x + 2, this.plot.y + 2, this.plot.w - 4, this.plot.h - 4);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, rc: RenderContext): void {
    const grad = ctx.createRadialGradient(
      this.plot.x + this.plot.w * 0.48,
      this.plot.y + this.plot.h * 0.45,
      40,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.85,
    );
    grad.addColorStop(0, '#091b2e');
    grad.addColorStop(0.55, '#061221');
    grad.addColorStop(1, '#030912');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle scanline texture
    ctx.fillStyle = 'rgba(0, 220, 255, 0.014)';
    for (let y = 0; y < this.height; y += 4) {
      ctx.fillRect(0, y, this.width, 1);
    }

    // Subtle corner telemetry ticks on title
    if (rc.isTitle) {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(16, 16, this.width - 32, this.height - 32);
    }
  }

  private drawPlotFrame(ctx: CanvasRenderingContext2D, rc: RenderContext): void {
    const p = this.plot;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 15, 28, 0.82)';
    ctx.fillRect(p.x, p.y, p.w, p.h);

    ctx.strokeStyle = rc.phase === 'cleared' ? 'rgba(52, 211, 153, 0.65)' : 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(p.x, p.y, p.w, p.h);

    // Crisp sci-fi corner brackets
    const b = 12;
    ctx.strokeStyle = rc.phase === 'cleared' ? '#34d399' : '#38bdf8';
    ctx.lineWidth = 2;
    const corners: [number, number, number, number][] = [
      [p.x, p.y, 1, 1],
      [p.x + p.w, p.y, -1, 1],
      [p.x, p.y + p.h, 1, -1],
      [p.x + p.w, p.y + p.h, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * b);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * b, cy);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGrid(ctx: CanvasRenderingContext2D, level: LevelDef): void {
    const p = this.plot;
    const xStep = level.xMax - level.xMin > 6 ? 1 : 0.5;
    const yStep = level.yMax - level.yMin > 5.5 ? 1 : 0.5;

    ctx.save();
    // Minor grid
    ctx.lineWidth = 1;
    for (let x = Math.ceil(level.xMin / xStep) * xStep; x <= level.xMax + 1e-6; x += xStep) {
      const sx = this.worldToScreen(level, x, 0).x;
      const isMajor = Math.abs(x - Math.round(x)) < 1e-4;
      ctx.strokeStyle = isMajor ? 'rgba(56, 189, 248, 0.14)' : 'rgba(56, 189, 248, 0.06)';
      ctx.beginPath();
      ctx.moveTo(sx, p.y);
      ctx.lineTo(sx, p.y + p.h);
      ctx.stroke();
    }

    for (let y = Math.ceil(level.yMin / yStep) * yStep; y <= level.yMax + 1e-6; y += yStep) {
      const sy = this.worldToScreen(level, 0, y).y;
      const isMajor = Math.abs(y - Math.round(y)) < 1e-4;
      ctx.strokeStyle = isMajor ? 'rgba(56, 189, 248, 0.14)' : 'rgba(56, 189, 248, 0.06)';
      ctx.beginPath();
      ctx.moveTo(p.x, sy);
      ctx.lineTo(p.x + p.w, sy);
      ctx.stroke();
    }

    // Main axes (x = 0, y = 0)
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
    ctx.lineWidth = 1.5;
    if (level.xMin <= 0 && level.xMax >= 0) {
      const x0 = this.worldToScreen(level, 0, 0).x;
      ctx.beginPath();
      ctx.moveTo(x0, p.y);
      ctx.lineTo(x0, p.y + p.h);
      ctx.stroke();
    }
    if (level.yMin <= 0 && level.yMax >= 0) {
      const y0 = this.worldToScreen(level, 0, 0).y;
      ctx.beginPath();
      ctx.moveTo(p.x, y0);
      ctx.lineTo(p.x + p.w, y0);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRadarRings(ctx: CanvasRenderingContext2D, rc: RenderContext): void {
    const p = this.plot;
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5;
    const maxR = Math.hypot(p.w, p.h) * 0.55;

    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.05)';
    ctx.lineWidth = 1;
    for (let r = 90; r < maxR; r += 110) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Gentle rotating radar sweep on title screen
    if (rc.isTitle) {
      const angle = (rc.time * 0.45) % (Math.PI * 2);
      const grad = ctx.createLinearGradient(
        cx,
        cy,
        cx + Math.cos(angle) * maxR,
        cy + Math.sin(angle) * maxR,
      );
      grad.addColorStop(0, 'rgba(34, 211, 238, 0.16)');
      grad.addColorStop(1, 'rgba(34, 211, 238, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR, angle - 0.35, angle);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPlumes(ctx: CanvasRenderingContext2D, level: LevelDef, time: number): void {
    if (level.plumes.length === 0) return;

    const pxPerX = this.plot.w / (level.xMax - level.xMin);
    const pxPerY = this.plot.h / (level.yMax - level.yMin);

    for (const plume of level.plumes) {
      const center = this.worldToScreen(level, plume.x, plume.y);
      const rx = plume.radius * pxPerX;
      const ry = plume.radius * pxPerY;
      const pulse = 1 + Math.sin(time * 2.6 + plume.x) * 0.04;

      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.scale(rx * pulse, ry * pulse);

      const grad = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
      grad.addColorStop(0, 'rgba(255, 46, 136, 0.42)');
      grad.addColorStop(0.55, 'rgba(255, 118, 48, 0.24)');
      grad.addColorStop(1, 'rgba(255, 46, 136, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();

      // Dashed hazard perimeter
      ctx.setLineDash([0.08, 0.06]);
      ctx.lineDashOffset = -time * 0.15;
      ctx.strokeStyle = 'rgba(255, 92, 148, 0.72)';
      ctx.lineWidth = 2 / Math.max(rx, ry);
      ctx.beginPath();
      ctx.arc(0, 0, 0.96, 0, Math.PI * 2);
      ctx.stroke();

      // Inner swirl contour
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255, 179, 71, 0.36)';
      ctx.lineWidth = 1.5 / Math.max(rx, ry);
      ctx.beginPath();
      ctx.arc(0, 0, 0.56, time * 0.8, time * 0.8 + Math.PI * 1.35);
      ctx.stroke();
      ctx.restore();

      // Backed plume label
      const label = plume.label || 'TOXIC PLUME';
      ctx.save();
      ctx.font = '700 10px "Space Mono", monospace';
      const tw = ctx.measureText(label).width;
      const lx = center.x - tw / 2 - 6;
      const ly = center.y - ry * 0.48 - 10;
      ctx.fillStyle = 'rgba(32, 6, 18, 0.82)';
      ctx.strokeStyle = 'rgba(255, 92, 148, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(lx, ly, tw + 12, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff9bb8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, center.x, ly + 9);
      ctx.restore();
    }
  }

  private drawSlopeField(ctx: CanvasRenderingContext2D, level: LevelDef, time: number): void {
    const cols = this.plot.w < 460 ? 15 : 21;
    const rows = this.plot.h < 300 ? 10 : 14;
    const dx = (level.xMax - level.xMin) / (cols + 1);
    const dy = (level.yMax - level.yMin) / (rows + 1);

    const pxPerX = this.plot.w / (level.xMax - level.xMin);
    const pxPerY = this.plot.h / (level.yMax - level.yMin);
    const segHalf = Math.min(12, Math.max(7, Math.min(this.plot.w / cols, this.plot.h / rows) * 0.31));

    ctx.save();
    ctx.lineCap = 'round';

    for (let i = 1; i <= cols; i++) {
      const wx = level.xMin + i * dx;
      for (let j = 1; j <= rows; j++) {
        const wy = level.yMin + j * dy;
        const { slope, inPlume, plumeIntensity } = evaluateEffectiveSlope(level, wx, wy);
        if (!Number.isFinite(slope)) continue;

        const pt = this.worldToScreen(level, wx, wy);
        // Screen-space tangent direction (+x is right, +y is UP so screen dy is negative)
        const vx = pxPerX;
        const vy = -slope * pxPerY;
        const len = Math.hypot(vx, vy) || 1;
        const ux = vx / len;
        const uy = vy / len;

        // Subtle traveling shimmer wave across current
        const wave = 0.5 + 0.5 * Math.sin(time * 2.2 - wx * 1.15 - wy * 0.4);
        const alpha = inPlume ? 0.58 + plumeIntensity * 0.38 : 0.32 + wave * 0.28;

        if (inPlume) {
          ctx.strokeStyle = `rgba(255, 96, 152, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 1.8;
        } else if (Math.abs(slope) < 0.14) {
          ctx.strokeStyle = `rgba(52, 211, 153, ${(alpha + 0.1).toFixed(2)})`;
          ctx.lineWidth = 1.6;
        } else if (slope > 0) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 1.5;
        } else {
          ctx.strokeStyle = `rgba(129, 140, 248, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 1.5;
        }

        const x1 = pt.x - ux * segHalf;
        const y1 = pt.y - uy * segHalf;
        const x2 = pt.x + ux * segHalf;
        const y2 = pt.y + uy * segHalf;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        // Tiny directional arrowhead at +x tip
        const ah = 3.6;
        const px = -uy;
        const py = ux;
        ctx.moveTo(x2 - ux * ah + px * ah * 0.6, y2 - uy * ah + py * ah * 0.6);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x2 - ux * ah - px * ah * 0.6, y2 - uy * ah - py * ah * 0.6);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawCarryingCapacity(
    ctx: CanvasRenderingContext2D,
    level: LevelDef,
    K: number,
    time: number,
  ): void {
    const sy = this.worldToScreen(level, level.xMin, K).y;
    const p = this.plot;

    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 16;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, sy);
    ctx.lineTo(p.x + p.w, sy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label badge
    const label = `CARRYING CAPACITY K = ${K.toFixed(1)}`;
    ctx.font = '700 11px "Space Mono", monospace';
    const tw = ctx.measureText(label).width;
    const bx = p.x + p.w - tw - 22;
    const by = sy - 24;
    ctx.fillStyle = 'rgba(4, 28, 24, 0.88)';
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw + 14, 20, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6ee7b7';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + 7, by + 10);
    ctx.restore();
  }

  private drawTargetGate(ctx: CanvasRenderingContext2D, rc: RenderContext): void {
    const { level, anchorUsed, time } = rc;
    const gateX = this.worldToScreen(level, level.targetX, 0).x;
    const p = this.plot;

    ctx.save();
    // Vertical dashed target scan line
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gateX, p.y);
    ctx.lineTo(gateX, p.y + p.h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Target tolerance window around exact solution at targetX
    const refAnchor = anchorUsed || level.anchors[0];
    const targetExactY = level.exactY(level.targetX, refAnchor.x, refAnchor.y);
    const topPt = this.worldToScreen(level, level.targetX, targetExactY + level.tolerance);
    const botPt = this.worldToScreen(level, level.targetX, targetExactY - level.tolerance);
    const midPt = this.worldToScreen(level, level.targetX, targetExactY);
    const bandH = Math.max(12, botPt.y - topPt.y);

    const pulse = 0.22 + 0.1 * Math.sin(time * 3.5);
    ctx.fillStyle = `rgba(52, 211, 153, ${pulse.toFixed(2)})`;
    ctx.fillRect(gateX - 10, topPt.y, 20, bandH);

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    // Top bracket
    ctx.moveTo(gateX - 12, topPt.y);
    ctx.lineTo(gateX + 12, topPt.y);
    // Bottom bracket
    ctx.moveTo(gateX - 12, botPt.y);
    ctx.lineTo(gateX + 12, botPt.y);
    // Center line
    ctx.moveTo(gateX, topPt.y);
    ctx.lineTo(gateX, botPt.y);
    ctx.stroke();

    // Target center diamond
    ctx.fillStyle = '#a7f3d0';
    ctx.beginPath();
    ctx.moveTo(gateX, midPt.y - 5);
    ctx.lineTo(gateX + 5, midPt.y);
    ctx.lineTo(gateX, midPt.y + 5);
    ctx.lineTo(gateX - 5, midPt.y);
    ctx.closePath();
    ctx.fill();

    // Target label
    const lbl = `TARGET x=${level.targetX.toFixed(1)}`;
    ctx.font = '700 10px "Space Mono", monospace';
    const tw = ctx.measureText(lbl).width;
    const lx = Math.min(p.x + p.w - tw - 16, Math.max(p.x + 6, gateX - tw / 2 - 6));
    const ly = p.y + 8;
    ctx.fillStyle = 'rgba(4, 28, 24, 0.88)';
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(lx, ly, tw + 12, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, lx + 6, ly + 9);
    ctx.restore();
  }

  private drawExactCurve(ctx: CanvasRenderingContext2D, rc: RenderContext): void {
    const { level, anchorUsed, phase, scanProgress } = rc;
    if (!anchorUsed) return;

    const samples = 140;
    const startX = anchorUsed.x;
    const endX = Math.min(level.xMax, level.targetX + 0.6);

    ctx.save();
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= samples; i++) {
      const wx = startX + ((endX - startX) * i) / samples;
      const wy = level.exactY(wx, anchorUsed.x, anchorUsed.y);
      if (!Number.isFinite(wy) || wy < level.yMin - 1 || wy > level.yMax + 1) continue;
      const pt = this.worldToScreen(level, wx, wy);
      if (!started) {
        ctx.moveTo(pt.x, pt.y);
        started = true;
      } else {
        ctx.lineTo(pt.x, pt.y);
      }
    }

    const boosted = phase === 'scanning' || phase === 'cleared';
    // Outer glow
    ctx.strokeStyle = boosted
      ? `rgba(34, 211, 238, ${0.32 + 0.25 * scanProgress})`
      : 'rgba(34, 211, 238, 0.16)';
    ctx.lineWidth = boosted ? 7 : 5;
    ctx.stroke();

    // Crisp core dashed/solid curve
    ctx.setLineDash(boosted ? [] : [6, 5]);
    ctx.strokeStyle = boosted ? '#67e8f9' : 'rgba(103, 232, 249, 0.62)';
    ctx.lineWidth = boosted ? 2.6 : 1.8;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawAnchors(ctx: CanvasRenderingContext2D, rc: RenderContext): void {
    const { level, phase, anchorUsed, hoverAnchor, time } = rc;
    if (phase === 'match') return;

    ctx.save();
    level.anchors.forEach((anchor, idx) => {
      const pt = this.worldToScreen(level, anchor.x, anchor.y);
      const isSelected = anchorUsed && Math.hypot(anchorUsed.x - anchor.x, anchorUsed.y - anchor.y) < 0.01;
      const isHover = hoverAnchor && Math.hypot(hoverAnchor.x - anchor.x, hoverAnchor.y - anchor.y) < 0.01;
      const pulse = 1 + 0.22 * Math.sin(time * 4 + idx * 1.4);

      // Outer beacon ring
      ctx.strokeStyle = isSelected
        ? 'rgba(56, 189, 248, 0.95)'
        : isHover
          ? 'rgba(250, 204, 21, 0.95)'
          : 'rgba(34, 211, 238, 0.72)';
      ctx.lineWidth = isHover || phase === 'deploy' ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, (phase === 'deploy' ? 11 : 8) * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Inner dot
      ctx.fillStyle = isSelected ? '#38bdf8' : isHover ? '#facc15' : '#22d3ee';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fill();

      // Coordinate label
      const label = idx === 0 && phase === 'deploy'
        ? `DROP (${anchor.x}, ${anchor.y})`
        : `(${anchor.x}, ${anchor.y})`;
      ctx.font = '700 10px "Space Mono", monospace';
      const tw = ctx.measureText(label).width;
      const lx = Math.min(this.plot.x + this.plot.w - tw - 14, pt.x + 10);
      const ly = pt.y + 28 < this.plot.y + this.plot.h ? pt.y + 12 : pt.y - 24;
      ctx.fillStyle = 'rgba(4, 18, 32, 0.88)';
      ctx.strokeStyle = isHover ? 'rgba(250, 204, 21, 0.85)' : 'rgba(56, 189, 248, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(lx, ly, tw + 10, 17, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isHover ? '#fde047' : '#bae6fd';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx + 5, ly + 8.5);
    });
    ctx.restore();
  }

  private drawEulerPath(ctx: CanvasRenderingContext2D, rc: RenderContext): void {
    const { level, path, h, phase, time } = rc;
    if (path.length === 0) return;

    ctx.save();
    // Draw Euler polyline segments
    if (path.length >= 2) {
      for (let i = 1; i < path.length; i++) {
        const a = this.worldToScreen(level, path[i - 1].x, path[i - 1].y);
        const b = this.worldToScreen(level, path[i].x, path[i].y);
        const pt = path[i];
        const color = pt.inPlume
          ? '#ff4d8d'
          : pt.driftError > level.tolerance
            ? '#fb923c'
            : '#facc15';

        // Glow under-stroke
        ctx.strokeStyle = pt.inPlume
          ? 'rgba(255, 77, 141, 0.35)'
          : 'rgba(250, 204, 21, 0.25)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        // Crisp core segment
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Draw step nodes
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      const sp = this.worldToScreen(level, p.x, p.y);
      ctx.fillStyle = p.inPlume ? '#ff4d8d' : p.driftError > level.tolerance ? '#fb923c' : '#fde047';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, i === path.length - 1 ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const head = path[path.length - 1];
    const headScreen = this.worldToScreen(level, head.x, head.y);

    // Vertical drift error bracket from exact curve to Euler buoy
    if (head.driftError > 0.03) {
      const exactScreen = this.worldToScreen(level, head.x, head.exactY);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = head.driftError > level.tolerance ? '#ff4d8d' : '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(headScreen.x, headScreen.y);
      ctx.lineTo(exactScreen.x, exactScreen.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Small exact-point marker
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(exactScreen.x, exactScreen.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Next-step Euler tangent preview vector while navigating
    if (phase === 'navigate' && head.x < level.targetX - 1e-4) {
      const stepH = Math.min(h, Math.max(0.05, level.targetX - head.x));
      const { slope } = evaluateEffectiveSlope(level, head.x, head.y);
      const nextX = head.x + stepH;
      const nextY = head.y + stepH * slope;
      const nextScreen = this.worldToScreen(level, nextX, nextY);

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -time * 18;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(headScreen.x, headScreen.y);
      ctx.lineTo(nextScreen.x, nextScreen.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Preview landing ghost circle
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(nextScreen.x, nextScreen.y, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Sensor Buoy at current head
    this.drawSensorBuoy(ctx, headScreen.x, headScreen.y, head, level.tolerance, time);
    ctx.restore();
  }

  private drawSensorBuoy(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    head: BuoyPoint,
    tolerance: number,
    time: number,
  ): void {
    const isDanger = head.inPlume || head.driftError > tolerance;
    const coreColor = head.inPlume ? '#ff3b7f' : isDanger ? '#fb923c' : '#22d3ee';
    const ripple = (time * 1.4) % 1;

    ctx.save();
    // Expanding sonar ripple
    ctx.strokeStyle = head.inPlume
      ? `rgba(255, 59, 127, ${(1 - ripple) * 0.75})`
      : `rgba(34, 211, 238, ${(1 - ripple) * 0.65})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx, sy, 8 + ripple * 18, 0, Math.PI * 2);
    ctx.stroke();

    // Outer metallic buoy hull
    ctx.fillStyle = '#071b2e';
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(sx, sy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crosshair fins
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * 5, sy + Math.sin(a) * 5);
      ctx.lineTo(sx + Math.cos(a) * 11, sy + Math.sin(a) * 11);
      ctx.stroke();
    }

    // Glowing sensor LED core
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawRebootPulse(ctx: CanvasRenderingContext2D, rc: RenderContext): void {
    if (rc.rebootPulse <= 0.01 || !rc.rebootOrigin) return;
    const pt = this.worldToScreen(rc.level, rc.rebootOrigin.x, rc.rebootOrigin.y);
    const radius = (1 - rc.rebootPulse) * 120 + 12;

    ctx.save();
    ctx.strokeStyle = `rgba(56, 189, 248, ${rc.rebootPulse * 0.85})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawScanLaser(ctx: CanvasRenderingContext2D, rc: RenderContext): void {
    const p = this.plot;
    const t = Math.min(1, Math.max(0, rc.scanProgress));
    if (t >= 1) return;

    const beamX = p.x + t * p.w;
    ctx.save();
    // Trailing emerald light curtain
    const trailW = Math.min(140, beamX - p.x);
    if (trailW > 2) {
      const grad = ctx.createLinearGradient(beamX - trailW, 0, beamX, 0);
      grad.addColorStop(0, 'rgba(16, 185, 129, 0.0)');
      grad.addColorStop(1, 'rgba(52, 211, 153, 0.34)');
      ctx.fillStyle = grad;
      ctx.fillRect(beamX - trailW, p.y, trailW, p.h);
    }

    // Crisp laser beam core
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(beamX, p.y);
    ctx.lineTo(beamX, p.y + p.h);
    ctx.stroke();

    // Bright white filament
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(beamX, p.y);
    ctx.lineTo(beamX, p.y + p.h);
    ctx.stroke();
    ctx.restore();
  }

  private drawSuccessBadge(ctx: CanvasRenderingContext2D, rc: RenderContext): void {
    const p = this.plot;
    const cx = p.x + p.w * 0.5;
    const cy = p.y + Math.min(115, p.h * 0.32);
    const scale = rc.badgeScale;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.rotate(-0.045);

    const w = Math.min(310, p.w - 32);
    const h = 68;

    // Backing plate
    ctx.fillStyle = 'rgba(4, 34, 24, 0.92)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = 'rgba(16, 185, 129, 0.55)';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Inner double-stamp border
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 5);
    ctx.stroke();

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓ VERIFIED // SECTOR CLEARED', 0, -10);

    ctx.fillStyle = '#a7f3d0';
    ctx.font = '700 12px "Space Mono", monospace';
    ctx.fillText(
      `FINAL DRIFT Δ = ${rc.lastDriftError.toFixed(3)}  (TOL ≤ ${rc.level.tolerance.toFixed(2)})`,
      0,
      14,
    );
    ctx.restore();
  }

  private drawTitleDemoCurves(ctx: CanvasRenderingContext2D, level: LevelDef, time: number): void {
    // Draw 3 glowing ambient solution curves drifting across the title slope field
    const demoStarts = [0.35, 1.05, 2.2];
    ctx.save();
    for (let idx = 0; idx < demoStarts.length; idx++) {
      const y0 = demoStarts[idx];
      ctx.beginPath();
      const progress = ((time * 0.22 + idx * 0.33) % 1.2);
      const maxX = level.xMin + (level.xMax - level.xMin) * Math.min(1, progress);
      let first = true;
      for (let i = 0; i <= 80; i++) {
        const wx = level.xMin + ((maxX - level.xMin) * i) / 80;
        const wy = level.exactY(wx, 0, y0);
        if (!Number.isFinite(wy) || wy < level.yMin || wy > level.yMax) continue;
        const pt = this.worldToScreen(level, wx, wy);
        if (first) {
          ctx.moveTo(pt.x, pt.y);
          first = false;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.strokeStyle = idx === 1 ? 'rgba(52, 211, 153, 0.5)' : 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = idx === 1 ? 2.4 : 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAxisLabels(ctx: CanvasRenderingContext2D, level: LevelDef): void {
    const p = this.plot;
    const xStep = level.xMax - level.xMin > 6 ? 1 : 1;
    const yStep = level.yMax - level.yMin > 5.5 ? 1 : 1;

    ctx.save();
    ctx.font = '400 11px "Space Mono", monospace';
    ctx.fillStyle = '#7dd3fc';

    // X-axis tick labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let x = Math.ceil(level.xMin); x <= Math.floor(level.xMax); x += xStep) {
      const sx = this.worldToScreen(level, x, 0).x;
      if (sx < p.x + 8 || sx > p.x + p.w - 8) continue;
      ctx.fillText(String(x), sx, p.y + p.h + 6);
    }

    // Y-axis tick labels
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let y = Math.ceil(level.yMin); y <= Math.floor(level.yMax); y += yStep) {
      const sy = this.worldToScreen(level, 0, y).y;
      if (sy < p.y + 8 || sy > p.y + p.h - 8) continue;
      ctx.fillText(String(y), p.x - 8, sy);
    }

    // Axis titles
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('x (TIME / DISTANCE)', p.x + p.w, p.y + p.h + 20);

    ctx.save();
    ctx.translate(p.x - 32, p.y + p.h * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('y (POPULATION / CURRENT)', 0, 0);
    ctx.restore();

    ctx.restore();
  }
}
