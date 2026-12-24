import { ASSET_KEYS, ASSET_META } from './simulation';
import type { Allocation, AssetKey } from './types';

export class PieChartRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private size = 148;
  private highlighted: AssetKey | null = null;
  private lastAllocation: Allocation | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context for pie chart');
    this.ctx = ctx;
    this.resize();
  }

  public setHighlight(key: AssetKey | null): void {
    this.highlighted = key;
    if (this.lastAllocation) {
      this.render(this.lastAllocation);
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const s = Math.max(96, Math.floor(Math.min(rect.width || 148, rect.height || 148)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.size = s;
    this.canvas.width = Math.round(s * dpr);
    this.canvas.height = Math.round(s * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.lastAllocation) {
      this.render(this.lastAllocation);
    }
  }

  public render(allocation: Allocation): void {
    this.lastAllocation = allocation;
    const ctx = this.ctx;
    const s = this.size;
    const cx = s / 2;
    const cy = s / 2;
    const outerR = s * 0.45;
    const innerR = s * 0.27;

    ctx.clearRect(0, 0, s, s);

    // Subtle outer observatory telemetry ring
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    let startAngle = -Math.PI / 2;
    for (const key of ASSET_KEYS) {
      const pct = allocation[key];
      if (pct <= 0) continue;
      const sweep = (pct / 100) * Math.PI * 2;
      const endAngle = startAngle + sweep;
      const meta = ASSET_META[key];
      const isHi = this.highlighted === key;

      ctx.save();
      const radiusBoost = isHi ? 4 : 0;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR + radiusBoost, startAngle, endAngle);
      ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
      ctx.closePath();

      ctx.fillStyle = meta.color;
      if (isHi) {
        ctx.shadowColor = meta.glow;
        ctx.shadowBlur = 14;
      }
      ctx.fill();

      ctx.strokeStyle = '#07111f';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      startAngle = endAngle;
    }

    // Center dark observatory core
    ctx.save();
    ctx.fillStyle = 'rgba(7, 17, 31, 0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy, innerR - 1, 0, Math.PI * 2);
    ctx.fill();

    // Dominant slice or 100% label in center
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (this.highlighted) {
      const m = ASSET_META[this.highlighted];
      ctx.font = '700 16px "Space Mono", monospace';
      ctx.fillStyle = m.color;
      ctx.fillText(`${allocation[this.highlighted]}%`, cx, cy - 6);
      ctx.font = '600 10px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(m.shortLabel, cx, cy + 11);
    } else {
      let topKey: AssetKey = 'indexFund';
      for (const k of ASSET_KEYS) {
        if (allocation[k] > allocation[topKey]) topKey = k;
      }
      ctx.font = '700 15px "Space Mono", monospace';
      ctx.fillStyle = ASSET_META[topKey].color;
      ctx.fillText(`${allocation[topKey]}%`, cx, cy - 6);
      ctx.font = '600 10px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(ASSET_META[topKey].shortLabel, cx, cy + 11);
    }
    ctx.restore();
  }
}
