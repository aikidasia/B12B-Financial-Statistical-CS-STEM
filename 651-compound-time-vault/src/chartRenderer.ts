import { BASE_AGE, formatCurrency, TOTAL_MONTHS, TOTAL_YEARS } from './finance';
import type {
  HoverData,
  MilestoneEvent,
  MonthPoint,
  RateShockEvent,
  VaultConfig,
} from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ChartRenderInput {
  seriesA: MonthPoint[];
  seriesB: MonthPoint[];
  configA: VaultConfig;
  configB: VaultConfig;
  currentMonth: number;
  milestones: MilestoneEvent[];
  shocks: RateShockEvent[];
  showSimple: boolean;
  showPrincipal: boolean;
  rateShocksEnabled: boolean;
  targetWealth: number;
  highlightYear: number | null;
  hoverMonth: number | null;
  time: number;
}

export class ChartRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 640;
  private height = 360;
  private dpr = 1;
  private particles: Particle[] = [];
  private callouts: FloatingCallout[] = [];

  private pad = { top: 28, right: 26, bottom: 38, left: 68 };
  private lastMaxY = 100000;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D canvas context');
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(160, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (
      this.canvas.width !== Math.floor(w * this.dpr) ||
      this.canvas.height !== Math.floor(h * this.dpr)
    ) {
      this.canvas.width = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
    }
    this.width = w;
    this.height = h;
    // Compact margins on short/narrow phone viewports
    const compact = w < 520 || h < 260;
    this.pad = compact
      ? { top: 18, right: 22, bottom: 26, left: 52 }
      : { top: 26, right: 26, bottom: 38, left: 66 };
  }

  private plotW(): number {
    return Math.max(60, this.width - this.pad.left - this.pad.right);
  }

  private plotH(): number {
    return Math.max(60, this.height - this.pad.top - this.pad.bottom);
  }

  monthToX(month: number): number {
    return this.pad.left + (month / TOTAL_MONTHS) * this.plotW();
  }

  valueToY(val: number, maxY: number): number {
    const ratio = Math.max(0, Math.min(1.05, val / Math.max(1, maxY)));
    return this.pad.top + this.plotH() * (1 - ratio);
  }

  getHoverFromClient(clientX: number, clientY: number): HoverData | null {
    const rect = this.canvas.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    if (
      cx < this.pad.left - 8 ||
      cx > this.width - this.pad.right + 8 ||
      cy < this.pad.top - 8 ||
      cy > this.height - this.pad.bottom + 8
    ) {
      return null;
    }
    const norm = Math.max(0, Math.min(1, (cx - this.pad.left) / this.plotW()));
    const month = Math.round(norm * TOTAL_MONTHS);
    return { month, canvasX: cx, canvasY: cy, clientX, clientY };
  }

  spawnMilestoneBurst(
    month: number,
    value: number,
    color: string,
    label: string,
    count = 26
  ): void {
    const x = this.monthToX(month);
    const y = this.valueToY(value, this.lastMaxY);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 45 + Math.random() * 145;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 22,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.55,
        size: 2.2 + Math.random() * 2.8,
        color,
      });
    }
    this.callouts.push({
      x: Math.max(this.pad.left + 64, Math.min(this.width - this.pad.right - 64, x)),
      y: Math.max(this.pad.top + 22, y - 18),
      text: label,
      color,
      life: 0,
      maxLife: 1.85,
    });
  }

  updateEffects(dt: number): void {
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
      p.vx *= 0.96;
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life += dt;
      c.y -= 18 * dt;
      if (c.life >= c.maxLife) {
        this.callouts.splice(i, 1);
      }
    }
  }

  clearEffects(): void {
    this.particles = [];
    this.callouts = [];
  }

  render(input: ChartRenderInput): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const w = this.width;
    const h = this.height;

    // 1. Deep navy fintech canvas background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#070e1c');
    bgGrad.addColorStop(1, '#040812');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle radial glow behind curves
    const glow = ctx.createRadialGradient(
      w * 0.72,
      h * 0.25,
      10,
      w * 0.72,
      h * 0.25,
      w * 0.65
    );
    glow.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
    glow.addColorStop(0.55, 'rgba(16, 185, 129, 0.03)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Compute nice Y scale max
    const endA = input.seriesA[TOTAL_MONTHS]?.balance ?? 100000;
    const endB = input.seriesB[TOTAL_MONTHS]?.balance ?? 100000;
    const rawMax = Math.max(endA, endB, input.targetWealth * 1.06, 50000);
    const maxY = niceCeiling(rawMax * 1.12);
    this.lastMaxY = maxY;

    const plotLeft = this.pad.left;
    const plotTop = this.pad.top;
    const plotW = this.plotW();
    const plotH = this.plotH();
    const plotBottom = plotTop + plotH;

    // 2. Gridlines & Axis Ticks
    const fontSize = w < 520 ? 10 : 11;
    ctx.font = `${fontSize}px "SpaceMono", monospace`;
    ctx.textBaseline = 'middle';

    const yTicks = 5;
    for (let i = 0; i <= yTicks; i++) {
      const val = (maxY / yTicks) * i;
      const y = this.valueToY(val, maxY);
      ctx.strokeStyle =
        i === 0 ? 'rgba(148, 163, 184, 0.35)' : 'rgba(148, 163, 184, 0.11)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, y);
      ctx.lineTo(plotLeft + plotW, y);
      ctx.stroke();

      ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
      ctx.textAlign = 'right';
      ctx.fillText(formatCurrency(val, true), plotLeft - 8, y);
    }

    const xStep = w < 520 ? 10 : 5;
    ctx.textAlign = 'center';
    for (let yr = 0; yr <= TOTAL_YEARS; yr += xStep) {
      const x = this.monthToX(yr * 12);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, plotTop);
      ctx.lineTo(x, plotBottom);
      ctx.stroke();

      ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.fillText(`Yr ${yr}`, x, plotBottom + 13);
      if (h > 260) {
        ctx.fillStyle = 'rgba(100, 116, 139, 0.75)';
        ctx.fillText(`Age ${BASE_AGE + yr}`, x, plotBottom + 25);
      }
    }

    // 3. Target Wealth Dashed Line
    if (input.targetWealth > 0 && input.targetWealth < maxY) {
      const ty = this.valueToY(input.targetWealth, maxY);
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.42)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(plotLeft, ty);
      ctx.lineTo(plotLeft + plotW, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.85)';
      ctx.textAlign = 'left';
      ctx.font = `bold ${fontSize}px "SpaceMono", monospace`;
      ctx.fillText(
        `TARGET ${formatCurrency(input.targetWealth, true)}`,
        plotLeft + 8,
        ty - 9
      );
      ctx.restore();
    }

    // 4. Rate Shock Bands (when enabled)
    if (input.rateShocksEnabled) {
      for (const shock of input.shocks) {
        const sx = this.monthToX(shock.year * 12);
        ctx.save();
        ctx.fillStyle = shock.triggered
          ? 'rgba(251, 113, 133, 0.10)'
          : 'rgba(251, 113, 133, 0.05)';
        ctx.fillRect(sx - 6, plotTop, 12, plotH);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.65)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sx, plotTop);
        ctx.lineTo(sx, plotBottom);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fb7185';
        ctx.font = `bold ${Math.max(9, fontSize - 1)}px "SpaceMono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`⚡${shock.deltaApy}%`, sx, plotTop + 10);
        ctx.restore();
      }
    }

    const curM = Math.max(0, Math.min(TOTAL_MONTHS, Math.floor(input.currentMonth)));

    // 5. Ghost future preview curves (so slider tuning gives immediate feedback)
    this.drawLine(
      input.seriesA,
      'balance',
      maxY,
      TOTAL_MONTHS,
      'rgba(34, 211, 238, 0.18)',
      1.5,
      [4, 4]
    );
    this.drawLine(
      input.seriesB,
      'balance',
      maxY,
      TOTAL_MONTHS,
      'rgba(245, 158, 11, 0.18)',
      1.5,
      [4, 4]
    );

    // 6. Optional Principal Baseline & Simple Interest Overlays
    if (input.showPrincipal) {
      this.drawLine(
        input.seriesA,
        'principal',
        maxY,
        curM,
        'rgba(34, 211, 238, 0.42)',
        1.5,
        [5, 4]
      );
      this.drawLine(
        input.seriesB,
        'principal',
        maxY,
        curM,
        'rgba(245, 158, 11, 0.42)',
        1.5,
        [5, 4]
      );
    }

    if (input.showSimple) {
      this.drawLine(
        input.seriesA,
        'simpleBalance',
        maxY,
        curM,
        'rgba(167, 139, 250, 0.85)',
        2.0,
        [2, 4]
      );
      this.drawLine(
        input.seriesB,
        'simpleBalance',
        maxY,
        curM,
        'rgba(244, 114, 182, 0.72)',
        1.8,
        [2, 4]
      );
    }

    // 7. Gradient Area Fills under active curves
    this.drawAreaFill(
      input.seriesB,
      maxY,
      curM,
      'rgba(245, 158, 11, 0.16)',
      'rgba(245, 158, 11, 0.0)'
    );
    this.drawAreaFill(
      input.seriesA,
      maxY,
      curM,
      'rgba(34, 211, 238, 0.22)',
      'rgba(16, 185, 129, 0.0)'
    );

    // 8. Glowing Exponential Curves
    this.drawGlowingCurve(
      input.seriesB,
      maxY,
      curM,
      input.configB.color,
      input.configB.glowColor
    );
    this.drawGlowingCurve(
      input.seriesA,
      maxY,
      curM,
      input.configA.color,
      input.configA.glowColor
    );

    // 9. Milestone Badges along revealed curves
    this.drawMilestones(input, curM, maxY);

    // 10. Highlighted Snapshot Year Line
    if (input.highlightYear !== null) {
      const hx = this.monthToX(input.highlightYear * 12);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, plotTop);
      ctx.lineTo(hx, plotBottom);
      ctx.stroke();
      ctx.restore();
    }

    // 11. Active Frontier Orbs at currentMonth
    if (curM > 0) {
      const ptA = input.seriesA[curM];
      const ptB = input.seriesB[curM];
      const pulse = 1 + Math.sin(input.time * 5.2) * 0.22;
      this.drawOrb(
        this.monthToX(curM),
        this.valueToY(ptB.balance, maxY),
        input.configB.color,
        pulse
      );
      this.drawOrb(
        this.monthToX(curM),
        this.valueToY(ptA.balance, maxY),
        input.configA.color,
        pulse
      );
    }

    // 12. Interactive Hover Crosshair
    if (input.hoverMonth !== null) {
      const hm = Math.max(0, Math.min(TOTAL_MONTHS, input.hoverMonth));
      const hx = this.monthToX(hm);
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, plotTop);
      ctx.lineTo(hx, plotBottom);
      ctx.stroke();

      const yA = this.valueToY(input.seriesA[hm].balance, maxY);
      const yB = this.valueToY(input.seriesB[hm].balance, maxY);

      ctx.fillStyle = input.configA.color;
      ctx.beginPath();
      ctx.arc(hx, yA, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#060d1b';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = input.configB.color;
      ctx.beginPath();
      ctx.arc(hx, yB, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 13. Particles & Floating Callouts
    this.drawEffects();

    ctx.restore();
  }

  private drawLine(
    series: MonthPoint[],
    field: 'balance' | 'principal' | 'simpleBalance',
    maxY: number,
    endMonth: number,
    color: string,
    lineWidth: number,
    dash?: number[]
  ): void {
    if (endMonth <= 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    for (let m = 0; m <= endMonth; m += 2) {
      const x = this.monthToX(m);
      const y = this.valueToY(series[m][field], maxY);
      if (m === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const lastX = this.monthToX(endMonth);
    const lastY = this.valueToY(series[endMonth][field], maxY);
    ctx.lineTo(lastX, lastY);
    ctx.stroke();
    ctx.restore();
  }

  private drawAreaFill(
    series: MonthPoint[],
    maxY: number,
    endMonth: number,
    topColor: string,
    bottomColor: string
  ): void {
    if (endMonth <= 0) return;
    const ctx = this.ctx;
    const plotBottom = this.pad.top + this.plotH();
    const grad = ctx.createLinearGradient(0, this.pad.top, 0, plotBottom);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);

    ctx.save();
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(this.monthToX(0), plotBottom);
    for (let m = 0; m <= endMonth; m += 2) {
      ctx.lineTo(this.monthToX(m), this.valueToY(series[m].balance, maxY));
    }
    ctx.lineTo(this.monthToX(endMonth), this.valueToY(series[endMonth].balance, maxY));
    ctx.lineTo(this.monthToX(endMonth), plotBottom);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawGlowingCurve(
    series: MonthPoint[],
    maxY: number,
    endMonth: number,
    color: string,
    glowColor: string
  ): void {
    if (endMonth <= 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const buildPath = () => {
      ctx.beginPath();
      for (let m = 0; m <= endMonth; m += 2) {
        const x = this.monthToX(m);
        const y = this.valueToY(series[m].balance, maxY);
        if (m === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(this.monthToX(endMonth), this.valueToY(series[endMonth].balance, maxY));
    };

    // Outer neon bloom
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 7;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    buildPath();
    ctx.stroke();

    // Crisp bright core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    buildPath();
    ctx.stroke();
    ctx.restore();
  }

  private drawOrb(x: number, y: number, color: string, pulse: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(x, y, 10 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  private drawMilestones(
    input: ChartRenderInput,
    curM: number,
    maxY: number
  ): void {
    const ctx = this.ctx;
    const placed: Array<{ x: number; y: number }> = [];
    const compact = this.width < 520;

    for (const ms of input.milestones) {
      if (ms.month > curM || ms.type === 'rate_shock') continue;
      const x = this.monthToX(ms.month);
      const y = this.valueToY(ms.value, maxY);

      // Node dot on curve
      ctx.save();
      ctx.fillStyle = ms.color;
      ctx.beginPath();
      ctx.arc(x, y, ms.type === 'vault_crossover' ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Skip dense doubling labels on tiny viewports except crossover & interest_crossover
      if (compact && ms.type === 'doubling' && ms.vaultId === 'B') {
        ctx.restore();
        continue;
      }

      let labelY = y - 15;
      for (let attempt = 0; attempt < 5; attempt++) {
        const collides = placed.some(
          (p) => Math.abs(p.x - x) < 62 && Math.abs(p.y - labelY) < 22
        );
        if (!collides) break;
        labelY -= 21;
      }
      labelY = Math.max(this.pad.top + 12, labelY);
      placed.push({ x, y: labelY });

      ctx.font = `bold ${compact ? 9 : 10}px "SpaceMono", monospace`;
      const tw = ctx.measureText(ms.shortLabel).width;
      const bx = Math.max(
        this.pad.left + 4,
        Math.min(this.width - this.pad.right - tw - 12, x - tw / 2 - 5)
      );

      ctx.fillStyle = 'rgba(7, 14, 28, 0.90)';
      ctx.strokeStyle = ms.color;
      ctx.lineWidth = 1;
      roundRect(ctx, bx, labelY - 8, tw + 10, 16, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ms.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(ms.shortLabel, bx + 5, labelY);
      ctx.restore();
    }
  }

  private drawEffects(): void {
    const ctx = this.ctx;
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const c of this.callouts) {
      const progress = c.life / c.maxLife;
      const alpha = progress < 0.7 ? 1 : (1 - progress) / 0.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = 'bold 12px "ChakraPetch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#060c18';
      ctx.fillText(c.text, c.x + 1, c.y + 1);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }
  }
}

function niceCeiling(val: number): number {
  if (val <= 0) return 10000;
  const exp = Math.floor(Math.log10(val));
  const pow = Math.pow(10, exp);
  const frac = val / pow;
  let nice: number;
  if (frac <= 1.2) nice = 1.2;
  else if (frac <= 1.5) nice = 1.5;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 3) nice = 3;
  else if (frac <= 4) nice = 4;
  else if (frac <= 5) nice = 5;
  else if (frac <= 6) nice = 6;
  else if (frac <= 8) nice = 8;
  else nice = 10;
  return nice * pow;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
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
