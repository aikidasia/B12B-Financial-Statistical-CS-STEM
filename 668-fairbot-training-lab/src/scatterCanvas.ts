import type { FairBotModel } from './ml';
import type { DataPoint, SampleInteractionMode, TestStreetObject } from './types';

export interface ScatterCallbacks {
  onTogglePoint: (id: string) => void;
  onAddPoint: (x: number, y: number) => void;
}

export class ScatterPlotCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: ScatterCallbacks;

  private width = 400;
  private height = 300;
  private dpr = 1;
  private pad = { left: 40, right: 14, top: 14, bottom: 30 };

  // Offscreen heatmap cache
  private heatCanvas: HTMLCanvasElement;
  private heatCtx: CanvasRenderingContext2D;
  private heatDirty = true;

  private hoveredId: string | null = null;
  private pulseTime = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: ScatterCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable for scatter canvas');
    this.ctx = ctx;
    this.callbacks = callbacks;

    this.heatCanvas = document.createElement('canvas');
    this.heatCanvas.width = 80;
    this.heatCanvas.height = 64;
    const hctx = this.heatCanvas.getContext('2d');
    if (!hctx) throw new Error('2D context unavailable for heatmap');
    this.heatCtx = hctx;

    this.bindEvents();
    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.floor(rect.width);
    this.height = Math.floor(rect.height);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public markBoundaryDirty(): void {
    this.heatDirty = true;
  }

  private plotRect() {
    const x0 = this.pad.left;
    const y0 = this.pad.top;
    const w = Math.max(40, this.width - this.pad.left - this.pad.right);
    const h = Math.max(40, this.height - this.pad.top - this.pad.bottom);
    return { x0, y0, w, h };
  }

  private toCanvas(fx: number, fy: number): { cx: number; cy: number } {
    const { x0, y0, w, h } = this.plotRect();
    return {
      cx: x0 + fx * w,
      cy: y0 + (1 - fy) * h,
    };
  }

  private toFeature(cx: number, cy: number): { fx: number; fy: number } {
    const { x0, y0, w, h } = this.plotRect();
    return {
      fx: Math.max(0.03, Math.min(0.97, (cx - x0) / w)),
      fy: Math.max(0.03, Math.min(0.97, 1 - (cy - y0) / h)),
    };
  }

  private latestPoints: DataPoint[] = [];
  private latestMode: SampleInteractionMode = 'toggle';

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;

      if (this.latestMode === 'toggle') {
        const hit = this.findNearestPoint(cx, cy, 20);
        if (hit) {
          this.callbacks.onTogglePoint(hit.id);
        }
      } else {
        const { x0, y0, w, h } = this.plotRect();
        if (cx >= x0 && cx <= x0 + w && cy >= y0 && cy <= y0 + h) {
          const { fx, fy } = this.toFeature(cx, cy);
          this.callbacks.onAddPoint(fx, fy);
        }
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const hit = this.findNearestPoint(cx, cy, 18);
      this.hoveredId = hit ? hit.id : null;
      this.canvas.style.cursor =
        this.latestMode === 'toggle' ? (hit ? 'pointer' : 'default') : 'crosshair';
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.hoveredId = null;
    });
  }

  private findNearestPoint(cx: number, cy: number, maxDist: number): DataPoint | null {
    let best: DataPoint | null = null;
    let bestDist = maxDist;
    for (const p of this.latestPoints) {
      const pos = this.toCanvas(p.x, p.y);
      const d = Math.hypot(pos.cx - cx, pos.cy - cy);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private rebuildHeatmap(model: FairBotModel): void {
    const gw = this.heatCanvas.width;
    const gh = this.heatCanvas.height;
    const img = this.heatCtx.createImageData(gw, gh);
    const data = img.data;

    for (let py = 0; py < gh; py++) {
      const fy = 1 - (py + 0.5) / gh;
      for (let px = 0; px < gw; px++) {
        const fx = (px + 0.5) / gw;
        const prob = model.predictProb(fx, fy);
        const idx = (py * gw + px) * 4;

        // Decision contour glow around prob = 0.5
        const distFromBoundary = Math.abs(prob - 0.5);
        if (distFromBoundary < 0.042) {
          // Crisp cyan decision curve
          data[idx] = 34;
          data[idx + 1] = 211;
          data[idx + 2] = 238;
          data[idx + 3] = Math.round(235 * (1 - distFromBoundary / 0.042));
        } else if (prob >= 0.5) {
          // Coral Hazard zone
          const strength = Math.min(1, (prob - 0.5) * 2);
          data[idx] = 244;
          data[idx + 1] = 63;
          data[idx + 2] = 94;
          data[idx + 3] = Math.round(28 + strength * 42);
        } else {
          // Emerald Safe Path zone
          const strength = Math.min(1, (0.5 - prob) * 2);
          data[idx] = 16;
          data[idx + 1] = 185;
          data[idx + 2] = 129;
          data[idx + 3] = Math.round(26 + strength * 38);
        }
      }
    }

    this.heatCtx.putImageData(img, 0, 0);
    this.heatDirty = false;
  }

  public render(
    dt: number,
    model: FairBotModel,
    points: DataPoint[],
    mode: SampleInteractionMode,
    activeTestObj: TestStreetObject | null,
    showNoiseHints: boolean
  ): void {
    this.latestPoints = points;
    this.latestMode = mode;
    this.pulseTime += dt;

    if (this.heatDirty) {
      this.rebuildHeatmap(model);
    }

    const ctx = this.ctx;
    const { x0, y0, w, h } = this.plotRect();

    // Clear background
    ctx.fillStyle = '#0B1221';
    ctx.fillRect(0, 0, this.width, this.height);

    // Draw cached decision region heatmap
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.heatCanvas, x0, y0, w, h);
    ctx.restore();

    // Weather zone divider (x = 0.5)
    const midX = x0 + w * 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midX, y0);
    ctx.lineTo(midX, y0 + h);
    ctx.stroke();
    ctx.restore();

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const gx = x0 + (w * i) / 4;
      const gy = y0 + (h * i) / 4;
      ctx.beginPath();
      ctx.moveTo(gx, y0);
      ctx.lineTo(gx, y0 + h);
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + w, gy);
      ctx.stroke();
    }

    // Weather zone watermark tags
    ctx.font = '700 10px ChakraPetch, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(34, 211, 238, 0.72)';
    ctx.fillText('🌧 RAINY / LOW CONTRAST', x0 + 6, y0 + 13);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
    ctx.fillText('☀ SUNNY / HIGH CONTRAST', x0 + w - 6, y0 + 13);

    // Plot border
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x0, y0, w, h);

    // Draw training data points
    for (const p of points) {
      const { cx, cy } = this.toCanvas(p.x, p.y);
      const isHover = p.id === this.hoveredId;
      const r = isHover ? 7.5 : 5.8;

      ctx.save();

      // Weather halo ring
      if (p.active) {
        ctx.strokeStyle = p.weather === 'rainy' ? 'rgba(34, 211, 238, 0.85)' : 'rgba(245, 158, 11, 0.75)';
        ctx.lineWidth = isHover ? 2.2 : 1.4;
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.2;
      }

      if (p.label === 0) {
        // Safe Path: Emerald Circle
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        if (p.active) {
          ctx.fillStyle = '#10B981';
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
          ctx.fill();
        }
        ctx.stroke();
      } else {
        // Hazard: Coral Triangle
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 1.15);
        ctx.lineTo(cx + r * 1.05, cy + r * 0.85);
        ctx.lineTo(cx - r * 1.05, cy + r * 0.85);
        ctx.closePath();
        if (p.active) {
          ctx.fillStyle = '#F43F5E';
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
          ctx.fill();
        }
        ctx.stroke();
      }

      // Noise outlier indicator (shown when unlocked or hovered)
      if (p.isNoise && p.active && (showNoiseHints || isHover)) {
        ctx.strokeStyle = '#F59E0B';
        ctx.setLineDash([2, 2]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    // Draw live scanning reticle for active test street object
    if (activeTestObj) {
      const { cx, cy } = this.toCanvas(activeTestObj.featureX, activeTestObj.featureY);
      const pulse = 1 + Math.sin(this.pulseTime * 9) * 0.18;
      const isErr = activeTestObj.outcome === 'FP' || activeTestObj.outcome === 'FN';
      const color = isErr ? '#F43F5E' : '#22D3EE';

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 12 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Crosshairs
      ctx.beginPath();
      ctx.moveTo(cx - 17, cy);
      ctx.lineTo(cx - 7, cy);
      ctx.moveTo(cx + 7, cy);
      ctx.lineTo(cx + 17, cy);
      ctx.moveTo(cx, cy - 17);
      ctx.lineTo(cx, cy - 7);
      ctx.moveTo(cx, cy + 7);
      ctx.lineTo(cx, cy + 17);
      ctx.stroke();

      // Label tag
      const tag = activeTestObj.outcome ? `${activeTestObj.outcome}` : 'SCAN';
      ctx.font = '700 10px ChakraPetch, sans-serif';
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.fillText(tag, Math.min(x0 + w - 34, cx + 14), Math.max(y0 + 12, cy - 8));
      ctx.restore();
    }

    // Axis labels
    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px SpaceMono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Camera Contrast (0% Dark → 100% Bright)', x0 + w / 2, this.height - 8);

    ctx.save();
    ctx.translate(13, y0 + h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText('Edge Clarity / Glare', 0, 0);
    ctx.restore();
  }
}
