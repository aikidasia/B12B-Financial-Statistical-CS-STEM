import { TIER_CONFIGS, TOTAL_WEEKS } from './sim';
import type { WeekSnapshot } from './types';

export type ChartMode = 'orders' | 'inventory';

export class BullwhipChart {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private mode: ChartMode = 'orders';
  private lastHistory: WeekSnapshot[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D context for bullwhip chart');
    this.ctx = ctx;
  }

  public setMode(mode: ChartMode): void {
    this.mode = mode;
    this.render(this.lastHistory);
  }

  public getMode(): ChartMode {
    return this.mode;
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(10, Math.floor(rect.width * dpr));
    const h = Math.max(10, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.render(this.lastHistory);
  }

  public render(history: WeekSnapshot[]): void {
    this.lastHistory = history;
    const ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w < 20 || h < 20) return;

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    const padL = 32 * dpr;
    const padR = 10 * dpr;
    const padT = 8 * dpr;
    const padB = 18 * dpr;
    const plotW = Math.max(10, w - padL - padR);
    const plotH = Math.max(10, h - padT - padB);

    // Determine Y range dynamically with clean floor/ceiling
    let maxVal = this.mode === 'orders' ? 180 : 240;
    for (const snap of history) {
      if (this.mode === 'orders') {
        maxVal = Math.max(maxVal, snap.customerDemand + 20);
        for (const o of snap.orders) maxVal = Math.max(maxVal, o + 20);
      } else {
        for (const inv of snap.inventories) maxVal = Math.max(maxVal, inv + 25);
      }
    }
    maxVal = Math.ceil(maxVal / 40) * 40;

    // Subtle background grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1 * dpr;
    ctx.fillStyle = '#94a3b8';
    ctx.font = `${9 * dpr}px "Space Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    const ySteps = 3;
    for (let i = 0; i <= ySteps; i++) {
      const frac = i / ySteps;
      const y = padT + plotH * (1 - frac);
      const val = Math.round(maxVal * frac);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillText(String(val), padL - 5 * dpr, y);
    }

    // Highlight Week 15-17 bottleneck window softly
    const xForWeek = (wk: number) => padL + (wk / TOTAL_WEEKS) * plotW;
    const yForVal = (v: number) => padT + plotH * (1 - Math.max(0, Math.min(1, v / maxVal)));

    const bx0 = xForWeek(14.6);
    const bx1 = xForWeek(17.4);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.10)';
    ctx.fillRect(bx0, padT, bx1 - bx0, plotH);

    // X-axis labels
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const wk of [0, 5, 10, 15, 20, 25, 28]) {
      const x = xForWeek(wk);
      ctx.fillText(`W${wk}`, x, padT + plotH + 4 * dpr);
    }

    if (history.length > 0) {
      // Draw 4 tier series (Factory first so Retailer stays crisp on top)
      for (let t = 3; t >= 0; t--) {
        ctx.strokeStyle = TIER_CONFIGS[t].color;
        ctx.lineWidth = (t === 3 ? 2.2 : 1.7) * dpr;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < history.length; i++) {
          const snap = history[i];
          const val = this.mode === 'orders' ? snap.orders[t] : snap.inventories[t];
          const x = xForWeek(snap.week);
          const y = yForVal(val);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Customer Demand reference line in Orders mode
      if (this.mode === 'orders') {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2 * dpr;
        ctx.setLineDash([4 * dpr, 3 * dpr]);
        ctx.beginPath();
        for (let i = 0; i < history.length; i++) {
          const snap = history[i];
          const x = xForWeek(snap.week);
          const y = yForVal(snap.customerDemand);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Current week vertical indicator
      const last = history[history.length - 1];
      const cx = xForWeek(last.week);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1 * dpr;
      ctx.beginPath();
      ctx.moveTo(cx, padT);
      ctx.lineTo(cx, padT + plotH);
      ctx.stroke();
    }

    ctx.restore();
  }
}
