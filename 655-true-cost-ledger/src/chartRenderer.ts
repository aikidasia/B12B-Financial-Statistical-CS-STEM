import { AmortizationBucket, AmortizationResult, ChartMode } from './types';
import { formatCurrency } from './amortization';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
}

export class LedgerChartRenderer {
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private chartCanvas: HTMLCanvasElement;
  private chartCtx: CanvasRenderingContext2D;
  private tooltipEl: HTMLElement;

  private dpr = 1;
  private bgW = 1;
  private bgH = 1;
  private chartW = 1;
  private chartH = 1;

  private time = 0;
  private hoveredBucketIndex = -1;
  private stampProgress = 0; // 0 = none, >0 animating to 1
  private stampActive = false;
  private particles: Particle[] = [];

  // Cached chart geometry for pointer hit-testing
  private plotLeft = 56;
  private plotRight = 18;
  private plotTop = 26;
  private plotBottom = 36;
  private currentResult: AmortizationResult | null = null;
  private currentMode: ChartMode = 'bars';
  private auditProgress = 0; // 0..1 during audit animation
  private isAuditing = false;
  private isMortgage = false;

  constructor(
    bgCanvas: HTMLCanvasElement,
    chartCanvas: HTMLCanvasElement,
    tooltipEl: HTMLElement
  ) {
    this.bgCanvas = bgCanvas;
    this.bgCtx = bgCanvas.getContext('2d')!;
    this.chartCanvas = chartCanvas;
    this.chartCtx = chartCanvas.getContext('2d')!;
    this.tooltipEl = tooltipEl;

    this.bindPointerEvents();
    this.resize();
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.bgW = Math.max(1, window.innerWidth);
    this.bgH = Math.max(1, window.innerHeight);
    this.bgCanvas.width = Math.round(this.bgW * this.dpr);
    this.bgCanvas.height = Math.round(this.bgH * this.dpr);
    this.bgCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const rect = this.chartCanvas.parentElement?.getBoundingClientRect();
    if (rect && rect.width > 10 && rect.height > 10) {
      this.chartW = Math.round(rect.width);
      this.chartH = Math.round(rect.height);
      this.chartCanvas.width = Math.round(this.chartW * this.dpr);
      this.chartCanvas.height = Math.round(this.chartH * this.dpr);
      this.chartCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
  }

  public setData(
    result: AmortizationResult,
    mode: ChartMode,
    isMortgage: boolean,
    auditProgress: number,
    isAuditing: boolean
  ): void {
    this.currentResult = result;
    this.currentMode = mode;
    this.isMortgage = isMortgage;
    this.auditProgress = auditProgress;
    this.isAuditing = isAuditing;
  }

  public triggerPaidStamp(): void {
    this.stampActive = true;
    this.stampProgress = 0.001;
    this.particles = [];
    const cx = this.chartW * 0.52;
    const cy = this.chartH * 0.46;
    const colors = ['#15803d', '#0f766e', '#10b981', '#d97706', '#13232c'];
    for (let i = 0; i < 36; i++) {
      const angle = (Math.PI * 2 * i) / 36 + (Math.random() - 0.5) * 0.25;
      const speed = 75 + Math.random() * 190;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 60,
        y: cy + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: 4 + Math.random() * 5,
        color: colors[i % colors.length],
        alpha: 1,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 10,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.55,
      });
    }
  }

  public clearStamp(): void {
    this.stampActive = false;
    this.stampProgress = 0;
    this.particles = [];
  }

  public update(dt: number): void {
    this.time += dt;

    if (this.stampActive && this.stampProgress < 1) {
      this.stampProgress = Math.min(1, this.stampProgress + dt * 3.6);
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
      p.vy += 320 * dt; // gravity
      p.rot += p.vrot * dt;
      p.alpha = 1 - p.life / p.maxLife;
    }

    this.renderBackground();
    this.renderChart();
  }

  private renderBackground(): void {
    const ctx = this.bgCtx;
    const w = this.bgW;
    const h = this.bgH;

    ctx.fillStyle = '#f5f1e6';
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal ledger lines
    ctx.strokeStyle = 'rgba(19, 35, 44, 0.045)';
    ctx.lineWidth = 1;
    const lineGap = 32;
    ctx.beginPath();
    for (let y = lineGap; y < h; y += lineGap) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();

    // Subtle vertical margin rule
    ctx.strokeStyle = 'rgba(194, 65, 12, 0.08)';
    ctx.beginPath();
    ctx.moveTo(44.5, 0);
    ctx.lineTo(44.5, h);
    ctx.stroke();

    // Animated ambient amortization wave ribbons behind title / dashboard
    const drawRibbon = (yBase: number, amp: number, speed: number, color: string) => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const x = (i / steps) * w;
        const t = i / steps;
        const wave =
          Math.sin(t * 4.2 + this.time * speed) * amp +
          Math.cos(t * 2.5 - this.time * speed * 0.7) * (amp * 0.45);
        ctx.lineTo(x, yBase + wave);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    drawRibbon(h * 0.74, 24, 0.55, 'rgba(234, 88, 12, 0.055)');
    drawRibbon(h * 0.82, 20, 0.72, 'rgba(15, 118, 110, 0.07)');
  }

  private renderChart(): void {
    const ctx = this.chartCtx;
    const w = this.chartW;
    const h = this.chartH;
    const res = this.currentResult;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#faf7ef';
    ctx.fillRect(0, 0, w, h);

    if (!res || res.buckets.length === 0) return;

    this.plotLeft = w < 420 ? 48 : 58;
    this.plotRight = 16;
    this.plotTop = 24;
    this.plotBottom = 34;

    const plotW = Math.max(40, w - this.plotLeft - this.plotRight);
    const plotH = Math.max(40, h - this.plotTop - this.plotBottom);
    const buckets = res.buckets;

    // Max stacked height per bucket
    let maxVal = 1;
    for (const b of buckets) {
      const sum = b.principal + b.extraPrincipal + b.interest;
      if (sum > maxVal) maxVal = sum;
    }
    maxVal *= 1.12;

    // Horizontal grid lines & Y axis labels
    const ticks = 4;
    ctx.font = '700 11px SpaceMono, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= ticks; i++) {
      const ratio = i / ticks;
      const y = this.plotTop + plotH * (1 - ratio);
      const val = maxVal * ratio;

      ctx.strokeStyle = i === 0 ? 'rgba(19, 35, 44, 0.25)' : 'rgba(19, 35, 44, 0.09)';
      ctx.lineWidth = i === 0 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(this.plotLeft, y);
      ctx.lineTo(this.plotLeft + plotW, y);
      ctx.stroke();

      ctx.fillStyle = '#5a6b75';
      const shortVal = val >= 1000 ? `$${(val / 1000).toFixed(val >= 10000 ? 0 : 1)}k` : `$${Math.round(val)}`;
      ctx.fillText(shortVal, this.plotLeft - 7, y);
    }

    if (this.currentMode === 'bars') {
      this.drawStackedBars(ctx, buckets, plotW, plotH, maxVal);
    } else {
      this.drawStackedWaves(ctx, buckets, plotW, plotH, maxVal);
    }

    // X-axis labels (intelligently spaced so zero overlap)
    ctx.font = '700 10px SpaceMono, monospace';
    ctx.fillStyle = '#4d606b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const maxLabels = Math.max(3, Math.floor(plotW / 54));
    const step = Math.max(1, Math.ceil(buckets.length / maxLabels));
    for (let i = 0; i < buckets.length; i += step) {
      const cx = this.plotLeft + ((i + 0.5) / buckets.length) * plotW;
      ctx.fillText(buckets[i].label, cx, this.plotTop + plotH + 9);
    }
    // Always show final payoff label if room
    const lastIdx = buckets.length - 1;
    if (lastIdx > 0 && lastIdx % step !== 0 && buckets.length > 2) {
      const lastX = this.plotLeft + ((lastIdx + 0.5) / buckets.length) * plotW;
      const prevShownX = this.plotLeft + ((lastIdx - (lastIdx % step) + 0.5) / buckets.length) * plotW;
      if (lastX - prevShownX > 38) {
        ctx.fillText(buckets[lastIdx].label, lastX, this.plotTop + plotH + 9);
      }
    }

    // Audit playhead sweep line
    if (this.isAuditing || this.auditProgress > 0) {
      const playX = this.plotLeft + Math.min(1, this.auditProgress) * plotW;
      // Subtle cleared overlay
      ctx.fillStyle = 'rgba(15, 118, 110, 0.08)';
      ctx.fillRect(this.plotLeft, this.plotTop, playX - this.plotLeft, plotH);

      ctx.strokeStyle = '#13232c';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(playX, this.plotTop - 6);
      ctx.lineTo(playX, this.plotTop + plotH);
      ctx.stroke();
      ctx.setLineDash([]);

      // Playhead pill
      const curMonth = Math.max(1, Math.round(this.auditProgress * res.payoffMonths));
      const pillText = this.isMortgage
        ? `Yr ${Math.ceil(curMonth / 12)}`
        : `Mo ${curMonth}`;
      const pillW = 52;
      const pillX = Math.max(this.plotLeft, Math.min(this.plotLeft + plotW - pillW, playX - pillW / 2));
      ctx.fillStyle = '#13232c';
      ctx.beginPath();
      ctx.roundRect(pillX, 3, pillW, 18, 5);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 10px SpaceMono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillText, pillX + pillW / 2, 12);
    }

    // Hover highlight guide
    if (this.hoveredBucketIndex >= 0 && this.hoveredBucketIndex < buckets.length && !this.stampActive) {
      const hx = this.plotLeft + ((this.hoveredBucketIndex + 0.5) / buckets.length) * plotW;
      ctx.strokeStyle = 'rgba(19, 35, 44, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hx, this.plotTop);
      ctx.lineTo(hx, this.plotTop + plotH);
      ctx.stroke();
    }

    // Paid Stamp & Confetti Particles
    if (this.stampActive) {
      this.drawPaidStamp(ctx, w, h);
    }
    this.drawParticles(ctx);
  }

  private drawStackedBars(
    ctx: CanvasRenderingContext2D,
    buckets: AmortizationBucket[],
    plotW: number,
    plotH: number,
    maxVal: number
  ): void {
    const slotW = plotW / buckets.length;
    const barW = Math.max(4, Math.min(34, slotW * 0.72));
    const baseY = this.plotTop + plotH;

    for (let i = 0; i < buckets.length; i++) {
      const b = buckets[i];
      const x = this.plotLeft + i * slotW + (slotW - barW) / 2;
      const isHover = i === this.hoveredBucketIndex;

      const hPrin = (b.principal / maxVal) * plotH;
      const hExtra = (b.extraPrincipal / maxVal) * plotH;
      const hInt = (b.interest / maxVal) * plotH;

      // Principal (bottom)
      ctx.fillStyle = isHover ? '#0b5c56' : '#0f766e';
      ctx.fillRect(x, baseY - hPrin, barW, hPrin);

      // Extra principal (middle)
      if (hExtra > 0.5) {
        ctx.fillStyle = isHover ? '#059669' : '#10b981';
        ctx.fillRect(x, baseY - hPrin - hExtra, barW, hExtra);
      }

      // Interest (top — visually exposes how front-loaded interest is!)
      if (hInt > 0.5) {
        ctx.fillStyle = isHover ? '#c2410c' : '#ea580c';
        ctx.beginPath();
        ctx.roundRect(x, baseY - hPrin - hExtra - hInt, barW, hInt, [3, 3, 0, 0]);
        ctx.fill();
      }
    }
  }

  private drawStackedWaves(
    ctx: CanvasRenderingContext2D,
    buckets: AmortizationBucket[],
    plotW: number,
    plotH: number,
    maxVal: number
  ): void {
    const baseY = this.plotTop + plotH;
    const getX = (i: number) =>
      buckets.length === 1
        ? this.plotLeft + plotW / 2
        : this.plotLeft + (i / (buckets.length - 1)) * plotW;

    const drawArea = (
      topFn: (b: AmortizationBucket) => number,
      botFn: (b: AmortizationBucket) => number,
      fill: string,
      stroke: string
    ) => {
      ctx.beginPath();
      for (let i = 0; i < buckets.length; i++) {
        const x = getX(i);
        const y = baseY - (topFn(buckets[i]) / maxVal) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = buckets.length - 1; i >= 0; i--) {
        const x = getX(i);
        const y = baseY - (botFn(buckets[i]) / maxVal) * plotH;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();

      // Top crisp contour
      ctx.beginPath();
      for (let i = 0; i < buckets.length; i++) {
        const x = getX(i);
        const y = baseY - (topFn(buckets[i]) / maxVal) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    // Interest layer on top
    drawArea(
      (b) => b.principal + b.extraPrincipal + b.interest,
      (b) => b.principal + b.extraPrincipal,
      'rgba(234, 88, 12, 0.78)',
      '#c2410c'
    );
    // Extra principal layer
    if (buckets.some((b) => b.extraPrincipal > 0.5)) {
      drawArea(
        (b) => b.principal + b.extraPrincipal,
        (b) => b.principal,
        'rgba(16, 185, 129, 0.85)',
        '#059669'
      );
    }
    // Principal layer on bottom
    drawArea(
      (b) => b.principal,
      () => 0,
      'rgba(15, 118, 110, 0.86)',
      '#0b5c56'
    );
  }

  private drawPaidStamp(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const p = this.stampProgress;
    // Elastic slam easing
    const scale = p < 0.7 ? 2.1 - (p / 0.7) * 1.18 : 0.92 + Math.sin(((p - 0.7) / 0.3) * Math.PI) * 0.1 + ((p - 0.7) / 0.3) * 0.08;
    const alpha = Math.min(1, p * 2.4);

    ctx.save();
    ctx.translate(w * 0.52, h * 0.46);
    ctx.rotate(-0.14);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha * 0.92;

    const bw = Math.min(240, w * 0.62);
    const bh = 74;

    // Slight paper backing so stamp pops crisply over bars
    ctx.fillStyle = 'rgba(255, 253, 248, 0.88)';
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 10);
    ctx.fill();

    // Outer double rubber-stamp border
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 10);
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-bw / 2 + 6, -bh / 2 + 6, bw - 12, bh - 12, 6);
    ctx.stroke();

    // Stamp text
    ctx.fillStyle = '#15803d';
    ctx.font = '700 28px SpaceMono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAID IN FULL', 0, -6);

    ctx.font = '700 11px SpaceMono, monospace';
    ctx.fillText('★ AUDIT APPROVED ★', 0, 19);

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      ctx.restore();
    }
  }

  private bindPointerEvents(): void {
    const updateHover = (clientX: number, clientY: number) => {
      if (!this.currentResult || this.currentResult.buckets.length === 0 || this.stampActive) {
        this.hideTooltip();
        return;
      }
      const rect = this.chartCanvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const plotW = Math.max(40, this.chartW - this.plotLeft - this.plotRight);

      if (x < this.plotLeft || x > this.plotLeft + plotW || y < this.plotTop || y > this.chartH - this.plotBottom) {
        this.hideTooltip();
        return;
      }

      const ratio = (x - this.plotLeft) / plotW;
      const idx = Math.max(
        0,
        Math.min(this.currentResult.buckets.length - 1, Math.floor(ratio * this.currentResult.buckets.length))
      );
      this.hoveredBucketIndex = idx;
      const b = this.currentResult.buckets[idx];
      const total = b.principal + b.extraPrincipal + b.interest;
      const intPct = total > 0 ? Math.round((b.interest / total) * 100) : 0;

      this.tooltipEl.innerHTML = `
        <div style="font-family:var(--font-mono);font-size:11px;opacity:.8;margin-bottom:3px">${b.label} (Mo ${b.startMonth}–${b.endMonth})</div>
        <div>Principal: <strong style="color:#5eead4">${formatCurrency(b.principal + b.extraPrincipal)}</strong></div>
        <div>Interest: <strong style="color:#fdba74">${formatCurrency(b.interest)}</strong> (${intPct}%)</div>
        <div style="border-top:1px solid rgba(255,255,255,.15);margin-top:4px;padding-top:3px">Balance: <strong>${formatCurrency(b.endingBalance)}</strong></div>
      `;
      this.tooltipEl.hidden = false;

      const tipW = 170;
      const left = x + 14 + tipW > this.chartW ? Math.max(8, x - tipW - 12) : x + 14;
      const top = Math.max(8, Math.min(this.chartH - 108, y - 20));
      this.tooltipEl.style.left = `${left}px`;
      this.tooltipEl.style.top = `${top}px`;
    };

    this.chartCanvas.addEventListener('pointermove', (e) => updateHover(e.clientX, e.clientY));
    this.chartCanvas.addEventListener('pointerdown', (e) => updateHover(e.clientX, e.clientY));
    this.chartCanvas.addEventListener('pointerleave', () => this.hideTooltip());
  }

  private hideTooltip(): void {
    this.hoveredBucketIndex = -1;
    this.tooltipEl.hidden = true;
  }
}
