import { REGIME_META, STARTING_CAPITAL, TOTAL_YEARS } from './simulation';
import type { HistoryPoint, SimulationSnapshot, WeatherRegime } from './types';

function formatMoneyShort(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1000) return `$${Math.round(v / 1000)}k`;
  return `$${Math.round(v)}`;
}

function formatMoneyFull(v: number): string {
  return `$${Math.round(v).toLocaleString('en-US')}`;
}

export class DualLineChartRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 640;
  private height = 280;
  private hoverIndex: number | null = null;
  private lastSnapshot: SimulationSnapshot | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context for chart canvas');
    this.ctx = ctx;

    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerMove);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
  }

  public dispose(): void {
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerMove);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.lastSnapshot || this.lastSnapshot.history.length < 2) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const padL = 56;
    const padR = 34;
    const plotW = Math.max(10, rect.width - padL - padR);
    const frac = Math.max(0, Math.min(1, (x - padL) / plotW));
    const targetYear = frac * TOTAL_YEARS;

    let bestIdx = 0;
    let bestDist = Infinity;
    const hist = this.lastSnapshot.history;
    for (let i = 0; i < hist.length; i++) {
      const d = Math.abs(hist[i].yearFraction - targetYear);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    this.hoverIndex = bestIdx;
    this.render(this.lastSnapshot);
  };

  private onPointerLeave = (): void => {
    if (this.hoverIndex !== null) {
      this.hoverIndex = null;
      if (this.lastSnapshot) this.render(this.lastSnapshot);
    }
  };

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(220, Math.floor(rect.width));
    const h = Math.max(140, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.lastSnapshot) {
      this.render(this.lastSnapshot);
    }
  }

  public render(snap: SimulationSnapshot): void {
    this.lastSnapshot = snap;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const hist = snap.history;

    ctx.clearRect(0, 0, w, h);

    const padL = 56;
    const padR = 34;
    const padT = 18;
    const padB = 30;
    const plotW = Math.max(40, w - padL - padR);
    const plotH = Math.max(40, h - padT - padB);

    // Determine Y-axis bounds dynamically with clean floor/ceiling
    let maxVal = STARTING_CAPITAL * 1.45;
    let minVal = STARTING_CAPITAL * 0.4;
    for (const pt of hist) {
      if (pt.nominal > maxVal) maxVal = pt.nominal;
      if (pt.real > maxVal) maxVal = pt.real;
      if (pt.real < minVal) minVal = pt.real;
      if (pt.nominal < minVal) minVal = pt.nominal;
    }
    maxVal = Math.ceil((maxVal * 1.1) / 25000) * 25000;
    minVal = Math.max(0, Math.floor((minVal * 0.85) / 25000) * 25000);
    const spanY = Math.max(25000, maxVal - minVal);

    const xForYear = (yr: number) => padL + (yr / TOTAL_YEARS) * plotW;
    const yForVal = (val: number) => padT + plotH - ((val - minVal) / spanY) * plotH;

    // 1. Shaded weather regime bands along elapsed timeline
    if (hist.length > 1) {
      let segStart = 0;
      for (let i = 1; i <= hist.length; i++) {
        const curRegime: WeatherRegime | null = i < hist.length ? hist[i].regime : null;
        if (curRegime !== hist[segStart].regime || i === hist.length) {
          const rMeta = REGIME_META[hist[segStart].regime];
          if (hist[segStart].regime !== 'calm') {
            const x0 = xForYear(hist[segStart].yearFraction);
            const x1 = xForYear(hist[Math.min(i, hist.length - 1)].yearFraction);
            ctx.fillStyle = rMeta.bg;
            ctx.fillRect(x0, padT, Math.max(1, x1 - x0), plotH);
          }
          segStart = i;
        }
      }
    }

    // 2. Horizontal grid lines & Y labels
    ctx.save();
    ctx.font = '700 11px "Space Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const gridSteps = 4;
    for (let i = 0; i <= gridSteps; i++) {
      const val = minVal + (spanY * i) / gridSteps;
      const y = yForVal(val);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();

      ctx.fillStyle = 'rgba(186, 206, 232, 0.78)';
      ctx.fillText(formatMoneyShort(val), padL - 8, y);
    }

    // 3. $100k Starting Purchasing Power baseline
    const baseLineY = yForVal(STARTING_CAPITAL);
    if (baseLineY >= padT && baseLineY <= padT + plotH) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padL, baseLineY);
      ctx.lineTo(padL + plotW, baseLineY);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = 'rgba(250, 204, 21, 0.8)';
      ctx.textAlign = 'left';
      ctx.font = '700 10px "Space Mono", monospace';
      ctx.fillText('Year 0 ($100k)', padL + 6, baseLineY - 8);
    }

    // 4. X-axis labels (Years & Ages)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '700 11px "Space Mono", monospace';
    for (let yr = 0; yr <= TOTAL_YEARS; yr += 5) {
      const x = xForYear(yr);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();

      ctx.fillStyle = 'rgba(186, 206, 232, 0.78)';
      const ageLabel = snap.startAge + yr;
      ctx.fillText(`Y${yr} (${ageLabel})`, x, padT + plotH + 8);
    }
    ctx.restore();

    if (hist.length < 1) return;

    // 5. Shaded "Inflation Erosion Gap" between Nominal and Real lines
    if (hist.length > 1) {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < hist.length; i++) {
        const x = xForYear(hist[i].yearFraction);
        const y = yForVal(hist[i].nominal);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = hist.length - 1; i >= 0; i--) {
        const x = xForYear(hist[i].yearFraction);
        const y = yForVal(hist[i].real);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.13)';
      ctx.fill();
      ctx.restore();
    }

    // 6. Nominal Value line (dashed sky-silver)
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = 'rgba(148, 197, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    hist.forEach((pt, idx) => {
      const x = xForYear(pt.yearFraction);
      const y = yForVal(pt.nominal);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();

    // 7. Inflation-Adjusted Purchasing Power (Real) glowing primary line
    ctx.save();
    const lastPt = hist[hist.length - 1];
    const isUp = lastPt.real >= STARTING_CAPITAL;
    const realStroke = isUp ? '#10b981' : '#f43f5e';
    const realGlow = isUp ? 'rgba(16, 185, 129, 0.55)' : 'rgba(244, 63, 94, 0.55)';

    // Area fill under Real line
    if (hist.length > 1) {
      const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      areaGrad.addColorStop(0, isUp ? 'rgba(16, 185, 129, 0.24)' : 'rgba(244, 63, 94, 0.22)');
      areaGrad.addColorStop(1, 'rgba(7, 15, 28, 0.0)');
      ctx.beginPath();
      hist.forEach((pt, idx) => {
        const x = xForYear(pt.yearFraction);
        const y = yForVal(pt.real);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(xForYear(lastPt.yearFraction), padT + plotH);
      ctx.lineTo(xForYear(hist[0].yearFraction), padT + plotH);
      ctx.closePath();
      ctx.fillStyle = areaGrad;
      ctx.fill();
    }

    ctx.strokeStyle = realStroke;
    ctx.lineWidth = 3;
    ctx.shadowColor = realGlow;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    hist.forEach((pt, idx) => {
      const x = xForYear(pt.yearFraction);
      const y = yForVal(pt.real);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();

    // 8. Storm & decision markers
    for (const pt of hist) {
      if (pt.decision || pt.stormEvent) {
        const x = xForYear(pt.yearFraction);
        const y = yForVal(pt.real);
        ctx.save();
        let dotColor = '#f43f5e';
        if (pt.decision === 'rebalance') dotColor = '#10b981';
        else if (pt.decision === 'ride_out') dotColor = '#38bdf8';
        else if (pt.decision === 'panic_sell') dotColor = '#f59e0b';

        ctx.fillStyle = dotColor;
        ctx.strokeStyle = '#07111f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 9. Live glowing endpoint beacon
    const endX = xForYear(lastPt.yearFraction);
    const endY = yForVal(lastPt.real);
    ctx.save();
    ctx.fillStyle = realStroke;
    ctx.shadowColor = realGlow;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(endX, endY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 10. Interactive Hover / Tap Tooltip
    if (this.hoverIndex !== null && hist[this.hoverIndex]) {
      this.drawTooltip(ctx, hist[this.hoverIndex], xForYear, yForVal, padT, plotH, w);
    }
  }

  private drawTooltip(
    ctx: CanvasRenderingContext2D,
    pt: HistoryPoint,
    xForYear: (yr: number) => number,
    yForVal: (v: number) => number,
    padT: number,
    plotH: number,
    canvasW: number
  ): void {
    const x = xForYear(pt.yearFraction);
    const yReal = yForVal(pt.real);

    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.38)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, padT + plotH);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, yReal, 4.5, 0, Math.PI * 2);
    ctx.fill();

    const boxW = 166;
    const boxH = 66;
    const bx = x + 12 + boxW > canvasW ? x - boxW - 12 : x + 12;
    const by = Math.max(padT + 4, Math.min(padT + plotH - boxH - 4, yReal - boxH / 2));

    ctx.fillStyle = 'rgba(7, 17, 31, 0.94)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 11px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`Yr ${pt.yearFraction.toFixed(1)} · Age ${Math.floor(pt.age)}`, bx + 10, by + 8);

    ctx.fillStyle = '#34d399';
    ctx.fillText(`Real: ${formatMoneyFull(pt.real)}`, bx + 10, by + 27);

    ctx.fillStyle = '#93c5fd';
    ctx.fillText(`Nom:  ${formatMoneyFull(pt.nominal)}`, bx + 10, by + 44);
    ctx.restore();
  }
}
