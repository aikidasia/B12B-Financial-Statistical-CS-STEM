import { normalPdf, SIGMA_BANDS, formatZ, formatOrdinalPercentile } from './math';
import type { CasePhase, Contender, ContenderProgress, GameScreen } from './types';

interface ArcSpark {
  z: number;
  vz: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  offsetY: number;
  trail: Array<{ x: number; y: number }>;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface DustMote {
  nx: number;
  ny: number;
  r: number;
  speed: number;
  phase: number;
  alpha: number;
}

export interface CurveRenderContext {
  screen: GameScreen;
  phase: CasePhase;
  contenders: Contender[];
  progress: ContenderProgress[];
  selectedIndex: number;
  shadedBands: number[];
  direction: 'higher' | 'lower';
  targetBandsHint?: number[];
}

export interface CurveCanvasCallbacks {
  onScrubZ: (z: number) => void;
  onToggleBand: (bandIndex: number) => void;
}

interface PlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
  baselineY: number;
  peakHeight: number;
}

const Z_MIN = -3.75;
const Z_MAX = 3.75;
const PEAK_PDF = normalPdf(0);

export class CurveCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private stageEl: HTMLElement | null = null;
  private callbacks: CurveCanvasCallbacks;

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private time = 0;

  private hoverBand = -1;
  private isDraggingZ = false;
  private activePointerId: number | null = null;

  private flashIntensity = 0;
  private flashColor = '#38BDF8';
  private errorFlash = 0;
  private waveSweep = -1; // 0..1 when sweeping across curve

  private arcSparks: ArcSpark[] = [];
  private burstParticles: BurstParticle[] = [];
  private dust: DustMote[] = [];

  private latestState: CurveRenderContext = {
    screen: 'title',
    phase: 'standardize',
    contenders: [],
    progress: [],
    selectedIndex: 0,
    shadedBands: [],
    direction: 'higher',
  };

  constructor(canvas: HTMLCanvasElement, callbacks: CurveCanvasCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    // Seed ambient observatory data dust
    for (let i = 0; i < 48; i++) {
      this.dust.push({
        nx: Math.random(),
        ny: Math.random(),
        r: 0.8 + Math.random() * 1.6,
        speed: 0.004 + Math.random() * 0.01,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.14 + Math.random() * 0.32,
      });
    }

    this.bindPointerEvents();
    this.resize();
  }

  public setStageElement(el: HTMLElement | null): void {
    this.stageEl = el;
  }

  public setState(state: CurveRenderContext): void {
    this.latestState = state;
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, window.innerWidth);
    this.height = Math.max(320, window.innerHeight);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  public triggerOutlierFlash(z: number, color: string): void {
    this.flashIntensity = 1.0;
    this.flashColor = color;
    this.waveSweep = 0;

    const plot = this.getPlotRect();
    const ox = this.zToX(z, plot);
    const oy = this.zToY(z, plot);

    // Spawn twin luminous spark trails racing along the Gaussian arc
    for (let i = 0; i < 16; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const speed = (2.0 + Math.random() * 2.8) * dir;
      this.arcSparks.push({
        z,
        vz: speed,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.55,
        color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? color : '#38BDF8',
        size: 2.2 + Math.random() * 2.4,
        offsetY: (Math.random() - 0.5) * 6,
        trail: [{ x: ox, y: oy }],
      });
    }

    // Radial crystalline burst from the outlier point
    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.25;
      const spd = 70 + Math.random() * 190;
      this.burstParticles.push({
        x: ox,
        y: oy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 20,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.45,
        color: i % 3 === 0 ? '#FFFFFF' : color,
        size: 1.8 + Math.random() * 2.2,
      });
    }
  }

  public triggerLockSpark(z: number, color: string): void {
    const plot = this.getPlotRect();
    const ox = this.zToX(z, plot);
    const oy = this.zToY(z, plot);
    this.flashIntensity = Math.max(this.flashIntensity, 0.32);
    this.flashColor = color;

    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.2;
      const spd = 45 + Math.random() * 105;
      this.burstParticles.push({
        x: ox,
        y: oy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 15,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.25,
        color: i % 3 === 0 ? '#FFFFFF' : color,
        size: 1.5 + Math.random() * 1.8,
      });
    }
  }

  public triggerCaseCelebration(): void {
    this.flashIntensity = 0.85;
    this.flashColor = '#38BDF8';
    this.waveSweep = 0;

    const colors = ['#38BDF8', '#A78BFA', '#FBBF24', '#FFFFFF'];
    for (let i = 0; i < 20; i++) {
      const startZ = i % 2 === 0 ? -3.4 : 3.4;
      const dir = startZ < 0 ? 1 : -1;
      this.arcSparks.push({
        z: startZ,
        vz: dir * (3.2 + Math.random() * 2.4),
        life: 0,
        maxLife: 1.05 + Math.random() * 0.45,
        color: colors[i % colors.length],
        size: 2.4 + Math.random() * 2.2,
        offsetY: (Math.random() - 0.5) * 8,
        trail: [],
      });
    }
  }

  public triggerErrorPulse(): void {
    this.errorFlash = 0.75;
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.time += clampedDt;

    if (this.flashIntensity > 0) {
      this.flashIntensity = Math.max(0, this.flashIntensity - clampedDt * 1.65);
    }
    if (this.errorFlash > 0) {
      this.errorFlash = Math.max(0, this.errorFlash - clampedDt * 2.6);
    }
    if (this.waveSweep >= 0) {
      this.waveSweep += clampedDt * 1.35;
      if (this.waveSweep > 1.25) this.waveSweep = -1;
    }

    const plot = this.getPlotRect();

    // Update arc sparks
    for (let i = this.arcSparks.length - 1; i >= 0; i--) {
      const s = this.arcSparks[i];
      s.life += clampedDt;
      s.z += s.vz * clampedDt;
      const sx = this.zToX(s.z, plot);
      const sy = this.zToY(s.z, plot) + s.offsetY;
      s.trail.push({ x: sx, y: sy });
      if (s.trail.length > 14) s.trail.shift();

      if (s.life >= s.maxLife || s.z < Z_MIN - 0.3 || s.z > Z_MAX + 0.3) {
        this.arcSparks.splice(i, 1);
      }
    }

    // Update burst particles
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const p = this.burstParticles[i];
      p.life += clampedDt;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.vx *= Math.pow(0.18, clampedDt);
      p.vy *= Math.pow(0.18, clampedDt);
      if (p.life >= p.maxLife) {
        this.burstParticles.splice(i, 1);
      }
    }
  }

  public render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this.drawBackdrop(ctx);

    if (this.latestState.screen === 'title' || this.latestState.screen === 'gameover') {
      this.drawAmbientTitleCurves(ctx);
      this.drawVfx(ctx);
      ctx.restore();
      return;
    }

    const plot = this.getPlotRect();
    this.drawPlotGrid(ctx, plot);
    this.drawShadedBands(ctx, plot);
    this.drawGaussianCurve(ctx, plot);
    this.drawSigmaAxis(ctx, plot);
    this.drawContenderMarkers(ctx, plot);
    this.drawVfx(ctx);

    ctx.restore();
  }

  private getPlotRect(): PlotRect {
    if (this.stageEl && this.latestState.screen === 'playing') {
      const r = this.stageEl.getBoundingClientRect();
      if (r.width > 120 && r.height > 90) {
        const padX = Math.max(22, Math.min(44, r.width * 0.055));
        const padTop = Math.max(22, Math.min(42, r.height * 0.12));
        const padBottom = Math.max(30, Math.min(46, r.height * 0.16));
        const w = Math.max(120, r.width - padX * 2);
        const h = Math.max(70, r.height - padTop - padBottom);
        return {
          x: r.left + padX,
          y: r.top + padTop,
          w,
          h,
          baselineY: r.top + padTop + h,
          peakHeight: h * 0.92,
        };
      }
    }

    // Fallback full-viewport framing (used on title/gameover)
    const padX = this.width * 0.08;
    const w = this.width - padX * 2;
    const h = this.height * 0.44;
    const y = this.height * 0.26;
    return {
      x: padX,
      y,
      w,
      h,
      baselineY: y + h,
      peakHeight: h * 0.92,
    };
  }

  private zToX(z: number, plot: PlotRect): number {
    const t = (z - Z_MIN) / (Z_MAX - Z_MIN);
    return plot.x + t * plot.w;
  }

  private xToZ(x: number, plot: PlotRect): number {
    const t = (x - plot.x) / plot.w;
    return Z_MIN + t * (Z_MAX - Z_MIN);
  }

  private zToY(z: number, plot: PlotRect): number {
    const norm = normalPdf(z) / PEAK_PDF;
    return plot.baselineY - norm * plot.peakHeight;
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D): void {
    const grad = ctx.createRadialGradient(
      this.width * 0.38,
      this.height * 0.35,
      40,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.85
    );
    grad.addColorStop(0, '#141D44');
    grad.addColorStop(0.55, '#0C122B');
    grad.addColorStop(1, '#070B1A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle analytical coordinate grid
    const gridSpacing = 44;
    ctx.strokeStyle = 'rgba(99, 130, 210, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < this.width; x += gridSpacing) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, this.height);
    }
    for (let y = 0; y < this.height; y += gridSpacing) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(this.width, y + 0.5);
    }
    ctx.stroke();

    // Floating telemetry dust motes
    for (const mote of this.dust) {
      const mx = mote.nx * this.width;
      const my = ((mote.ny - this.time * mote.speed) % 1 + 1) % 1 * this.height;
      const twinkle = 0.65 + 0.35 * Math.sin(this.time * 1.8 + mote.phase);
      ctx.fillStyle = `rgba(147, 197, 253, ${mote.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(mx, my, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle flash wash on outlier/celebration
    if (this.flashIntensity > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.flashIntensity * 0.16;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }
  }

  private drawAmbientTitleCurves(ctx: CanvasRenderingContext2D): void {
    const baseY = this.height * 0.72;
    const peakH = this.height * 0.38;
    const curves = [
      { mean: -0.65, sd: 1.15, color: 'rgba(167, 139, 250, 0.38)', fill: 'rgba(167, 139, 250, 0.07)', phase: 0 },
      { mean: 0.75, sd: 0.9, color: 'rgba(251, 191, 36, 0.32)', fill: 'rgba(251, 191, 36, 0.05)', phase: 2.1 },
      { mean: 0, sd: 1.0, color: '#38BDF8', fill: 'rgba(56, 189, 248, 0.12)', phase: 1.0 },
    ];

    for (const c of curves) {
      const breathe = 1 + 0.04 * Math.sin(this.time * 1.1 + c.phase);
      const shift = Math.sin(this.time * 0.45 + c.phase) * 0.2;
      ctx.beginPath();
      const steps = 140;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const z = Z_MIN + t * (Z_MAX - Z_MIN);
        const x = t * this.width;
        const val = normalPdf((z - (c.mean + shift)) / c.sd) / PEAK_PDF;
        const y = baseY - val * peakH * breathe;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      // Soft area fill
      ctx.save();
      ctx.lineTo(this.width, baseY);
      ctx.lineTo(0, baseY);
      ctx.closePath();
      ctx.fillStyle = c.fill;
      ctx.fill();
      ctx.restore();

      // Luminous stroke
      ctx.save();
      ctx.shadowColor = c.color;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = c.mean === 0 ? 3 : 1.75;
      ctx.stroke();
      ctx.restore();
    }

    // Orbiting telemetry spark along the central curve
    const sparkZ = Math.sin(this.time * 0.85) * 2.6;
    const sx = ((sparkZ - Z_MIN) / (Z_MAX - Z_MIN)) * this.width;
    const sy = baseY - (normalPdf(sparkZ) / PEAK_PDF) * peakH * (1 + 0.04 * Math.sin(this.time * 1.1 + 1.0));
    ctx.save();
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPlotGrid(ctx: CanvasRenderingContext2D, plot: PlotRect): void {
    // Subtle dark glass plate behind the bell curve
    ctx.save();
    ctx.fillStyle = 'rgba(9, 14, 36, 0.48)';
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.16)';
    ctx.lineWidth = 1;
    const pad = 12;
    this.roundRect(ctx, plot.x - pad, plot.y - pad, plot.w + pad * 2, plot.h + pad + 34, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Vertical dashed sigma guide lines (-3 to +3)
    for (let s = -3; s <= 3; s++) {
      const gx = this.zToX(s, plot);
      const topY = this.zToY(s, plot);
      ctx.save();
      ctx.strokeStyle = s === 0 ? 'rgba(148, 163, 184, 0.42)' : 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = s === 0 ? 1.5 : 1;
      ctx.setLineDash(s === 0 ? [5, 4] : [3, 5]);
      ctx.beginPath();
      ctx.moveTo(gx, topY);
      ctx.lineTo(gx, plot.baselineY);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawShadedBands(ctx: CanvasRenderingContext2D, plot: PlotRect): void {
    const { phase, shadedBands, contenders, progress, selectedIndex } = this.latestState;

    // During standardize phase, lightly shade the area up to the active scrubber z
    if (phase === 'standardize') {
      const activeProg = progress[selectedIndex];
      const activeContender = contenders[selectedIndex];
      if (activeProg && activeContender && !activeProg.locked) {
        const zEnd = Math.max(Z_MIN, Math.min(Z_MAX, activeProg.currentZ));
        const fillFrom = this.latestState.direction === 'lower' ? Z_MIN : Z_MIN;
        this.fillCurveRange(
          ctx,
          plot,
          fillFrom,
          zEnd,
          activeContender.color,
          0.16
        );
      }
    }

    // Draw Empirical Rule shaded bands (visible in shade, rank, and case_complete phases)
    if (phase === 'shade' || phase === 'rank' || phase === 'case_complete') {
      const shadedSet = new Set(shadedBands);
      for (const band of SIGMA_BANDS) {
        const isSelected = shadedSet.has(band.index);
        const isHovered = phase === 'shade' && this.hoverBand === band.index;

        const zA = Math.max(Z_MIN, band.zMin);
        const zB = Math.min(Z_MAX, band.zMax);

        if (isSelected) {
          this.fillCurveRange(ctx, plot, zA, zB, '#38BDF8', 0.42, '#818CF8');
        } else if (isHovered) {
          this.fillCurveRange(ctx, plot, zA, zB, '#94A3B8', 0.16);
        }

        // Band percentage label during shade phase
        if (phase === 'shade') {
          const midZ = (zA + zB) * 0.5;
          const midX = this.zToX(midZ, plot);
          const curveY = this.zToY(midZ, plot);
          const labelY = Math.min(plot.baselineY - 12, Math.max(curveY + 18, plot.baselineY - (plot.baselineY - curveY) * 0.45));

          ctx.save();
          ctx.font = `600 ${plot.w < 460 ? 10 : 12}px "Space Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          if (band.index === 0 || band.index === 7) {
            // Tail labels sit slightly above the low tail curve
            const tailY = curveY - 14;
            ctx.fillStyle = isSelected ? '#E0F2FE' : isHovered ? '#CBD5E1' : 'rgba(148, 163, 184, 0.72)';
            ctx.fillText(band.shortLabel, midX, tailY);
          } else {
            ctx.fillStyle = isSelected ? '#FFFFFF' : isHovered ? '#E2E8F0' : 'rgba(148, 163, 184, 0.78)';
            ctx.fillText(band.shortLabel, midX, labelY);
          }
          ctx.restore();
        }
      }
    }
  }

  private fillCurveRange(
    ctx: CanvasRenderingContext2D,
    plot: PlotRect,
    zStart: number,
    zEnd: number,
    colorA: string,
    alpha: number,
    colorB?: string
  ): void {
    if (zEnd <= zStart) return;
    const steps = Math.max(12, Math.ceil((zEnd - zStart) * 28));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(this.zToX(zStart, plot), plot.baselineY);
    for (let i = 0; i <= steps; i++) {
      const z = zStart + ((zEnd - zStart) * i) / steps;
      ctx.lineTo(this.zToX(z, plot), this.zToY(z, plot));
    }
    ctx.lineTo(this.zToX(zEnd, plot), plot.baselineY);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, plot.y, 0, plot.baselineY);
    grad.addColorStop(0, colorA);
    grad.addColorStop(1, colorB || colorA);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  private drawGaussianCurve(ctx: CanvasRenderingContext2D, plot: PlotRect): void {
    // Baseline
    ctx.save();
    ctx.strokeStyle = this.errorFlash > 0.05 ? `rgba(248, 113, 113, ${0.45 + this.errorFlash * 0.55})` : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(plot.x, plot.baselineY + 0.5);
    ctx.lineTo(plot.x + plot.w, plot.baselineY + 0.5);
    ctx.stroke();
    ctx.restore();

    // Bell curve path
    const steps = 180;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const z = Z_MIN + ((Z_MAX - Z_MIN) * i) / steps;
      const x = this.zToX(z, plot);
      const y = this.zToY(z, plot);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    // Under-glow stroke
    const grad = ctx.createLinearGradient(plot.x, 0, plot.x + plot.w, 0);
    grad.addColorStop(0, '#818CF8');
    grad.addColorStop(0.5, '#38BDF8');
    grad.addColorStop(1, '#A78BFA');

    ctx.shadowColor = this.flashIntensity > 0.1 ? this.flashColor : '#38BDF8';
    ctx.shadowBlur = 14 + this.flashIntensity * 26;
    ctx.strokeStyle = grad;
    ctx.lineWidth = 3 + this.flashIntensity * 2.2;
    ctx.stroke();

    // Crisp core highlight
    ctx.shadowBlur = 0;
    ctx.strokeStyle = this.flashIntensity > 0.25 ? '#FFFFFF' : 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    // Vivid wave sweep pulse along the arc when outlier/case completed
    if (this.waveSweep >= 0 && this.waveSweep <= 1.2) {
      const centerZ = Z_MIN + this.waveSweep * (Z_MAX - Z_MIN);
      const span = 0.65;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 32; i++) {
        const z = Math.max(Z_MIN, Math.min(Z_MAX, centerZ - span + (2 * span * i) / 32));
        const x = this.zToX(z, plot);
        const y = this.zToY(z, plot);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.shadowColor = '#FFFFFF';
      ctx.shadowBlur = 24;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawSigmaAxis(ctx: CanvasRenderingContext2D, plot: PlotRect): void {
    ctx.save();
    ctx.font = `600 ${plot.w < 460 ? 11 : 12}px "Space Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    for (let s = -3; s <= 3; s++) {
      const x = this.zToX(s, plot);
      ctx.fillStyle = s === 0 ? '#E2E8F0' : '#94A3B8';
      const label = s === 0 ? '0 (μ)' : s > 0 ? `+${s}σ` : `−${Math.abs(s)}σ`;
      ctx.fillText(label, x, plot.baselineY + 8);

      // Small tick
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, plot.baselineY - 3);
      ctx.lineTo(x, plot.baselineY + 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawContenderMarkers(ctx: CanvasRenderingContext2D, plot: PlotRect): void {
    const { contenders, progress, selectedIndex, phase } = this.latestState;
    if (!contenders.length) return;

    // Track placed label boxes to prevent overlap
    const placedLabels: Array<{ x: number; y: number; w: number; h: number }> = [];

    // Draw locked markers first, then active scrubbing marker on top
    const order = contenders.map((_, idx) => idx).sort((a, b) => {
      if (a === selectedIndex) return 1;
      if (b === selectedIndex) return -1;
      return a - b;
    });

    for (const idx of order) {
      const c = contenders[idx];
      const p = progress[idx];
      if (!c || !p) continue;

      const isActive = phase === 'standardize' && idx === selectedIndex && !p.locked;
      if (!p.locked && !isActive) continue;

      const z = Math.max(Z_MIN + 0.05, Math.min(Z_MAX - 0.05, p.currentZ));
      const mx = this.zToX(z, plot);
      const my = this.zToY(z, plot);

      // Vertical stem
      ctx.save();
      ctx.strokeStyle = c.color;
      ctx.lineWidth = isActive ? 2.2 : 1.8;
      if (isActive) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx, plot.baselineY);
      ctx.stroke();
      ctx.restore();

      // Glowing node on the bell curve
      ctx.save();
      ctx.shadowColor = c.color;
      ctx.shadowBlur = isActive ? 18 : 12;
      ctx.fillStyle = isActive ? '#FFFFFF' : c.color;
      ctx.beginPath();
      ctx.arc(mx, my, isActive ? 6.5 : 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Outlier halo ring when locked & |z| >= 2
      if (p.locked && p.isOutlier) {
        const pulse = 1 + 0.18 * Math.sin(this.time * 4.5 + idx);
        ctx.save();
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(mx, my, 10.5 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Floating tag above node (staggered if overlapping)
      const tagTitle = p.locked
        ? `${c.name}: z=${formatZ(p.targetZ)}`
        : `${c.name}: z=${formatZ(p.currentZ)}`;
      const tagSub = p.locked ? formatOrdinalPercentile(p.percentile) : 'Drag or step Z';

      ctx.save();
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      const w1 = ctx.measureText(tagTitle).width;
      ctx.font = '500 10px "Space Mono", monospace';
      const w2 = ctx.measureText(tagSub).width;
      const boxW = Math.max(w1, w2) + 18;
      const boxH = 34;

      let bx = mx - boxW / 2;
      bx = Math.max(plot.x - 4, Math.min(plot.x + plot.w - boxW + 4, bx));
      let by = my - boxH - 14;
      if (by < plot.y - 6) by = my + 14;

      // Avoid overlap with already-placed labels
      for (let attempt = 0; attempt < 5; attempt++) {
        const collides = placedLabels.some(
          (l) => bx < l.x + l.w + 6 && bx + boxW + 6 > l.x && by < l.y + l.h + 4 && by + boxH + 4 > l.y
        );
        if (!collides) break;
        by -= boxH + 6;
        if (by < plot.y - 8) {
          by = my + 16 + attempt * (boxH + 4);
        }
      }
      placedLabels.push({ x: bx, y: by, w: boxW, h: boxH });

      ctx.fillStyle = 'rgba(11, 16, 38, 0.92)';
      ctx.strokeStyle = c.color;
      ctx.lineWidth = isActive ? 1.8 : 1.25;
      this.roundRect(ctx, bx, by, boxW, boxH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(tagTitle, bx + boxW / 2, by + 4);

      ctx.fillStyle = p.locked ? c.color : '#94A3B8';
      ctx.font = '500 10px "Space Mono", monospace';
      ctx.fillText(tagSub, bx + boxW / 2, by + 18);
      ctx.restore();
    }
  }

  private drawVfx(ctx: CanvasRenderingContext2D): void {
    // Draw glowing spark trails tracing the Gaussian arc
    for (const s of this.arcSparks) {
      const alpha = Math.max(0, 1 - s.life / s.maxLife);
      if (s.trail.length > 1) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < s.trail.length; i++) {
          const pt = s.trail[i];
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = alpha * 0.85;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = s.size;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      const head = s.trail[s.trail.length - 1];
      if (head) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(head.x, head.y, s.size * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Draw burst particles
    for (const p of this.burstParticles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  private bindPointerEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.latestState.screen !== 'playing') return;
      const plot = this.getPlotRect();
      if (!this.isInsidePlot(e.clientX, e.clientY, plot)) return;

      if (this.latestState.phase === 'standardize') {
        this.isDraggingZ = true;
        this.activePointerId = e.pointerId;
        this.canvas.setPointerCapture?.(e.pointerId);
        this.updateScrubFromClientX(e.clientX, plot);
      } else if (this.latestState.phase === 'shade') {
        const bandIdx = this.clientXToBand(e.clientX, plot);
        if (bandIdx >= 0) {
          this.callbacks.onToggleBand(bandIdx);
        }
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.latestState.screen !== 'playing') return;
      const plot = this.getPlotRect();

      if (this.isDraggingZ && this.activePointerId === e.pointerId && this.latestState.phase === 'standardize') {
        this.updateScrubFromClientX(e.clientX, plot);
        return;
      }

      if (this.latestState.phase === 'shade' && this.isInsidePlot(e.clientX, e.clientY, plot)) {
        this.hoverBand = this.clientXToBand(e.clientX, plot);
        this.canvas.style.cursor = 'pointer';
      } else if (this.latestState.phase === 'standardize' && this.isInsidePlot(e.clientX, e.clientY, plot)) {
        this.hoverBand = -1;
        this.canvas.style.cursor = 'ew-resize';
      } else {
        this.hoverBand = -1;
        this.canvas.style.cursor = 'default';
      }
    });

    const endDrag = (e: PointerEvent) => {
      if (this.activePointerId === e.pointerId) {
        this.isDraggingZ = false;
        this.activePointerId = null;
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  private isInsidePlot(cx: number, cy: number, plot: PlotRect): boolean {
    return (
      cx >= plot.x - 16 &&
      cx <= plot.x + plot.w + 16 &&
      cy >= plot.y - 16 &&
      cy <= plot.baselineY + 34
    );
  }

  private updateScrubFromClientX(clientX: number, plot: PlotRect): void {
    const rawZ = this.xToZ(clientX, plot);
    const clamped = Math.max(-3.5, Math.min(3.5, rawZ));
    // Snap to 0.05 increments so players can hit exact values like +1.60, +2.40, -2.00 effortlessly
    const snapped = Math.round(clamped * 20) / 20;
    this.callbacks.onScrubZ(snapped);
  }

  private clientXToBand(clientX: number, plot: PlotRect): number {
    const z = this.xToZ(clientX, plot);
    for (const band of SIGMA_BANDS) {
      if (z >= band.zMin && z < band.zMax) return band.index;
    }
    if (z < -3) return 0;
    if (z >= 3) return 7;
    return -1;
  }
}
