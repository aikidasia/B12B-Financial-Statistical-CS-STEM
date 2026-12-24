import { EVENT_SHOCKS } from '../sim/config';
import type { SimPoint, SimSnapshot } from '../types';

export class DashboardChartRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 600;
  private height = 400;
  private dpr = 1;
  private hoverX: number | null = null;
  private animPhase = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.hoverX = e.clientX - rect.left;
    });
    this.canvas.addEventListener('pointerleave', () => {
      this.hoverX = null;
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.hoverX = e.clientX - rect.left;
    });
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(180, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  public render(snap: SimSnapshot, dtSec: number): void {
    this.animPhase += dtSec;
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const W = this.width;
    const H = this.height;
    const compact = H < 290 || W < 500;

    // Background
    ctx.fillStyle = '#0c1526';
    ctx.fillRect(0, 0, W, H);

    // Chart layout: Top panel = SIR Population Curves, Bottom panel = ICU Demand vs Capacity
    const padLeft = compact ? 40 : 52;
    const padRight = compact ? 14 : 20;
    const padTop = compact ? 22 : 28;
    const padBottom = compact ? 22 : 26;
    const gapBetween = compact ? 18 : 24;

    const innerW = Math.max(100, W - padLeft - padRight);
    const availH = Math.max(110, H - padTop - padBottom - gapBetween);
    const sirH = Math.round(availH * 0.62);
    const icuH = availH - sirH;

    const sirTop = padTop;
    const sirBottom = sirTop + sirH;
    const icuTop = sirBottom + gapBetween;
    const icuBottom = icuTop + icuH;

    const totalWeeks = snap.totalWeeks;
    const xOfWeek = (wk: number) => padLeft + (wk / totalWeeks) * innerW;

    // 1. Draw Scheduled Event Shock vertical bands across both panels
    for (const sh of EVENT_SHOCKS) {
      const x1 = xOfWeek(sh.startWeek);
      const x2 = xOfWeek(Math.min(totalWeeks, sh.startWeek + sh.durationWeeks));
      const isActive = snap.week >= sh.startWeek && snap.week < sh.startWeek + sh.durationWeeks;
      ctx.fillStyle = isActive ? 'rgba(245, 158, 11, 0.14)' : 'rgba(148, 163, 184, 0.055)';
      ctx.fillRect(x1, sirTop, x2 - x1, sirH);
      ctx.fillRect(x1, icuTop, x2 - x1, icuH);

      // Top label tag
      ctx.save();
      ctx.font = `700 ${compact ? 9 : 10}px "Space Mono", monospace`;
      ctx.fillStyle = isActive ? '#fcd34d' : '#64748b';
      ctx.textAlign = 'center';
      ctx.fillText(sh.shortLabel, (x1 + x2) * 0.5, sirTop - 7);
      ctx.restore();
    }

    // 2. Gridlines & Axes for SIR panel
    ctx.strokeStyle = 'rgba(51, 75, 114, 0.45)';
    ctx.lineWidth = 1;
    ctx.font = `400 ${compact ? 9 : 10}px "Space Mono", monospace`;
    ctx.fillStyle = '#7b92b2';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    const sirTicks = [0, 25, 50, 75, 100];
    for (const pct of sirTicks) {
      const y = sirBottom - (pct / 100) * sirH;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + innerW, y);
      ctx.stroke();
      ctx.fillText(`${pct}%`, padLeft - 6, y);
    }

    // Vertical week gridlines (every 2 weeks or 4 weeks)
    const wkStep = compact ? 4 : 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let wk = 0; wk <= totalWeeks; wk += wkStep) {
      const x = xOfWeek(wk);
      ctx.beginPath();
      ctx.moveTo(x, sirTop);
      ctx.lineTo(x, sirBottom);
      ctx.moveTo(x, icuTop);
      ctx.lineTo(x, icuBottom);
      ctx.stroke();
      ctx.fillText(`W${wk}`, x, icuBottom + 6);
    }

    // Herd Immunity Threshold dashed line on SIR panel
    const herdY = sirBottom - (snap.herdThresholdPct / 100) * sirH;
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padLeft, herdY);
    ctx.lineTo(padLeft + innerW, herdY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `700 ${compact ? 9 : 10}px "Space Mono", monospace`;
    ctx.fillStyle = 'rgba(94, 234, 212, 0.85)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`HERD IMMUNITY ${Math.round(snap.herdThresholdPct)}%`, padLeft + innerW - 4, herdY - 3);
    ctx.restore();

    // 3. Draw SIR Curves (or animated preview curves on title screen)
    const pts: SimPoint[] =
      snap.screen === 'title' ? this.buildTitlePreviewCurves(totalWeeks) : snap.history;
    const N = snap.population;

    const yOfPct = (count: number) => sirBottom - Math.min(1, Math.max(0, count / N)) * sirH;

    // Subtle area fill under Infected curve
    this.drawAreaCurve(
      pts,
      (p) => xOfWeek(p.week),
      (p) => yOfPct(p.I),
      sirBottom,
      'rgba(251, 113, 133, 0.24)',
      'rgba(251, 113, 133, 0.02)'
    );

    // Subtle area fill under Recovered/Immune curve
    this.drawAreaCurve(
      pts,
      (p) => xOfWeek(p.week),
      (p) => yOfPct(p.R),
      sirBottom,
      'rgba(45, 212, 191, 0.14)',
      'rgba(45, 212, 191, 0.01)'
    );

    // Stroke S, R, I curves
    this.drawSmoothLine(pts, (p) => xOfWeek(p.week), (p) => yOfPct(p.S), '#38bdf8', 2.2);
    this.drawSmoothLine(pts, (p) => xOfWeek(p.week), (p) => yOfPct(p.R), '#2dd4bf', 2.2);
    this.drawSmoothLine(pts, (p) => xOfWeek(p.week), (p) => yOfPct(p.I), '#fb7185', 2.8);

    // Forecast dashed extension for Infected (playing mode)
    if (snap.screen !== 'title' && snap.forecast.length > 1) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      this.drawSmoothLine(
        snap.forecast,
        (p) => xOfWeek(p.week),
        (p) => yOfPct(p.I),
        'rgba(251, 113, 133, 0.72)',
        2.0
      );
      ctx.restore();
    }

    // 4. ICU Demand vs Capacity Sub-Chart
    const maxIcuObserved = Math.max(
      snap.icuCapacity * 1.45,
      snap.peakIcu * 1.15,
      ...snap.forecast.map((f) => f.icu * 1.1)
    );
    const icuMax = Math.ceil(maxIcuObserved / 40) * 40;
    const yOfIcu = (beds: number) => icuBottom - Math.min(1, Math.max(0, beds / icuMax)) * icuH;
    const capY = yOfIcu(snap.icuCapacity);

    // Danger zone tint above ICU capacity
    ctx.fillStyle = 'rgba(239, 68, 68, 0.09)';
    ctx.fillRect(padLeft, icuTop, innerW, Math.max(0, capY - icuTop));

    // ICU panel header & Y ticks
    ctx.font = `700 ${compact ? 9 : 10}px "Chakra Petch", sans-serif`;
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('ICU DEMAND vs. CAPACITY (160 BEDS)', padLeft, icuTop - 4);

    ctx.font = `400 ${compact ? 9 : 10}px "Space Mono", monospace`;
    ctx.fillStyle = '#7b92b2';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const icuTicks = [0, snap.icuCapacity, icuMax];
    for (const val of icuTicks) {
      const y = yOfIcu(val);
      ctx.strokeStyle =
        val === snap.icuCapacity ? 'rgba(239, 68, 68, 0.85)' : 'rgba(51, 75, 114, 0.45)';
      ctx.lineWidth = val === snap.icuCapacity ? 1.6 : 1;
      ctx.save();
      if (val === snap.icuCapacity) ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + innerW, y);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = val === snap.icuCapacity ? '#fca5a5' : '#7b92b2';
      ctx.fillText(`${Math.round(val)}`, padLeft - 6, y);
    }

    // ICU area fill & stroke
    const icuColor = snap.rollingRestrictions ? '#ef4444' : '#f59e0b';
    this.drawAreaCurve(
      pts,
      (p) => xOfWeek(p.week),
      (p) => yOfIcu(p.icu),
      icuBottom,
      snap.rollingRestrictions ? 'rgba(239, 68, 68, 0.32)' : 'rgba(245, 158, 11, 0.25)',
      'rgba(245, 158, 11, 0.02)'
    );
    this.drawSmoothLine(pts, (p) => xOfWeek(p.week), (p) => yOfIcu(p.icu), icuColor, 2.4);

    // ICU forecast dashed extension
    if (snap.screen !== 'title' && snap.forecast.length > 1) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      this.drawSmoothLine(
        snap.forecast,
        (p) => xOfWeek(p.week),
        (p) => yOfIcu(p.icu),
        'rgba(245, 158, 11, 0.72)',
        1.9
      );
      ctx.restore();
    }

    // 5. Current Week Playhead & Glowing Live Dots
    if (snap.screen !== 'title' && pts.length > 0) {
      const last = pts[pts.length - 1];
      const cx = xOfWeek(last.week);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, sirTop);
      ctx.lineTo(cx, sirBottom);
      ctx.moveTo(cx, icuTop);
      ctx.lineTo(cx, icuBottom);
      ctx.stroke();

      this.drawDot(cx, yOfPct(last.S), '#38bdf8');
      this.drawDot(cx, yOfPct(last.R), '#2dd4bf');
      this.drawDot(cx, yOfPct(last.I), '#fb7185', true);
      this.drawDot(cx, yOfIcu(last.icu), icuColor, snap.rollingRestrictions);
    }

    // 6. Interactive Hover Scrub Tooltip (desktop / tap inspect)
    if (
      snap.screen !== 'title' &&
      this.hoverX !== null &&
      this.hoverX >= padLeft &&
      this.hoverX <= padLeft + innerW &&
      pts.length > 1
    ) {
      const targetWeek = ((this.hoverX - padLeft) / innerW) * totalWeeks;
      let nearest = pts[0];
      let bestDist = Infinity;
      for (const p of pts) {
        const d = Math.abs(p.week - targetWeek);
        if (d < bestDist) {
          bestDist = d;
          nearest = p;
        }
      }
      if (bestDist <= 1.2) {
        const hx = xOfWeek(nearest.week);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, sirTop);
        ctx.lineTo(hx, icuBottom);
        ctx.stroke();

        const boxW = 148;
        const boxH = 74;
        const bx = hx + 12 + boxW > padLeft + innerW ? hx - boxW - 12 : hx + 12;
        const by = sirTop + 8;

        ctx.fillStyle = 'rgba(13, 22, 39, 0.94)';
        ctx.strokeStyle = '#36527f';
        ctx.lineWidth = 1;
        this.roundRect(bx, by, boxW, boxH, 7);
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 10px "Space Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#ecf3fc';
        ctx.fillText(`WEEK ${nearest.week.toFixed(1)} · Rt ${nearest.rt.toFixed(2)}`, bx + 9, by + 7);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(`S: ${((nearest.S / N) * 100).toFixed(1)}%`, bx + 9, by + 23);
        ctx.fillStyle = '#fb7185';
        ctx.fillText(`I: ${Math.round(nearest.I).toLocaleString()} (${((nearest.I / N) * 100).toFixed(1)}%)`, bx + 9, by + 37);
        ctx.fillStyle = '#2dd4bf';
        ctx.fillText(`R: ${((nearest.R / N) * 100).toFixed(1)}% · ICU ${Math.round(nearest.icu)}`, bx + 9, by + 51);
      }
    }

    // Panel borders
    ctx.strokeStyle = 'rgba(51, 75, 114, 0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(padLeft, sirTop, innerW, sirH);
    ctx.strokeRect(padLeft, icuTop, innerW, icuH);

    ctx.restore();
  }

  private drawSmoothLine<T>(
    pts: T[],
    getX: (p: T) => number,
    getY: (p: T) => number,
    color: string,
    lineWidth: number
  ): void {
    if (pts.length < 2) return;
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(getX(pts[0]), getY(pts[0]));
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const mx = (getX(prev) + getX(curr)) * 0.5;
      const my = (getY(prev) + getY(curr)) * 0.5;
      ctx.quadraticCurveTo(getX(prev), getY(prev), mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(getX(last), getY(last));
    ctx.stroke();
  }

  private drawAreaCurve<T>(
    pts: T[],
    getX: (p: T) => number,
    getY: (p: T) => number,
    baseY: number,
    topColor: string,
    bottomColor: string
  ): void {
    if (pts.length < 2) return;
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, baseY - 200, 0, baseY);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(getX(pts[0]), baseY);
    for (const p of pts) {
      ctx.lineTo(getX(p), getY(p));
    }
    ctx.lineTo(getX(pts[pts.length - 1]), baseY);
    ctx.closePath();
    ctx.fill();
  }

  private drawDot(x: number, y: number, color: string, pulse = false): void {
    const ctx = this.ctx;
    if (pulse) {
      const r = 6 + Math.sin(this.animPhase * 6) * 2;
      ctx.fillStyle = `${color}38`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09111e';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  private roundRect(x: number, y: number, w: number, h: number, r: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /** Animated live SIR curve backdrop for Title Screen */
  private buildTitlePreviewCurves(totalWeeks: number): SimPoint[] {
    const pts: SimPoint[] = [];
    const N = 100_000;
    const shift = Math.sin(this.animPhase * 0.7) * 0.22;
    let s = 91_000;
    let i = 350;
    let r = 8_650;
    let icu = 6;
    const beta = (0.31 + shift * 0.04);
    const gamma = 0.145;
    for (let wk = 0; wk <= totalWeeks; wk += 0.5) {
      pts.push({ week: wk, S: s, I: i, R: r, icu, rt: (beta / gamma) * (s / N) });
      const dt = 3.5;
      const inf = (beta * s * i) / N;
      const rec = gamma * i;
      const vax = 260 * (s / (s + 5000));
      s = Math.max(0, s - (inf + vax) * dt);
      i = Math.max(0, i + (inf - rec) * dt);
      r = Math.max(0, N - s - i);
      icu += (i * 0.018 - icu) * 0.45;
    }
    return pts;
  }
}
