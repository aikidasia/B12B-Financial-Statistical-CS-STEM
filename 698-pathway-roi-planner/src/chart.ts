import { formatCurrency, PATHWAY_ORDER } from './model';
import { PathwayId, PathwayProjection, ScenarioSettings } from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export class TimelineChart {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 800;
  private height = 400;
  private dpr = 1;

  private projections: Record<PathwayId, PathwayProjection> | null = null;
  private activeId: PathwayId = 'public_uni';
  private scenario: ScenarioSettings | null = null;

  // Smoothly animated values for each pathway's 10-year curve
  private displayedCurves: Record<PathwayId, number[]> = {
    public_uni: new Array(10).fill(0),
    abroad: new Array(10).fill(0),
    vocational: new Array(10).fill(0),
    apprenticeship: new Array(10).fill(0),
  };
  private hasInitializedCurves = false;

  private hoveredYear: number | null = null;
  private selectedYear = 10;
  private animTime = 0;
  private particles: Particle[] = [];
  private onYearSelect?: (year: number) => void;

  // Chart plot bounds
  private padLeft = 68;
  private padRight = 26;
  private padTop = 34;
  private padBottom = 38;

  constructor(canvas: HTMLCanvasElement, onYearSelect?: (year: number) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context for TimelineChart');
    }
    this.ctx = ctx;
    this.onYearSelect = onYearSelect;

    this.bindPointerEvents();
    this.resize();
  }

  private bindPointerEvents(): void {
    const pickYear = (clientX: number, clientY: number): number | null => {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (
        x < this.padLeft - 14 ||
        x > this.width - this.padRight + 14 ||
        y < this.padTop - 10 ||
        y > this.height - this.padBottom + 16
      ) {
        return null;
      }
      const plotW = Math.max(1, this.width - this.padLeft - this.padRight);
      const t = Math.max(0, Math.min(1, (x - this.padLeft) / plotW));
      return Math.max(1, Math.min(10, Math.round(t * 9) + 1));
    };

    this.canvas.addEventListener('pointermove', (e) => {
      this.hoveredYear = pickYear(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.hoveredYear = null;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      const yr = pickYear(e.clientX, e.clientY);
      if (yr !== null) {
        this.selectedYear = yr;
        this.hoveredYear = yr;
        this.onYearSelect?.(yr);
      }
    });
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(80, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    this.padLeft = w < 460 ? 54 : 68;
    this.padRight = w < 460 ? 18 : 28;
    this.padTop = h < 240 ? 28 : 34;
    this.padBottom = h < 240 ? 30 : 38;
  }

  public setData(
    projections: Record<PathwayId, PathwayProjection>,
    activeId: PathwayId,
    scenario: ScenarioSettings
  ): void {
    this.projections = projections;
    this.activeId = activeId;
    this.scenario = scenario;

    if (!this.hasInitializedCurves) {
      for (const id of PATHWAY_ORDER) {
        this.displayedCurves[id] = projections[id].years.map((y) => y.cumulativeNetWorth);
      }
      this.hasInitializedCurves = true;
    }
  }

  public setSelectedYear(year: number): void {
    this.selectedYear = Math.max(1, Math.min(10, year));
  }

  public getSelectedYear(): number {
    return this.selectedYear;
  }

  public spawnCelebration(color = '#2dd4bf'): void {
    const plotW = this.width - this.padLeft - this.padRight;
    const cx = this.padLeft + plotW * 0.55;
    const cy = this.padTop + (this.height - this.padTop - this.padBottom) * 0.42;
    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * 2 * i) / 24 + Math.random() * 0.3;
      const speed = 45 + Math.random() * 110;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 25,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.45,
        color: i % 3 === 0 ? '#f8fafc' : color,
        size: 2.5 + Math.random() * 2.5,
      });
    }
  }

  public update(dt: number): void {
    this.animTime += dt;

    if (this.projections) {
      const lerp = 1 - Math.exp(-dt * 11);
      for (const id of PATHWAY_ORDER) {
        const target = this.projections[id].years;
        const curr = this.displayedCurves[id];
        for (let i = 0; i < 10; i++) {
          curr[i] += (target[i].cumulativeNetWorth - curr[i]) * lerp;
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
    }
  }

  public render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Clear with clean dark slate gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(1, '#131d31');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    if (!this.projections || !this.scenario) {
      ctx.restore();
      return;
    }

    const plotLeft = this.padLeft;
    const plotRight = this.width - this.padRight;
    const plotTop = this.padTop;
    const plotBottom = this.height - this.padBottom;
    const plotW = Math.max(10, plotRight - plotLeft);
    const plotH = Math.max(10, plotBottom - plotTop);

    // Determine Y domain across visible pathways
    let minVal = -40000;
    let maxVal = 120000;
    const visibleIds = this.scenario.showAllCurves ? PATHWAY_ORDER : [this.activeId];
    for (const id of visibleIds) {
      for (const v of this.displayedCurves[id]) {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
    }
    const rangePad = Math.max(15000, (maxVal - minVal) * 0.14);
    const yMin = Math.floor((minVal - rangePad) / 10000) * 10000;
    const yMax = Math.ceil((maxVal + rangePad) / 10000) * 10000;

    const xForYear = (yr: number): number => plotLeft + ((yr - 1) / 9) * plotW;
    const yForVal = (val: number): number => {
      const t = (val - yMin) / Math.max(1, yMax - yMin);
      return plotBottom - t * plotH;
    };

    // 1. Mid-decade Inflation Crunch band (Years 5 - 6)
    if (this.scenario.inflationCrunch) {
      const x5 = xForYear(5);
      const x6 = xForYear(6);
      const bandGrad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
      bandGrad.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
      bandGrad.addColorStop(1, 'rgba(245, 158, 11, 0.04)');
      ctx.fillStyle = bandGrad;
      ctx.fillRect(x5, plotTop, x6 - x5, plotH);

      ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x5, plotTop);
      ctx.lineTo(x5, plotBottom);
      ctx.moveTo(x6, plotTop);
      ctx.lineTo(x6, plotBottom);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 10px "SpaceMono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('INFLATION CRUNCH', (x5 + x6) / 2, plotTop + 12);
    }

    // 2. Horizontal Gridlines & Y-axis currency ticks
    const tickCount = this.height < 240 ? 4 : 5;
    ctx.font = '11px "SpaceMono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= tickCount; i++) {
      const val = yMin + ((yMax - yMin) * i) / tickCount;
      const py = yForVal(val);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, py);
      ctx.lineTo(plotRight, py);
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.fillText(formatCurrency(val, true), plotLeft - 8, py);
    }

    // 3. Zero Break-Even Axis ($0)
    const zeroY = yForVal(0);
    if (zeroY >= plotTop && zeroY <= plotBottom) {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(plotLeft, zeroY);
      ctx.lineTo(plotRight, zeroY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 10px "SpaceMono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('$0 BREAK-EVEN', plotLeft + 6, zeroY - 9);
    }

    // 4. X-axis Year Labels (Yr 1..Yr 10)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '11px "SpaceMono", monospace';
    for (let yr = 1; yr <= 10; yr++) {
      const px = xForYear(yr);
      const isFocus = (this.hoveredYear ?? this.selectedYear) === yr;
      ctx.fillStyle = isFocus ? '#f8fafc' : '#94a3b8';
      ctx.fillText(`Y${yr}`, px, plotBottom + 10);
    }

    // 5. Non-active comparative curves first
    if (this.scenario.showAllCurves) {
      for (const id of PATHWAY_ORDER) {
        if (id === this.activeId) continue;
        const proj = this.projections[id];
        this.drawCurve(ctx, this.displayedCurves[id], xForYear, yForVal, proj.config.color, false, zeroY);
      }
    }

    // 6. Active pathway curve with area fill & nodes
    const activeProj = this.projections[this.activeId];
    const activeValues = this.displayedCurves[this.activeId];
    const activeColor = activeProj.hasNegativeTrendAlert ? '#f43f5e' : activeProj.config.color;
    this.drawCurve(ctx, activeValues, xForYear, yForVal, activeColor, true, zeroY);

    // 7. Break-Even Marker on Active Curve
    if (activeProj.breakEvenYear !== null) {
      const beYr = activeProj.breakEvenYear;
      const bx = xForYear(beYr);
      const by = yForVal(activeValues[beYr - 1]);
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      const label = `Break-Even Y${beYr}`;
      ctx.font = 'bold 10px "SpaceMono", monospace';
      const tw = ctx.measureText(label).width + 12;
      const pillX = Math.max(plotLeft + 4, Math.min(plotRight - tw - 4, bx - tw / 2));
      const pillY = Math.max(plotTop + 16, by - 28);
      this.drawPill(ctx, pillX, pillY, tw, 18, '#065f46', '#34d399');
      ctx.fillStyle = '#ecfdf5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pillX + tw / 2, pillY + 9);
    }

    // 8. Year 5 Certification Bonus Sparkle Marker
    if (this.scenario.certBonusEnabled && activeProj.config.hasCertBonus) {
      const cx = xForYear(5);
      const cy = yForVal(activeValues[4]);
      const pulse = 1 + Math.sin(this.animTime * 4.5) * 0.14;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      const tag = 'CERT BONUS +';
      ctx.font = 'bold 10px "SpaceMono", monospace';
      const tw = ctx.measureText(tag).width + 12;
      const pillX = Math.min(plotRight - tw - 4, cx + 10);
      const pillY = Math.min(plotBottom - 24, Math.max(plotTop + 20, cy + 12));
      this.drawPill(ctx, pillX, pillY, tw, 18, '#134e4a', '#2dd4bf');
      ctx.fillStyle = '#ccfbf1';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, pillX + tw / 2, pillY + 9);
    }

    // 9. Flashing Amber Warning Icon on curve when High Risk / Negative Trendline
    if (activeProj.hasNegativeTrendAlert) {
      // Anchor near Year 8 or worst negative dip
      let warnYr = 8;
      let lowestVal = activeValues[7];
      for (let i = 4; i < 10; i++) {
        if (activeValues[i] < lowestVal) {
          lowestVal = activeValues[i];
          warnYr = i + 1;
        }
      }
      const wx = xForYear(warnYr);
      const wy = Math.max(plotTop + 34, Math.min(plotBottom - 26, yForVal(activeValues[warnYr - 1]) - 24));
      const flash = 0.55 + 0.45 * Math.sin(this.animTime * 7.5);

      // Pulsing amber halo
      ctx.fillStyle = `rgba(245, 158, 11, ${0.28 * flash})`;
      ctx.beginPath();
      ctx.arc(wx, wy, 22 + 4 * flash, 0, Math.PI * 2);
      ctx.fill();

      // Amber warning triangle
      ctx.fillStyle = `rgba(245, 158, 11, ${0.75 + 0.25 * flash})`;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 13);
      ctx.lineTo(wx + 13, wy + 10);
      ctx.lineTo(wx - 13, wy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 13px "SpaceMono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', wx, wy + 1);

      // Alert pill beside triangle
      const alertText = 'RISK ALERT';
      ctx.font = 'bold 10px "SpaceMono", monospace';
      const aw = ctx.measureText(alertText).width + 12;
      const ax = wx - aw - 18 > plotLeft ? wx - aw - 18 : wx + 18;
      this.drawPill(ctx, ax, wy - 9, aw, 18, `rgba(120, 53, 15, ${0.85 + 0.15 * flash})`, '#f59e0b');
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(alertText, ax + aw / 2, wy);
    }

    // 10. Interactive Year Crosshair & Tooltip
    const inspectYr = this.hoveredYear ?? this.selectedYear;
    if (inspectYr >= 1 && inspectYr <= 10) {
      const ix = xForYear(inspectYr);
      const iy = yForVal(activeValues[inspectYr - 1]);

      ctx.strokeStyle = 'rgba(248, 250, 252, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ix, plotTop);
      ctx.lineTo(ix, plotBottom);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(ix, iy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Compact year readout card top-left of plot if hovered
      if (this.hoveredYear !== null) {
        const snap = activeProj.years[inspectYr - 1];
        const boxW = 178;
        const boxH = 70;
        const bx = ix + 14 + boxW < plotRight ? ix + 14 : Math.max(plotLeft + 6, ix - boxW - 14);
        const by = Math.max(plotTop + 8, Math.min(plotBottom - boxH - 8, iy - boxH / 2));

        this.drawPill(ctx, bx, by, boxW, boxH, 'rgba(15, 23, 42, 0.94)', activeColor);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px "SpaceMono", monospace';
        ctx.fillText(`Year ${snap.year} · ${snap.isStudyYear ? 'Study' : 'Career'}`, bx + 10, by + 8);

        ctx.font = '11px "SpaceMono", monospace';
        ctx.fillStyle = snap.cumulativeNetWorth >= 0 ? '#34d399' : '#fb7185';
        ctx.fillText(`Net Worth: ${formatCurrency(snap.cumulativeNetWorth)}`, bx + 10, by + 26);

        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(`Income:    ${formatCurrency(snap.grossIncome)}`, bx + 10, by + 41);
        ctx.fillStyle = snap.debtBalance > 0 ? '#fbbf24' : '#94a3b8';
        ctx.fillText(`Debt Bal:  ${formatCurrency(snap.debtBalance)}`, bx + 10, by + 55);
      }
    }

    // 11. Celebratory Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  private traceSmoothPath(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]): void {
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const tension = 0.22;
      const cp1x = p1.x + (p2.x - p0.x) * tension;
      const cp1y = p1.y + (p2.y - p0.y) * tension;
      const cp2x = p2.x - (p3.x - p1.x) * tension;
      const cp2y = p2.y - (p3.y - p1.y) * tension;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
  }

  private drawCurve(
    ctx: CanvasRenderingContext2D,
    values: number[],
    xForYear: (yr: number) => number,
    yForVal: (val: number) => number,
    color: string,
    isActive: boolean,
    zeroY: number
  ): void {
    const pts = values.map((v, idx) => ({
      x: xForYear(idx + 1),
      y: yForVal(v),
    }));

    if (isActive) {
      // Soft gradient area fill toward zero axis
      ctx.save();
      ctx.beginPath();
      this.traceSmoothPath(ctx, pts);
      const clampedZero = Math.max(this.padTop, Math.min(this.height - this.padBottom, zeroY));
      ctx.lineTo(pts[pts.length - 1].x, clampedZero);
      ctx.lineTo(pts[0].x, clampedZero);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, this.padTop, 0, this.height - this.padBottom);
      grad.addColorStop(0, this.hexWithAlpha(color, 0.30));
      grad.addColorStop(1, this.hexWithAlpha(color, 0.02));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }

    // Stroke curve
    ctx.save();
    ctx.beginPath();
    this.traceSmoothPath(ctx, pts);

    ctx.strokeStyle = isActive ? color : this.hexWithAlpha(color, 0.45);
    ctx.lineWidth = isActive ? 3.2 : 1.75;
    if (isActive) {
      ctx.shadowColor = this.hexWithAlpha(color, 0.55);
      ctx.shadowBlur = 10;
    }
    ctx.stroke();
    ctx.restore();

    // Draw nodes on active curve
    if (isActive) {
      for (const p of pts) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  private drawPill(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    stroke: string
  ): void {
    const r = 6;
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
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  private hexWithAlpha(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return `rgba(56, 189, 248, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
