import { detMat2, fmtNum, transformPoint, warpMagnitude } from './math';
import type { Mat2, Particle } from './types';

export interface RenderOptions {
  matrix: Mat2;
  targetMatrix: Mat2 | null;
  time: number;
  warpEnabled: boolean;
  compileFlash: number;
  particles: Particle[];
  dragTarget: 'i' | 'j' | null;
  hoverTarget: 'i' | 'j' | null;
}

export class BenchRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private spriteSheet: HTMLImageElement | null = null;
  private spriteReady = false;

  public width = 800;
  public height = 600;
  public scale = 96; // pixels per math unit
  public panX = 0; // screen-space offset from center
  public panY = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context');
    }
    this.ctx = ctx;
  }

  setSpriteSheet(img: HTMLImageElement): void {
    this.spriteSheet = img;
    this.spriteReady = img.complete && img.naturalWidth > 0;
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.width = w;
    this.height = h;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Keep a pleasant default unit scale relative to viewport size if not manually zoomed
    if (this.scale <= 0) {
      this.resetView();
    }
  }

  resetView(): void {
    const minDim = Math.min(this.width, this.height);
    this.scale = Math.max(52, Math.min(112, minDim * 0.17));
    this.panX = 0;
    this.panY = 0;
  }

  getOrigin(): { cx: number; cy: number } {
    return {
      cx: this.width * 0.5 + this.panX,
      cy: this.height * 0.52 + this.panY,
    };
  }

  mathToScreen(x: number, y: number): { sx: number; sy: number } {
    const { cx, cy } = this.getOrigin();
    return {
      sx: cx + x * this.scale,
      sy: cy - y * this.scale,
    };
  }

  screenToMath(sx: number, sy: number): { x: number; y: number } {
    const { cx, cy } = this.getOrigin();
    return {
      x: (sx - cx) / this.scale,
      y: (cy - sy) / this.scale,
    };
  }

  hitTestBasisHandle(sx: number, sy: number, m: Mat2): 'i' | 'j' | null {
    const hitRadius = 24;
    const iTip = this.mathToScreen(m.a, m.c);
    const jTip = this.mathToScreen(m.b, m.d);
    const di = Math.hypot(sx - iTip.sx, sy - iTip.sy);
    const dj = Math.hypot(sx - jTip.sx, sy - jTip.sy);
    if (di <= hitRadius && di <= dj) return 'i';
    if (dj <= hitRadius) return 'j';
    return null;
  }

  render(opts: RenderOptions): void {
    const ctx = this.ctx;
    const { width, height } = this;
    const { matrix, targetMatrix, time, warpEnabled, compileFlash, particles, dragTarget, hoverTarget } = opts;

    // 1. Sleek dark slate backdrop with radial vignette
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.08,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    bgGrad.addColorStop(0, '#10192b');
    bgGrad.addColorStop(1, '#080c15');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Fixed reference coordinate grid
    this.drawReferenceGrid();

    // 3. Transformed warped coordinate grid with ripple waves
    if (warpEnabled) {
      this.drawWarpedGrid(matrix, time);
    }

    // 4. Original dashed unit square [0,1]x[0,1]
    this.drawUnitSquareReference();

    // 5. Target transformation outline & hologram ghost (if in challenge mode)
    if (targetMatrix) {
      this.drawTargetGhost(targetMatrix, time);
    }

    // 6. Transformed unit parallelogram (area = |det|)
    this.drawTransformedParallelogram(matrix);

    // 7. Live animated mascot sprite transformed by M
    this.drawTransformedSprite(matrix, time, 1.0, false);

    // 8. Glowing basis vectors i-hat & j-hat
    this.drawBasisVector(matrix.a, matrix.c, '#22d3ee', 'î', dragTarget === 'i' || hoverTarget === 'i');
    this.drawBasisVector(matrix.b, matrix.d, '#f43f9b', 'ĵ', dragTarget === 'j' || hoverTarget === 'j');

    // 9. Origin dot
    const origin = this.getOrigin();
    ctx.beginPath();
    ctx.arc(origin.cx, origin.cy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 10. Particles
    this.drawParticles(particles);

    // 11. Compile success flash
    if (compileFlash > 0.005) {
      ctx.save();
      ctx.fillStyle = `rgba(16, 185, 129, ${compileFlash * 0.24})`;
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = `rgba(52, 211, 153, ${compileFlash * 0.85})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, width - 4, height - 4);
      ctx.restore();
    }
  }

  private drawReferenceGrid(): void {
    const ctx = this.ctx;
    const { width, height, scale } = this;
    const { cx, cy } = this.getOrigin();

    const minX = Math.floor(-cx / scale) - 1;
    const maxX = Math.ceil((width - cx) / scale) + 1;
    const minY = Math.floor((cy - height) / scale) - 1;
    const maxY = Math.ceil(cy / scale) + 1;

    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.beginPath();
    for (let x = minX; x <= maxX; x++) {
      const sx = Math.round(cx + x * scale) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let y = minY; y <= maxY; y++) {
      const sy = Math.round(cy - y * scale) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();

    // Primary axes
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(width, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, height);
    ctx.stroke();

    // Axis integer labels
    ctx.font = '700 11px "Space Mono", monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.58)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let x = minX; x <= maxX; x++) {
      if (x === 0) continue;
      const sx = cx + x * scale;
      if (sx > 24 && sx < width - 24) {
        ctx.fillText(String(x), sx, Math.min(height - 18, Math.max(8, cy + 6)));
      }
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let y = minY; y <= maxY; y++) {
      if (y === 0) continue;
      const sy = cy - y * scale;
      if (sy > 20 && sy < height - 20) {
        ctx.fillText(String(y), Math.min(width - 8, Math.max(24, cx - 7)), sy);
      }
    }
    ctx.restore();
  }

  private drawWarpedGrid(m: Mat2, time: number): void {
    const ctx = this.ctx;
    const det = detMat2(m);
    const warp = warpMagnitude(m);
    const rippleAmp = Math.min(0.085, warp * 0.025);
    const range = 5;

    ctx.save();
    // Vertical family (constant u, varying v) -> tinted cyan
    ctx.strokeStyle = Math.abs(det) < 0.02 ? 'rgba(245, 158, 11, 0.25)' : 'rgba(34, 211, 238, 0.16)';
    ctx.lineWidth = 1;
    for (let u = -range; u <= range; u++) {
      ctx.beginPath();
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        const v = -range + (2 * range * s) / steps;
        const wave = rippleAmp > 0.004 ? Math.sin(v * 2.4 - time * 3.6 + u * 0.9) * rippleAmp : 0;
        const pt = transformPoint(m, u + wave, v);
        const { sx, sy } = this.mathToScreen(pt.x, pt.y);
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Horizontal family (constant v, varying u) -> tinted magenta
    ctx.strokeStyle = Math.abs(det) < 0.02 ? 'rgba(245, 158, 11, 0.25)' : 'rgba(244, 63, 155, 0.15)';
    for (let v = -range; v <= range; v++) {
      ctx.beginPath();
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        const u = -range + (2 * range * s) / steps;
        const wave = rippleAmp > 0.004 ? Math.sin(u * 2.4 - time * 3.6 + v * 0.9) * rippleAmp : 0;
        const pt = transformPoint(m, u, v + wave);
        const { sx, sy } = this.mathToScreen(pt.x, pt.y);
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawUnitSquareReference(): void {
    const ctx = this.ctx;
    const p00 = this.mathToScreen(0, 0);
    const p10 = this.mathToScreen(1, 0);
    const p11 = this.mathToScreen(1, 1);
    const p01 = this.mathToScreen(0, 1);

    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(p00.sx, p00.sy);
    ctx.lineTo(p10.sx, p10.sy);
    ctx.lineTo(p11.sx, p11.sy);
    ctx.lineTo(p01.sx, p01.sy);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  private drawTargetGhost(targetM: Mat2, time: number): void {
    const ctx = this.ctx;
    const pulse = 0.65 + 0.35 * Math.sin(time * 4.2);

    // Target sprite hologram
    this.drawTransformedSprite(targetM, time, 0.28 + 0.08 * pulse, true);

    const p00 = this.mathToScreen(0, 0);
    const p10 = this.mathToScreen(targetM.a, targetM.c);
    const p11 = this.mathToScreen(targetM.a + targetM.b, targetM.c + targetM.d);
    const p01 = this.mathToScreen(targetM.b, targetM.d);

    ctx.save();
    ctx.fillStyle = `rgba(16, 185, 129, ${0.09 + 0.05 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(p00.sx, p00.sy);
    ctx.lineTo(p10.sx, p10.sy);
    ctx.lineTo(p11.sx, p11.sy);
    ctx.lineTo(p01.sx, p01.sy);
    ctx.closePath();
    ctx.fill();

    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -time * 18;
    ctx.strokeStyle = `rgba(52, 211, 153, ${0.65 + 0.3 * pulse})`;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 12;
    ctx.stroke();

    // Target label near top-right corner of target box
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    ctx.font = '700 11px "Space Mono", monospace';
    ctx.fillStyle = '#6ee7b7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('TARGET', p11.sx, p11.sy - 8);
    ctx.restore();
  }

  private drawTransformedParallelogram(m: Mat2): void {
    const ctx = this.ctx;
    const det = detMat2(m);
    const p00 = this.mathToScreen(0, 0);
    const p10 = this.mathToScreen(m.a, m.c);
    const p11 = this.mathToScreen(m.a + m.b, m.c + m.d);
    const p01 = this.mathToScreen(m.b, m.d);

    ctx.save();
    const isNeg = det < -0.005;
    const isZero = Math.abs(det) <= 0.005;

    ctx.beginPath();
    ctx.moveTo(p00.sx, p00.sy);
    ctx.lineTo(p10.sx, p10.sy);
    ctx.lineTo(p11.sx, p11.sy);
    ctx.lineTo(p01.sx, p01.sy);
    ctx.closePath();

    if (isZero) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 14;
      ctx.stroke();
    } else {
      const grad = ctx.createLinearGradient(p00.sx, p00.sy, p11.sx, p11.sy);
      if (isNeg) {
        grad.addColorStop(0, 'rgba(244, 63, 155, 0.24)');
        grad.addColorStop(1, 'rgba(245, 158, 11, 0.16)');
      } else {
        grad.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
        grad.addColorStop(1, 'rgba(244, 63, 155, 0.16)');
      }
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = isNeg ? 'rgba(244, 63, 155, 0.7)' : 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAreaBadge(m: Mat2): void {
    const ctx = this.ctx;
    const det = detMat2(m);
    const isNeg = det < -0.005;
    const isZero = Math.abs(det) <= 0.005;
    const p11 = this.mathToScreen(m.a + m.b, m.c + m.d);

    ctx.save();
    ctx.font = '700 11px "Space Mono", monospace';
    const label = isZero ? 'AREA = 0' : `AREA ${fmtNum(Math.abs(det))}×`;
    const tw = ctx.measureText(label).width + 12;
    const bx = Math.max(8, Math.min(this.width - tw - 8, p11.sx - tw * 0.5));
    const by = Math.max(8, Math.min(this.height - 26, p11.sy - 24));

    ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
    ctx.strokeStyle = isZero ? '#f59e0b' : isNeg ? '#f43f9b' : '#22d3ee';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, 20, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isZero ? '#fcd34d' : isNeg ? '#f9a8d4' : '#a5f3fc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + tw * 0.5, by + 10);
    ctx.restore();
  }

  private drawTransformedSprite(m: Mat2, time: number, alpha: number, tintGreen: boolean): void {
    const ctx = this.ctx;
    const { cx, cy } = this.getOrigin();
    const S = this.scale;

    // Prevent singular matrix from skipping Canvas2D draw completely so collapse is visible
    let a = m.a;
    let b = m.b;
    let c = m.c;
    let d = m.d;
    if (Math.abs(a * d - b * c) < 0.008) {
      if (Math.abs(a) + Math.abs(c) > 0.01) {
        d += 0.02;
        b -= 0.02;
      } else {
        a += 0.02;
        d += 0.02;
      }
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    // Exact 2x2 math-to-canvas affine transform mapping image [0,1]x[0,1] into transformed unit square
    ctx.transform(S * a, -S * c, -S * b, S * d, cx + S * b, cy - S * d);

    if (this.spriteReady && this.spriteSheet) {
      const frameCount = 4;
      const frameIdx = Math.floor(time * 7) % frameCount;
      const fw = this.spriteSheet.naturalWidth / frameCount;
      const fh = this.spriteSheet.naturalHeight;
      if (tintGreen) {
        ctx.filter = 'hue-rotate(95deg) saturate(1.6) brightness(1.15)';
      }
      ctx.drawImage(this.spriteSheet, frameIdx * fw, 0, fw, fh, 0.04, 0.04, 0.92, 0.92);
    } else {
      // Crisp fallback vector mascot while image loads
      ctx.fillStyle = tintGreen ? '#10b981' : '#38bdf8';
      ctx.fillRect(0.18, 0.18, 0.64, 0.64);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0.28, 0.3, 0.44, 0.16);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0.08, 0.45, 0.12, 0.35);
    }
    ctx.restore();
  }

  private drawBasisVector(vx: number, vy: number, color: string, name: string, active: boolean): void {
    const ctx = this.ctx;
    const o = this.getOrigin();
    const tip = this.mathToScreen(vx, vy);
    const dx = tip.sx - o.cx;
    const dy = tip.sy - o.cy;
    const len = Math.hypot(dx, dy);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = active ? 18 : 11;
    ctx.lineWidth = active ? 4 : 3;
    ctx.lineCap = 'round';

    if (len > 4) {
      const angle = Math.atan2(dy, dx);
      const headLen = 13;
      const shaftEndX = tip.sx - Math.cos(angle) * (headLen * 0.7);
      const shaftEndY = tip.sy - Math.sin(angle) * (headLen * 0.7);

      ctx.beginPath();
      ctx.moveTo(o.cx, o.cy);
      ctx.lineTo(shaftEndX, shaftEndY);
      ctx.stroke();

      // Arrowhead
      ctx.beginPath();
      ctx.moveTo(tip.sx, tip.sy);
      ctx.lineTo(
        tip.sx - headLen * Math.cos(angle - Math.PI / 6),
        tip.sy - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        tip.sx - headLen * Math.cos(angle + Math.PI / 6),
        tip.sy - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();
    }

    // Draggable handle ring at tip
    ctx.beginPath();
    ctx.arc(tip.sx, tip.sy, active ? 10 : 7, 0, Math.PI * 2);
    ctx.fillStyle = active ? color : 'rgba(9, 13, 22, 0.85)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();

    // Coordinate pill next to tip
    ctx.shadowBlur = 0;
    const label = `${name} (${fmtNum(vx, 1)}, ${fmtNum(vy, 1)})`;
    ctx.font = '700 12px "Space Mono", monospace';
    const tw = ctx.measureText(label).width + 12;
    const offsetX = dx > 1 ? 14 : -tw - 14;
    const offsetY = dy <= 0 ? -24 : 12;
    const lx = Math.max(8, Math.min(this.width - tw - 8, tip.sx + offsetX));
    const ly = Math.max(8, Math.min(this.height - 26, tip.sy + offsetY));

    ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(lx, ly, tw, 22, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx + tw * 0.5, ly + 11);
    ctx.restore();
  }

  private drawParticles(particles: Particle[]): void {
    const ctx = this.ctx;
    ctx.save();
    for (const p of particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    }
    ctx.restore();
  }
}
