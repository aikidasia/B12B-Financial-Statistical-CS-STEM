import { GRAPH_MAX_CUPS, GRAPH_MAX_DOLLARS, formatMoney } from './econ';
import type { EconomicsSnapshot } from './types';

export interface GraphRenderOptions {
  econ: EconomicsSnapshot;
  time: number;
  hoverCups: number | null;
  simProgressCups: number | null; // Animated cups sold sweep during day run
  supplyHikeActive: boolean;
}

const COLORS = {
  bgPaper: '#FFFBF2',
  gridLine: 'rgba(92, 61, 46, 0.11)',
  axisLine: '#5C3D2E',
  axisText: '#6B4C3B',
  revenue: '#1B9A67',
  revenueGlow: 'rgba(27, 154, 103, 0.25)',
  totalCost: '#D64D45',
  totalCostHike: '#C42E28',
  fixedCost: 'rgba(138, 92, 68, 0.45)',
  lossFill: 'rgba(214, 77, 69, 0.13)',
  profitFill: 'rgba(27, 154, 103, 0.16)',
  breakEvenGold: '#F4A623',
  breakEvenStroke: '#3E2723',
  demandMarker: '#2B5B84',
  pillBg: '#2F201A',
  pillText: '#FFFBF2',
};

export class BreakEvenGraphRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 600;
  private height = 360;
  private dpr = 1;

  // Plot area bounds in CSS pixels
  public plotLeft = 56;
  public plotRight = 580;
  public plotTop = 28;
  public plotBottom = 314;

  // Smoothed animated values for satisfying live curve motion
  private animPrice = 5.0;
  private animFixed = 90;
  private animVar = 2.2;
  private animDemand = 52;
  private initialized = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context for BreakEvenGraph');
    this.ctx = ctx;
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);

    const compact = this.width < 440 || this.height < 230;
    this.plotLeft = compact ? 44 : 56;
    this.plotRight = this.width - (compact ? 14 : 22);
    this.plotTop = compact ? 22 : 28;
    this.plotBottom = this.height - (compact ? 32 : 40);
  }

  clientToCups(clientX: number, clientY: number): number | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (
      x < this.plotLeft - 6 ||
      x > this.plotRight + 6 ||
      y < this.plotTop - 6 ||
      y > this.plotBottom + 6
    ) {
      return null;
    }
    const t = Math.max(0, Math.min(1, (x - this.plotLeft) / Math.max(1, this.plotRight - this.plotLeft)));
    return Math.round(t * GRAPH_MAX_CUPS);
  }

  private xForCups(cups: number): number {
    const clamped = Math.max(0, Math.min(GRAPH_MAX_CUPS, cups));
    return this.plotLeft + (clamped / GRAPH_MAX_CUPS) * (this.plotRight - this.plotLeft);
  }

  private yForDollars(dollars: number): number {
    const clamped = Math.max(0, Math.min(GRAPH_MAX_DOLLARS, dollars));
    return this.plotBottom - (clamped / GRAPH_MAX_DOLLARS) * (this.plotBottom - this.plotTop);
  }

  render(opts: GraphRenderOptions, dt: number): void {
    const { econ, time, hoverCups, simProgressCups, supplyHikeActive } = opts;

    if (!this.initialized) {
      this.animPrice = econ.price;
      this.animFixed = econ.dailyFixedCost;
      this.animVar = econ.variableCostPerCup;
      this.animDemand = econ.projectedDemand;
      this.initialized = true;
    } else {
      const k = Math.min(1, dt * 14);
      this.animPrice += (econ.price - this.animPrice) * k;
      this.animFixed += (econ.dailyFixedCost - this.animFixed) * k;
      this.animVar += (econ.variableCostPerCup - this.animVar) * k;
      this.animDemand += (econ.projectedDemand - this.animDemand) * k;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Warm cream paper background
    ctx.fillStyle = COLORS.bgPaper;
    ctx.fillRect(0, 0, this.width, this.height);

    const compact = this.width < 440 || this.height < 230;
    const plotW = this.plotRight - this.plotLeft;
    const plotH = this.plotBottom - this.plotTop;

    // 1. Subtle graph paper grid
    ctx.lineWidth = 1;
    ctx.strokeStyle = COLORS.gridLine;
    ctx.font = `${compact ? 10 : 11}px "SpaceMono", monospace`;
    ctx.fillStyle = COLORS.axisText;

    // Horizontal grid lines ($0..$700)
    const yStep = compact ? 140 : 100;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let d = 0; d <= GRAPH_MAX_DOLLARS; d += yStep) {
      const y = this.yForDollars(d);
      ctx.beginPath();
      ctx.moveTo(this.plotLeft, y);
      ctx.lineTo(this.plotRight, y);
      ctx.stroke();
      ctx.fillText(`$${d}`, this.plotLeft - 7, y);
    }

    // Vertical grid lines (0..120 cups)
    const xStep = compact ? 30 : 20;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let q = 0; q <= GRAPH_MAX_CUPS; q += xStep) {
      const x = this.xForCups(q);
      ctx.beginPath();
      ctx.moveTo(x, this.plotTop);
      ctx.lineTo(x, this.plotBottom);
      ctx.stroke();
      ctx.fillText(`${q}`, x, this.plotBottom + 6);
    }

    // Axis titles
    ctx.font = `bold ${compact ? 10 : 11}px "VarelaRound", sans-serif`;
    ctx.fillStyle = COLORS.axisLine;
    ctx.textAlign = 'center';
    ctx.fillText('Daily Cups Sold (Q)', this.plotLeft + plotW * 0.5, this.plotBottom + (compact ? 19 : 23));

    ctx.save();
    ctx.translate(12, this.plotTop + plotH * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Dollars ($)', 0, 0);
    ctx.restore();

    // Clip to plot box for shaded zones and lines
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.plotLeft, this.plotTop, plotW, plotH);
    ctx.clip();

    const P = this.animPrice;
    const F = this.animFixed;
    const V = this.animVar;
    const cm = P - V;
    const beQ = cm > 0.001 ? F / cm : null;
    const beY = beQ !== null ? P * beQ : null;

    // 2. Shaded Loss Zone (Red) and Profit Zone (Green)
    if (beQ === null || beQ >= GRAPH_MAX_CUPS) {
      // Entire visible domain is Loss Zone (Total Cost > Revenue)
      ctx.fillStyle = COLORS.lossFill;
      ctx.beginPath();
      ctx.moveTo(this.xForCups(0), this.yForDollars(0));
      ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(P * GRAPH_MAX_CUPS));
      ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(F + V * GRAPH_MAX_CUPS));
      ctx.lineTo(this.xForCups(0), this.yForDollars(F));
      ctx.closePath();
      ctx.fill();
    } else {
      const clampBeQ = Math.max(0, Math.min(GRAPH_MAX_CUPS, beQ));
      const beDollar = P * clampBeQ;

      // Loss Zone polygon (0 -> beQ)
      ctx.fillStyle = COLORS.lossFill;
      ctx.beginPath();
      ctx.moveTo(this.xForCups(0), this.yForDollars(0));
      ctx.lineTo(this.xForCups(clampBeQ), this.yForDollars(beDollar));
      ctx.lineTo(this.xForCups(0), this.yForDollars(F));
      ctx.closePath();
      ctx.fill();

      // Profit Zone polygon (beQ -> MAX_CUPS)
      ctx.fillStyle = COLORS.profitFill;
      ctx.beginPath();
      ctx.moveTo(this.xForCups(clampBeQ), this.yForDollars(beDollar));
      ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(P * GRAPH_MAX_CUPS));
      ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(F + V * GRAPH_MAX_CUPS));
      ctx.closePath();
      ctx.fill();

      // Subtle zone labels if spacious
      if (!compact && clampBeQ > 18) {
        ctx.font = 'bold 11px "VarelaRound", sans-serif';
        ctx.fillStyle = 'rgba(180, 50, 44, 0.65)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const lx = this.xForCups(Math.min(clampBeQ * 0.25, 16));
        const ly = this.yForDollars(F * 0.52 + (P * Math.min(clampBeQ * 0.25, 16)) * 0.45);
        ctx.fillText('LOSS', lx, ly);
      }
      if (!compact && clampBeQ < GRAPH_MAX_CUPS - 22) {
        ctx.font = 'bold 11px "VarelaRound", sans-serif';
        ctx.fillStyle = 'rgba(20, 125, 80, 0.72)';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        const pxQ = Math.min(GRAPH_MAX_CUPS - 8, clampBeQ + (GRAPH_MAX_CUPS - clampBeQ) * 0.65);
        const midDollar = (P * pxQ + (F + V * pxQ)) * 0.5;
        if (midDollar < GRAPH_MAX_DOLLARS - 35) {
          ctx.fillText('PROFIT', this.xForCups(pxQ), this.yForDollars(midDollar));
        }
      }
    }

    // 3. Fixed Cost horizontal reference line
    const yFixed = this.yForDollars(F);
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = COLORS.fixedCost;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(this.plotLeft, yFixed);
    ctx.lineTo(this.plotRight, yFixed);
    ctx.stroke();
    ctx.restore();

    if (!compact) {
      ctx.font = '10px "SpaceMono", monospace';
      ctx.fillStyle = '#8A5C44';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(`Fixed $${Math.round(F)}`, this.plotRight - 6, yFixed + 4);
    }

    // 4. Total Cost Line (Fixed + Var * Q)
    ctx.lineWidth = 3;
    ctx.strokeStyle = supplyHikeActive ? COLORS.totalCostHike : COLORS.totalCost;
    ctx.beginPath();
    ctx.moveTo(this.xForCups(0), this.yForDollars(F));
    ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(F + V * GRAPH_MAX_CUPS));
    ctx.stroke();

    // 5. Revenue Line (Price * Q)
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = COLORS.revenue;
    ctx.beginPath();
    ctx.moveTo(this.xForCups(0), this.yForDollars(0));
    ctx.lineTo(this.xForCups(GRAPH_MAX_CUPS), this.yForDollars(P * GRAPH_MAX_CUPS));
    ctx.stroke();

    // 6. Projected Daily Demand Vertical Line & Profit/Loss Gap Bar
    const demQ = Math.max(0, Math.min(GRAPH_MAX_CUPS, this.animDemand));
    const demX = this.xForCups(demQ);
    const demRevY = this.yForDollars(P * demQ);
    const demCostY = this.yForDollars(F + V * demQ);
    const isProfit = P * demQ >= F + V * demQ;

    // Vertical dashed guide to X axis
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = isProfit ? 'rgba(27, 154, 103, 0.55)' : 'rgba(214, 77, 69, 0.55)';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(demX, Math.min(demRevY, demCostY));
    ctx.lineTo(demX, this.plotBottom);
    ctx.stroke();
    ctx.restore();

    // Solid profit/loss bracket between Revenue and Total Cost at projected demand
    ctx.strokeStyle = isProfit ? COLORS.revenue : COLORS.totalCost;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(demX, demRevY);
    ctx.lineTo(demX, demCostY);
    ctx.stroke();

    // Dots on Revenue and Total Cost at demand
    this.drawDot(ctx, demX, demRevY, 5, COLORS.revenue, '#FFFBF2');
    this.drawDot(ctx, demX, demCostY, 4.5, COLORS.totalCost, '#FFFBF2');

    // 7. Animated Day-Run Sweep Dot (when simulating a day)
    if (simProgressCups !== null) {
      const sq = Math.max(0, Math.min(GRAPH_MAX_CUPS, simProgressCups));
      const sx = this.xForCups(sq);
      const sy = this.yForDollars(P * sq);
      ctx.save();
      ctx.fillStyle = 'rgba(244, 166, 35, 0.35)';
      ctx.beginPath();
      ctx.arc(sx, sy, 11, 0, Math.PI * 2);
      ctx.fill();
      this.drawDot(ctx, sx, sy, 6, '#F4A623', '#3E2723');
      ctx.restore();
    }

    // 8. Glowing Break-Even Point Intersection Node & Crosshairs
    if (beQ !== null && beY !== null && beQ <= GRAPH_MAX_CUPS && beY <= GRAPH_MAX_DOLLARS) {
      const bx = this.xForCups(beQ);
      const by = this.yForDollars(beY);
      const pulse = 1 + 0.16 * Math.sin(time * 4.2);

      // Crosshairs
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(244, 166, 35, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, this.plotBottom);
      ctx.moveTo(this.plotLeft, by);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.restore();

      // Outer pulsing glow
      ctx.fillStyle = 'rgba(244, 166, 35, 0.28)';
      ctx.beginPath();
      ctx.arc(bx, by, 13 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Inner crisp node
      this.drawDot(ctx, bx, by, 6.5, COLORS.breakEvenGold, COLORS.breakEvenStroke);
    }

    // 9. Interactive Hover Inspection Crosshair
    if (hoverCups !== null) {
      const hx = this.xForCups(hoverCups);
      ctx.save();
      ctx.strokeStyle = 'rgba(62, 39, 35, 0.35)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(hx, this.plotTop);
      ctx.lineTo(hx, this.plotBottom);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // end plot clip

    // Crisp Axis Frame (L-shape)
    ctx.strokeStyle = COLORS.axisLine;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.plotLeft, this.plotTop);
    ctx.lineTo(this.plotLeft, this.plotBottom);
    ctx.lineTo(this.plotRight, this.plotBottom);
    ctx.stroke();

    // 10. Floating Callout Pills (drawn unclipped inside canvas bounds)
    if (beQ !== null && beY !== null && beQ <= GRAPH_MAX_CUPS && beY <= GRAPH_MAX_DOLLARS) {
      const bx = this.xForCups(beQ);
      const by = this.yForDollars(beY);
      const label = `BE: ${Math.ceil(beQ)} cups (${formatMoney(beY)})`;
      this.drawCalloutPill(ctx, bx, by - 18, label, '#3E2723', '#FFD875', compact);
    } else {
      const warnText =
        econ.contributionMargin <= 0
          ? 'No Break-Even: Price ≤ Cost!'
          : `Break-Even > ${GRAPH_MAX_CUPS} cups`;
      this.drawCalloutPill(
        ctx,
        this.plotLeft + plotW * 0.5,
        this.plotTop + 18,
        warnText,
        '#B82E28',
        '#FFFBF2',
        compact
      );
    }

    // Demand pill near top of demand line (if not overlapping hover)
    if (hoverCups === null) {
      const demLabel = `Demand ${econ.projectedDemand}c · ${formatMoney(econ.projectedProfit, true)}`;
      const pillBg = econ.projectedProfit >= 0 ? '#157A51' : '#B8342E';
      const anchorY = Math.min(demRevY, demCostY) - 18;
      // Avoid colliding with BE pill if close
      const beX = beQ !== null ? this.xForCups(Math.min(GRAPH_MAX_CUPS, beQ)) : -999;
      const offsetY = Math.abs(demX - beX) < 110 ? Math.max(demRevY, demCostY) + 18 : anchorY;
      this.drawCalloutPill(ctx, demX, offsetY, demLabel, pillBg, '#FFFBF2', compact);
    } else {
      // Hover tooltip pill
      const rev = econ.price * hoverCups;
      const cost = econ.dailyFixedCost + econ.variableCostPerCup * hoverCups;
      const prof = rev - cost;
      const tip = `${hoverCups} cups · Rev ${formatMoney(rev)} · Cost ${formatMoney(cost)} · ${formatMoney(prof, true)}`;
      this.drawCalloutPill(
        ctx,
        this.xForCups(hoverCups),
        this.plotTop + 14,
        tip,
        '#2F201A',
        '#FFFBF2',
        compact
      );
    }

    // Compact legend top-left inside plot
    this.drawLegend(ctx, this.plotLeft + 8, this.plotTop + 6, compact);

    ctx.restore();
  }

  private drawDot(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    fill: string,
    stroke: string
  ): void {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawCalloutPill(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    bg: string,
    fg: string,
    compact: boolean
  ): void {
    ctx.save();
    ctx.font = `bold ${compact ? 10 : 11}px "SpaceMono", monospace`;
    const metrics = ctx.measureText(text);
    const padX = compact ? 6 : 8;
    const h = compact ? 18 : 21;
    const w = metrics.width + padX * 2;

    const clampedX = Math.max(
      this.plotLeft + w / 2 + 2,
      Math.min(this.plotRight - w / 2 - 2, x)
    );
    const clampedY = Math.max(
      this.plotTop + h / 2 + 2,
      Math.min(this.plotBottom - h / 2 - 2, y)
    );

    const rx = clampedX - w / 2;
    const ry = clampedY - h / 2;

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(rx, ry, w, h, 6);
    ctx.fill();

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, clampedX, clampedY + 0.5);
    ctx.restore();
  }

  private drawLegend(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    compact: boolean
  ): void {
    ctx.save();
    ctx.font = `bold ${compact ? 10 : 11}px "VarelaRound", sans-serif`;
    const items = [
      { label: 'Revenue', color: COLORS.revenue },
      { label: 'Total Cost', color: COLORS.totalCost },
    ];
    let cx = x;
    for (const item of items) {
      const tw = ctx.measureText(item.label).width;
      ctx.fillStyle = 'rgba(255, 251, 242, 0.88)';
      ctx.beginPath();
      ctx.roundRect(cx, y, tw + 22, 18, 5);
      ctx.fill();

      ctx.strokeStyle = item.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + 5, y + 9);
      ctx.lineTo(cx + 15, y + 9);
      ctx.stroke();

      ctx.fillStyle = COLORS.axisLine;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, cx + 18, y + 9.5);
      cx += tw + 28;
    }
    ctx.restore();
  }
}
