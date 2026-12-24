import { formatCompactCurrency, formatCurrency, formatPercent } from './taxModel';
import type {
  BubbleParticle,
  FloatingCallout,
  FlowDroplet,
  GameMode,
  RippleWave,
  TaxBreakdown,
} from './types';

export interface StageBounds {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface TankRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HydraulicsRenderState {
  breakdown: TaxBreakdown;
  baselineBreakdown: TaxBreakdown | null;
  mode: GameMode;
  isPouring: boolean;
  helperActive: boolean;
  bonusDropFlash: number; // 0..1
  bonusDropLabel: string;
}

export class HydraulicsRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private time = 0;

  private smoothFills: number[] = [0, 0, 0, 0, 0, 0];
  private tankFlash: number[] = [0, 0, 0, 0, 0, 0];
  private bubbles: BubbleParticle[] = [];
  private droplets: FlowDroplet[] = [];
  private callouts: FloatingCallout[] = [];
  private ripple: RippleWave = {
    progress: 0,
    active: false,
    intensity: 0,
    color: '#34d399',
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.seedParticles();
    this.resize();
  }

  private seedParticles(): void {
    this.bubbles = [];
    for (let t = 0; t < 6; t++) {
      for (let i = 0; i < 6; i++) {
        this.bubbles.push({
          tierIndex: t,
          xNorm: 0.14 + Math.random() * 0.72,
          yNorm: Math.random() * 0.85,
          radius: 1.8 + Math.random() * 2.6,
          speed: 0.16 + Math.random() * 0.24,
          wobblePhase: Math.random() * Math.PI * 2,
        });
      }
    }

    this.droplets = [];
    for (let t = 0; t < 6; t++) {
      for (let i = 0; i < 3; i++) {
        this.droplets.push({
          tierIndex: t,
          kind: 'takehome',
          t: i / 3,
          speed: 0.85 + Math.random() * 0.25,
          radius: 3.2,
        });
        if (t > 0) {
          this.droplets.push({
            tierIndex: t,
            kind: 'tax',
            t: (i + 0.5) / 3,
            speed: 0.8 + Math.random() * 0.25,
            radius: 2.8,
          });
        }
        if (t < 5) {
          this.droplets.push({
            tierIndex: t,
            kind: 'overflow',
            t: i / 3,
            speed: 1.45,
            radius: 3.0,
          });
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      this.droplets.push({
        tierIndex: 0,
        kind: 'inlet',
        t: i / 4,
        speed: 1.65,
        radius: 3.4,
      });
    }
  }

  resize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect?.width ?? window.innerWidth));
    const cssH = Math.max(240, Math.round(rect?.height ?? window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = cssW;
    this.height = cssH;
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
  }

  flashTier(tierIndex: number): void {
    if (tierIndex >= 0 && tierIndex < this.tankFlash.length) {
      this.tankFlash[tierIndex] = 1.0;
    }
  }

  snapFills(breakdown: TaxBreakdown): void {
    for (let i = 0; i < 6; i++) {
      this.smoothFills[i] = breakdown.tiers[i]?.fillRatio ?? 0;
    }
  }

  triggerCascadeRipple(color = '#2dd4bf'): void {
    this.ripple = {
      progress: 0,
      active: true,
      intensity: 1.0,
      color,
    };
    for (let i = 0; i < this.tankFlash.length; i++) {
      this.tankFlash[i] = Math.max(this.tankFlash[i], 0.85);
    }
  }

  spawnCallout(text: string, xNorm: number, yNorm: number, color: string): void {
    this.callouts.push({
      text,
      xNorm,
      yNorm,
      color,
      age: 0,
      maxAge: 2.0,
    });
    if (this.callouts.length > 8) {
      this.callouts.shift();
    }
  }

  step(dt: number, state: HydraulicsRenderState): void {
    this.time += dt;

    // Smooth tank liquid interpolation
    const lerpRate = state.isPouring ? 11.0 : 9.0;
    const alpha = 1 - Math.exp(-lerpRate * dt);
    for (let i = 0; i < 6; i++) {
      const target = state.breakdown.tiers[i]?.fillRatio ?? 0;
      this.smoothFills[i] += (target - this.smoothFills[i]) * alpha;
      if (Math.abs(target - this.smoothFills[i]) < 0.0005) {
        this.smoothFills[i] = target;
      }
      if (this.tankFlash[i] > 0) {
        this.tankFlash[i] = Math.max(0, this.tankFlash[i] - dt * 1.9);
      }
    }

    // Ripple wave update
    if (this.ripple.active) {
      this.ripple.progress += dt * 0.95;
      this.ripple.intensity = Math.max(0, 1 - this.ripple.progress * 0.85);
      if (this.ripple.progress >= 1.25) {
        this.ripple.active = false;
      }
    }

    // Bubbles
    for (const b of this.bubbles) {
      const fill = this.smoothFills[b.tierIndex] ?? 0;
      if (fill > 0.04) {
        b.yNorm += b.speed * dt * (state.isPouring ? 1.8 : 1.0);
        if (b.yNorm >= fill) {
          b.yNorm = 0.03;
          b.xNorm = 0.14 + Math.random() * 0.72;
        }
      }
    }

    // Flow droplets
    const flowMult = state.isPouring ? 1.7 : 1.0;
    for (const d of this.droplets) {
      d.t = (d.t + d.speed * flowMult * dt) % 1;
    }

    // Callouts
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].age += dt;
      if (this.callouts[i].age >= this.callouts[i].maxAge) {
        this.callouts.splice(i, 1);
      }
    }
  }

  render(state: HydraulicsRenderState, bounds: StageBounds): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this.drawBackdrop(ctx);

    const safeLeft = Math.max(12, bounds.left);
    const safeRight = Math.min(this.width - 12, bounds.right);
    const safeTop = Math.max(12, bounds.top);
    const safeBottom = Math.min(this.height - 12, bounds.bottom);
    const stageW = Math.max(260, safeRight - safeLeft);
    const stageH = Math.max(140, safeBottom - safeTop);
    const compact = stageH < 245 || stageW < 640;

    // Layout 6 tanks in a descending staircase from left to right
    const tankCount = 6;
    const gap = Math.max(8, Math.min(26, stageW * 0.022));
    const maxTotalW = Math.min(stageW * 0.94, 1140);
    const tankW = Math.max(38, (maxTotalW - gap * (tankCount - 1)) / tankCount);
    const totalW = tankW * tankCount + gap * (tankCount - 1);
    const startX = safeLeft + (stageW - totalW) * 0.5;

    const headerAllowance = compact ? 30 : 44;
    const footerAllowance = compact ? 46 : 64;
    const usableH = Math.max(76, stageH - headerAllowance - footerAllowance);
    const stairDropTotal = Math.min(usableH * 0.22, compact ? 22 : 42);
    const tankH = Math.max(64, usableH - stairDropTotal);

    const rects: TankRect[] = [];
    for (let i = 0; i < tankCount; i++) {
      const x = startX + i * (tankW + gap);
      const y = safeTop + headerAllowance + (i / (tankCount - 1)) * stairDropTotal;
      rects.push({ x, y, w: tankW, h: tankH });
    }

    const manifoldY = safeBottom - (compact ? 24 : 34);

    // 1. Inlet spigot pouring into Tank 0
    this.drawInletPipe(ctx, rects[0], state, compact);

    // 2. Overflow spouts between adjacent tanks
    for (let i = 0; i < tankCount - 1; i++) {
      const tierState = state.breakdown.tiers[i];
      const overflowing = (tierState?.overflowOut ?? 0) > 1;
      this.drawOverflowSpout(
        ctx,
        rects[i],
        rects[i + 1],
        tierState.tier.colorLight,
        overflowing,
        i,
      );
    }

    // 3. Dual outflow pipes from tanks down to Take-Home & Tax collector bar
    this.drawOutflowManifolds(ctx, rects, state, manifoldY, compact);

    // 4. Tanks (glass walls, animated water, bubbles, baseline markers, labels)
    for (let i = 0; i < tankCount; i++) {
      this.drawTank(ctx, rects[i], i, state, compact);
    }

    // 5. Cascade ripple wave beam if active
    if (this.ripple.active) {
      this.drawCascadeRippleOverlay(ctx, rects);
    }

    // 6. Surprise Bonus Drop visual surge
    if (state.bonusDropFlash > 0.01) {
      this.drawBonusDropEffect(ctx, rects[0], state.bonusDropFlash, state.bonusDropLabel);
    }

    // 7. Floating callouts
    this.drawCallouts(ctx, safeLeft, safeTop, stageW, stageH);

    ctx.restore();
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D): void {
    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, '#091121');
    grad.addColorStop(0.55, '#0e192e');
    grad.addColorStop(1, '#09111f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle radial spotlight behind hydraulic tower
    const radial = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.45,
      20,
      this.width * 0.5,
      this.height * 0.48,
      Math.max(this.width, this.height) * 0.65,
    );
    radial.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
    radial.addColorStop(0.55, 'rgba(16, 185, 129, 0.03)');
    radial.addColorStop(1, 'rgba(9, 17, 33, 0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, this.width, this.height);

    // Crisp drafting grid
    const step = 36;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < this.width; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, this.height);
    }
    for (let y = 0; y < this.height; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(this.width, y + 0.5);
    }
    ctx.stroke();
  }

  private drawInletPipe(
    ctx: CanvasRenderingContext2D,
    firstTank: TankRect,
    state: HydraulicsRenderState,
    compact: boolean,
  ): void {
    const entryX = firstTank.x + 14;
    const pipeY = firstTank.y + 12;
    const pipeStartX = Math.max(8, firstTank.x - (compact ? 18 : 34));
    const active = state.breakdown.grossIncome > 0;

    ctx.save();
    // Horizontal chrome/glass feeder pipe entering upper-left of Tank 0
    ctx.beginPath();
    ctx.moveTo(pipeStartX, pipeY);
    ctx.lineTo(entryX, pipeY);
    ctx.strokeStyle = active ? 'rgba(148, 163, 184, 0.55)' : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = compact ? 8 : 11;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Valve collar at tank wall
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1.2;
    this.roundRect(ctx, firstTank.x - 5, pipeY - 7, 10, 14, 3);
    ctx.fill();
    ctx.stroke();

    // Pouring stream into tank 0
    if (active) {
      ctx.beginPath();
      ctx.moveTo(pipeStartX, pipeY);
      ctx.lineTo(entryX, pipeY);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = compact ? 4 : 5.5;
      ctx.stroke();

      const fillY =
        firstTank.y + firstTank.h - this.smoothFills[0] * (firstTank.h - 6);
      if (fillY > pipeY) {
        const streamGrad = ctx.createLinearGradient(0, pipeY, 0, fillY);
        streamGrad.addColorStop(0, 'rgba(52, 211, 153, 0.92)');
        streamGrad.addColorStop(1, 'rgba(16, 185, 129, 0.45)');
        const streamW = state.isPouring ? 5.5 : 3.5;
        ctx.fillStyle = streamGrad;
        ctx.fillRect(entryX - streamW / 2, pipeY, streamW, Math.max(0, fillY - pipeY));

        // Animated droplets along inlet stream
        ctx.fillStyle = '#a7f3d0';
        for (const d of this.droplets) {
          if (d.kind !== 'inlet') continue;
          const dy = pipeY + d.t * Math.max(10, fillY - pipeY);
          ctx.beginPath();
          ctx.arc(entryX, dy, d.radius * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Subtle INLET label to the left of the pipe
    if (!compact && firstTank.x > 46) {
      ctx.font = '700 10px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('IN', pipeStartX - 6, pipeY);
    }
    ctx.restore();
  }

  private drawOverflowSpout(
    ctx: CanvasRenderingContext2D,
    from: TankRect,
    to: TankRect,
    colorLight: string,
    overflowing: boolean,
    tierIndex: number,
  ): void {
    const startX = from.x + from.w;
    const startY = from.y + 12;
    const endX = to.x + to.w * 0.25;
    const endY = to.y + 4;
    const midX = (startX + endX) * 0.52;

    ctx.save();
    // Translucent glass pipe track
    ctx.beginPath();
    ctx.moveTo(startX - 2, startY);
    ctx.quadraticCurveTo(midX, startY - 2, endX, endY);
    ctx.strokeStyle = overflowing
      ? 'rgba(148, 163, 184, 0.45)'
      : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.stroke();

    if (overflowing) {
      // Glowing liquid arc
      ctx.beginPath();
      ctx.moveTo(startX - 2, startY);
      ctx.quadraticCurveTo(midX, startY - 2, endX, endY);
      ctx.strokeStyle = colorLight;
      ctx.lineWidth = 4.5;
      ctx.shadowColor = colorLight;
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Vertical pour into receiving tank surface
      const targetFill = this.smoothFills[tierIndex + 1] ?? 0;
      const surfaceY = to.y + to.h - targetFill * (to.h - 6);
      if (surfaceY > endY + 2) {
        const grad = ctx.createLinearGradient(0, endY, 0, surfaceY);
        grad.addColorStop(0, colorLight);
        grad.addColorStop(1, 'rgba(255,255,255,0.2)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX, surfaceY);
        ctx.stroke();
      }

      // Animated overflow beads
      ctx.fillStyle = '#ffffff';
      for (const d of this.droplets) {
        if (d.kind !== 'overflow' || d.tierIndex !== tierIndex) continue;
        const t = d.t;
        const bx = (1 - t) * (1 - t) * (startX - 2) + 2 * (1 - t) * t * midX + t * t * endX;
        const by = (1 - t) * (1 - t) * startY + 2 * (1 - t) * t * (startY - 2) + t * t * endY;
        ctx.beginPath();
        ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawOutflowManifolds(
    ctx: CanvasRenderingContext2D,
    rects: TankRect[],
    state: HydraulicsRenderState,
    manifoldY: number,
    compact: boolean,
  ): void {
    const leftX = rects[0].x;
    const rightX = rects[rects.length - 1].x + rects[rects.length - 1].w;
    const totalW = rightX - leftX;
    const barH = compact ? 18 : 22;
    const barY = manifoldY - barH * 0.5;

    ctx.save();

    // Vertical drop pipes from each tank to the collector manifold
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      const tierState = state.breakdown.tiers[i];
      const active = tierState.isActive;
      const takeHomeRatio = 1 - tierState.tier.rate;
      const taxRatio = tierState.tier.rate;

      const thX = r.x + r.w * (tierState.tier.rate === 0 ? 0.5 : 0.34);
      const txX = r.x + r.w * 0.68;
      const pipeTop = r.y + r.h;
      const pipeBottom = barY;

      // Take-Home Pipe (Emerald/Teal)
      ctx.strokeStyle = active ? 'rgba(16, 185, 129, 0.3)' : 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = Math.max(4, 7 * takeHomeRatio);
      ctx.beginPath();
      ctx.moveTo(thX, pipeTop);
      ctx.lineTo(thX, pipeBottom);
      ctx.stroke();

      if (active) {
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = Math.max(2, 3.6 * takeHomeRatio);
        ctx.beginPath();
        ctx.moveTo(thX, pipeTop);
        ctx.lineTo(thX, pipeBottom);
        ctx.stroke();

        // Droplets
        ctx.fillStyle = '#a7f3d0';
        for (const d of this.droplets) {
          if (d.kind !== 'takehome' || d.tierIndex !== i) continue;
          const dy = pipeTop + d.t * Math.max(8, pipeBottom - pipeTop);
          ctx.beginPath();
          ctx.arc(thX, dy, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Tax Pipe (Amber/Coral) - only for taxable brackets (i > 0)
      if (taxRatio > 0) {
        ctx.strokeStyle = active ? 'rgba(244, 63, 94, 0.28)' : 'rgba(148, 163, 184, 0.1)';
        ctx.lineWidth = Math.max(3, 8 * taxRatio + 1.5);
        ctx.beginPath();
        ctx.moveTo(txX, pipeTop);
        ctx.lineTo(txX, pipeBottom);
        ctx.stroke();

        if (active) {
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = Math.max(1.8, 4.2 * taxRatio + 0.8);
          ctx.beginPath();
          ctx.moveTo(txX, pipeTop);
          ctx.lineTo(txX, pipeBottom);
          ctx.stroke();

          ctx.fillStyle = '#fecdd3';
          for (const d of this.droplets) {
            if (d.kind !== 'tax' || d.tierIndex !== i) continue;
            const dy = pipeTop + d.t * Math.max(8, pipeBottom - pipeTop);
            ctx.beginPath();
            ctx.arc(txX, dy, 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Bottom Collector Proportion Bar (Take-Home vs Tax Withheld)
    const gross = state.breakdown.grossIncome;
    const keptFrac = gross > 0 ? state.breakdown.takeHomePay / gross : 1;
    const taxFrac = gross > 0 ? state.breakdown.totalTax / gross : 0;

    // Outer glass trough
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, leftX, barY, totalW, barH, barH * 0.5);
    ctx.fill();
    ctx.stroke();

    if (gross > 0) {
      ctx.save();
      this.roundRect(ctx, leftX + 2, barY + 2, totalW - 4, barH - 4, (barH - 4) * 0.5);
      ctx.clip();

      const keptW = (totalW - 4) * keptFrac;
      const thGrad = ctx.createLinearGradient(leftX, barY, leftX + keptW, barY);
      thGrad.addColorStop(0, '#059669');
      thGrad.addColorStop(1, '#14b8a6');
      ctx.fillStyle = thGrad;
      ctx.fillRect(leftX + 2, barY + 2, keptW, barH - 4);

      if (taxFrac > 0.001) {
        const txGrad = ctx.createLinearGradient(leftX + 2 + keptW, barY, rightX, barY);
        txGrad.addColorStop(0, '#f59e0b');
        txGrad.addColorStop(1, '#f43f5e');
        ctx.fillStyle = txGrad;
        ctx.fillRect(leftX + 2 + keptW, barY + 2, totalW - 4 - keptW, barH - 4);
      }
      ctx.restore();
    }

    // Crisp collector bar labels
    ctx.font = `700 ${compact ? 11 : 12}px "Space Mono", monospace`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    const thText =
      gross > 0
        ? `TAKE-HOME ${formatCurrency(state.breakdown.takeHomePay)} (${formatPercent(keptFrac, 1)})`
        : 'TAKE-HOME PAY (0% TAX ON FIRST $14.6K)';
    ctx.fillText(thText, leftX + 12, manifoldY + 0.5);

    if (gross > 0 && totalW > 360) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff1f2';
      const txText = `TAX ${formatCurrency(state.breakdown.totalTax)} (${formatPercent(taxFrac, 1)})`;
      ctx.fillText(txText, rightX - 12, manifoldY + 0.5);
    }

    ctx.restore();
  }

  private drawTank(
    ctx: CanvasRenderingContext2D,
    rect: TankRect,
    index: number,
    state: HydraulicsRenderState,
    compact: boolean,
  ): void {
    const tierState = state.breakdown.tiers[index];
    const tier = tierState.tier;
    const fill = this.smoothFills[index] ?? 0;
    const flash = this.tankFlash[index] ?? 0;
    const isActive = tierState.isActive;

    // Ripple wave excitation for this tank
    let rippleBoost = 0;
    if (this.ripple.active) {
      const tankPos = index / 5;
      const dist = Math.abs(this.ripple.progress - tankPos);
      if (dist < 0.3) {
        rippleBoost = (1 - dist / 0.3) * this.ripple.intensity;
      }
    }

    ctx.save();

    // Active glow behind tank
    if (isActive || flash > 0.05 || rippleBoost > 0.05) {
      ctx.shadowColor = rippleBoost > 0.2 ? this.ripple.color : tier.colorGlow;
      ctx.shadowBlur = 12 + flash * 16 + rippleBoost * 18;
    }

    // Tank glass background
    const bgGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
    bgGrad.addColorStop(0, 'rgba(15, 23, 42, 0.88)');
    bgGrad.addColorStop(1, 'rgba(30, 41, 59, 0.72)');
    ctx.fillStyle = bgGrad;
    this.roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Liquid clipped inside tank
    if (fill > 0.002) {
      ctx.save();
      this.roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 8);
      ctx.clip();

      const liquidH = fill * (rect.h - 4);
      const surfaceY = rect.y + rect.h - 2 - liquidH;
      const waveAmp = (state.isPouring ? 3.2 : 1.6) + rippleBoost * 5.5;

      const liqGrad = ctx.createLinearGradient(rect.x, surfaceY, rect.x, rect.y + rect.h);
      liqGrad.addColorStop(0, tier.colorLight);
      liqGrad.addColorStop(1, tier.color);
      ctx.fillStyle = liqGrad;

      ctx.beginPath();
      ctx.moveTo(rect.x, rect.y + rect.h);
      ctx.lineTo(rect.x, surfaceY);
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const wx = rect.x + frac * rect.w;
        const wy =
          surfaceY +
          Math.sin(frac * Math.PI * 2 + this.time * 4.2 + index * 1.1) * waveAmp +
          Math.cos(frac * Math.PI * 4 - this.time * 2.8) * (waveAmp * 0.35);
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(rect.x + rect.w, rect.y + rect.h);
      ctx.closePath();
      ctx.fill();

      // Highlight raise slice above baseline in Puzzle mode
      const baselineFill = state.baselineBreakdown?.tiers[index]?.fillRatio ?? 0;
      if (state.mode === 'puzzle' && baselineFill < fill - 0.01 && baselineFill >= 0) {
        const baseY = rect.y + rect.h - 2 - baselineFill * (rect.h - 4);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(rect.x + 2, surfaceY, rect.w - 4, Math.max(0, baseY - surfaceY));
      }

      // Bright surface meniscus line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const wx = rect.x + frac * rect.w;
        const wy =
          surfaceY +
          Math.sin(frac * Math.PI * 2 + this.time * 4.2 + index * 1.1) * waveAmp +
          Math.cos(frac * Math.PI * 4 - this.time * 2.8) * (waveAmp * 0.35);
        if (s === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // Bubbles
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      for (const b of this.bubbles) {
        if (b.tierIndex !== index || b.yNorm > fill) continue;
        const bx = rect.x + b.xNorm * rect.w + Math.sin(this.time * 3 + b.wobblePhase) * 2.5;
        const by = rect.y + rect.h - 4 - b.yNorm * (rect.h - 8);
        ctx.beginPath();
        ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // Baseline salary dashed watermark line in Puzzle mode
    const baseFill = state.baselineBreakdown?.tiers[index]?.fillRatio ?? 0;
    if (state.mode === 'puzzle' && baseFill > 0.01 && baseFill < 0.995) {
      const baseY = rect.y + rect.h - 2 - baseFill * (rect.h - 4);
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(rect.x + 4, baseY);
      ctx.lineTo(rect.x + rect.w - 4, baseY);
      ctx.stroke();
      ctx.restore();
    }

    // Glass specular reflection streak on left edge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    this.roundRect(ctx, rect.x + 5, rect.y + 8, Math.max(4, rect.w * 0.11), rect.h - 16, 4);
    ctx.fill();

    // Graduation ticks on right edge
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
    ctx.lineWidth = 1;
    for (let t = 1; t <= 3; t++) {
      const ty = rect.y + (rect.h * t) / 4;
      ctx.beginPath();
      ctx.moveTo(rect.x + rect.w - 10, ty);
      ctx.lineTo(rect.x + rect.w - 3, ty);
      ctx.stroke();
    }

    // Tank border
    ctx.strokeStyle =
      rippleBoost > 0.15
        ? '#5eead4'
        : isActive
          ? tier.colorLight
          : 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = isActive || flash > 0.1 ? 2.2 : 1.4;
    this.roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.stroke();

    // Top Marginal Rate Pill Badge
    const badgeH = compact ? 18 : 22;
    const badgeW = Math.min(rect.w + 4, Math.max(rect.w * 0.88, compact ? 52 : 76));
    const badgeX = rect.x + (rect.w - badgeW) * 0.5;
    const badgeY = rect.y - badgeH - (compact ? 4 : 6);

    ctx.fillStyle = isActive ? tier.color : 'rgba(30, 41, 59, 0.92)';
    ctx.strokeStyle = isActive ? '#ffffff' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = isActive ? 1.4 : 1;
    this.roundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH * 0.5);
    ctx.fill();
    ctx.stroke();

    ctx.font = `700 ${compact ? 10 : 12}px "Chakra Petch", sans-serif`;
    ctx.fillStyle = isActive ? '#091121' : '#cbd5e1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const badgeLabel =
      index === 0
        ? state.breakdown.bonusDeduction > 0
          ? '0% +SHIELD'
          : compact
            ? '0% DED'
            : '0% DEDUCT'
        : `${Math.round(tier.rate * 100)}% TAX`;
    ctx.fillText(badgeLabel, rect.x + rect.w * 0.5, badgeY + badgeH * 0.5 + 0.5);

    // Dollar amount inside tank (backed with a dark pill for razor contrast)
    const pillW = Math.min(rect.w - 8, compact ? 54 : 78);
    const pillH = compact ? 28 : 36;
    const pillX = rect.x + (rect.w - pillW) * 0.5;
    const pillY = rect.y + rect.h * 0.5 - pillH * 0.5;

    ctx.fillStyle = 'rgba(9, 17, 33, 0.78)';
    ctx.strokeStyle = isActive ? 'rgba(255,255,255,0.22)' : 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    this.roundRect(ctx, pillX, pillY, pillW, pillH, 7);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `700 ${compact ? 10 : 13}px "Space Mono", monospace`;
    ctx.fillStyle = isActive ? '#f8fafc' : '#64748b';
    ctx.fillText(
      tierState.dollarsInTier > 0 ? formatCompactCurrency(tierState.dollarsInTier) : '$0',
      rect.x + rect.w * 0.5,
      pillY + (compact ? 10 : 13),
    );

    ctx.font = `700 ${compact ? 8 : 10}px "Chakra Petch", sans-serif`;
    ctx.fillStyle = isActive ? '#94a3b8' : '#475569';
    const capLabel =
      tierState.capacity === Infinity
        ? 'OVERFLOW'
        : `/ ${formatCompactCurrency(tierState.capacity)}`;
    ctx.fillText(capLabel, rect.x + rect.w * 0.5, pillY + (compact ? 21 : 27));

    // Deduction Helper slice hint above badge when active
    if (state.helperActive && isActive && !compact) {
      const keepPct = Math.round((1 - tier.rate) * 100);
      ctx.font = '700 10px "Space Mono", monospace';
      ctx.fillStyle = '#5eead4';
      ctx.fillText(`KEEP ${keepPct}%`, rect.x + rect.w * 0.5, badgeY - 8);
    }

    ctx.restore();
  }

  private drawCascadeRippleOverlay(ctx: CanvasRenderingContext2D, rects: TankRect[]): void {
    const first = rects[0];
    const last = rects[rects.length - 1];
    const x = first.x + (last.x + last.w - first.x) * Math.min(1, this.ripple.progress);
    const y = (first.y + last.y + last.h) * 0.5;
    const radius = 32 + this.ripple.progress * 70;

    ctx.save();
    ctx.strokeStyle = `rgba(94, 234, 212, ${this.ripple.intensity * 0.7})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawBonusDropEffect(
    ctx: CanvasRenderingContext2D,
    firstTank: TankRect,
    flash: number,
    label: string,
  ): void {
    const cx = firstTank.x + firstTank.w * 0.5;
    const cy = firstTank.y - 12 + (1 - flash) * 28;
    ctx.save();
    ctx.globalAlpha = Math.min(1, flash * 1.4);
    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, 10 + (1 - flash) * 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.font = '700 14px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx + 44, Math.max(24, cy - 16));
    ctx.restore();
  }

  private drawCallouts(
    ctx: CanvasRenderingContext2D,
    left: number,
    top: number,
    stageW: number,
    stageH: number,
  ): void {
    ctx.save();
    for (const c of this.callouts) {
      const progress = c.age / c.maxAge;
      const alpha = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);
      const x = left + c.xNorm * stageW;
      const y = top + c.yNorm * stageH - progress * 28;
      ctx.globalAlpha = alpha;
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(9, 17, 33, 0.85)';
      const w = ctx.measureText(c.text).width + 18;
      this.roundRect(ctx, x - w * 0.5, y - 13, w, 24, 12);
      ctx.fill();
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, x, y + 3);
    }
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    const radius = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}
