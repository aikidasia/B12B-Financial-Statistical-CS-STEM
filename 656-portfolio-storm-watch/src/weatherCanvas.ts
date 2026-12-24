import type { WeatherRegime } from './types';

interface RibbonParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

interface RegimePalette {
  tint: [number, number, number];
  ribbonA: [number, number, number];
  ribbonB: [number, number, number];
  ribbonC: [number, number, number];
  speed: number;
  turbulence: number;
}

const REGIME_PALETTES: Record<WeatherRegime, RegimePalette> = {
  calm: {
    tint: [14, 34, 58],
    ribbonA: [56, 189, 248],
    ribbonB: [99, 102, 241],
    ribbonC: [45, 212, 191],
    speed: 0.75,
    turbulence: 0.35,
  },
  bull: {
    tint: [10, 44, 42],
    ribbonA: [16, 185, 129],
    ribbonB: [52, 211, 153],
    ribbonC: [250, 204, 21],
    speed: 1.15,
    turbulence: 0.45,
  },
  inflation: {
    tint: [54, 32, 14],
    ribbonA: [245, 158, 11],
    ribbonB: [249, 115, 22],
    ribbonC: [253, 224, 71],
    speed: 1.0,
    turbulence: 0.7,
  },
  rate_shock: {
    tint: [16, 36, 68],
    ribbonA: [96, 165, 250],
    ribbonB: [186, 230, 253],
    ribbonC: [129, 140, 248],
    speed: 1.35,
    turbulence: 0.85,
  },
  crash: {
    tint: [58, 14, 28],
    ribbonA: [244, 63, 94],
    ribbonB: [225, 29, 72],
    ribbonC: [168, 85, 247],
    speed: 2.0,
    turbulence: 1.35,
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export class WeatherCanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bgImage: HTMLImageElement;
  private bgLoaded = false;

  private width = 1280;
  private height = 720;
  private time = 0;

  private targetRegime: WeatherRegime = 'calm';
  private curTint: [number, number, number] = [...REGIME_PALETTES.calm.tint];
  private curA: [number, number, number] = [...REGIME_PALETTES.calm.ribbonA];
  private curB: [number, number, number] = [...REGIME_PALETTES.calm.ribbonB];
  private curC: [number, number, number] = [...REGIME_PALETTES.calm.ribbonC];
  private curSpeed = REGIME_PALETTES.calm.speed;
  private curTurb = REGIME_PALETTES.calm.turbulence;

  private lightningAlpha = 0;
  private nextLightningIn = 1.6;
  private particles: RibbonParticle[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context for weather canvas');
    this.ctx = ctx;

    this.bgImage = new Image();
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = 'assets/backgrounds/observatory_bg.png';

    for (let i = 0; i < 42; i++) {
      this.particles.push({
        x: Math.random(),
        y: Math.random(),
        vx: 0.015 + Math.random() * 0.04,
        vy: -0.008 + Math.random() * 0.016,
        size: 1.2 + Math.random() * 2.4,
        alpha: 0.25 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.resize();
  }

  public setRegime(regime: WeatherRegime): void {
    if (regime === 'crash' && this.targetRegime !== 'crash') {
      this.lightningAlpha = 0.55;
      this.nextLightningIn = 1.2;
    }
    this.targetRegime = regime;
  }

  public triggerLightningFlash(): void {
    this.lightningAlpha = 0.65;
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public updateAndRender(dt: number): void {
    const safeDt = Math.min(dt, 0.05);
    const blend = Math.min(1, safeDt * 2.8);
    const pal = REGIME_PALETTES[this.targetRegime];

    this.curTint = lerpRgb(this.curTint, pal.tint, blend);
    this.curA = lerpRgb(this.curA, pal.ribbonA, blend);
    this.curB = lerpRgb(this.curB, pal.ribbonB, blend);
    this.curC = lerpRgb(this.curC, pal.ribbonC, blend);
    this.curSpeed = lerp(this.curSpeed, pal.speed, blend);
    this.curTurb = lerp(this.curTurb, pal.turbulence, blend);

    this.time += safeDt * this.curSpeed;

    if (this.targetRegime === 'crash') {
      this.nextLightningIn -= safeDt;
      if (this.nextLightningIn <= 0) {
        this.lightningAlpha = 0.35 + Math.random() * 0.32;
        this.nextLightningIn = 1.4 + Math.random() * 2.4;
      }
    }
    if (this.lightningAlpha > 0) {
      this.lightningAlpha = Math.max(0, this.lightningAlpha - safeDt * 1.9);
    }

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // 1. Base observatory backdrop (cover fit)
    ctx.fillStyle = '#060e1c';
    ctx.fillRect(0, 0, w, h);

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      const iw = this.bgImage.naturalWidth;
      const ih = this.bgImage.naturalHeight;
      const scale = Math.max(w / iw, h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (w - dw) * 0.5;
      const dy = (h - dh) * 0.5;
      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.drawImage(this.bgImage, dx, dy, dw, dh);
      ctx.restore();
    }

    // 2. Atmospheric regime tint gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(
      0,
      `rgba(${Math.round(this.curTint[0])}, ${Math.round(this.curTint[1])}, ${Math.round(
        this.curTint[2]
      )}, 0.72)`
    );
    grad.addColorStop(0.55, 'rgba(7, 15, 28, 0.58)');
    grad.addColorStop(1, 'rgba(4, 10, 20, 0.82)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 3. Animated Market-Cycle Weather Ribbons across upper & mid sky
    this.drawWeatherRibbon(ctx, w, h, h * 0.14, 24, 0.0042, 1.0, this.curA, 0.24, 38);
    this.drawWeatherRibbon(ctx, w, h, h * 0.22, 32, 0.0031, -0.82, this.curB, 0.18, 48);
    this.drawWeatherRibbon(ctx, w, h, h * 0.34, 18, 0.0052, 1.35, this.curC, 0.13, 28);

    // 4. Regime-specific atmospheric particles
    this.updateAndDrawParticles(ctx, w, h, safeDt);

    // 5. Crash storm lightning bolt + flash
    if (this.lightningAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 228, 236, ${this.lightningAlpha * 0.26})`;
      ctx.fillRect(0, 0, w, h);

      if (this.lightningAlpha > 0.22) {
        const bx = w * (0.28 + Math.sin(this.time * 7.3) * 0.22);
        ctx.strokeStyle = `rgba(255, 210, 224, ${this.lightningAlpha * 0.9})`;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = 'rgba(244, 63, 94, 0.9)';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        let cx = bx;
        let cy = 0;
        for (let i = 0; i < 6; i++) {
          cx += (i % 2 === 0 ? 1 : -1) * (16 + ((i * 11) % 20));
          cy += h * 0.095;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawWeatherRibbon(
    ctx: CanvasRenderingContext2D,
    w: number,
    _h: number,
    baseY: number,
    amp: number,
    freq: number,
    speedMul: number,
    rgb: [number, number, number],
    alpha: number,
    bandThickness: number
  ): void {
    const r = Math.round(rgb[0]);
    const g = Math.round(rgb[1]);
    const b = Math.round(rgb[2]);
    const steps = 42;
    const dx = w / steps;
    const t = this.time * speedMul;
    const turb = this.curTurb;

    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const x = i * dx;
      const y =
        baseY +
        Math.sin(x * freq + t * 1.4) * amp * (0.7 + turb * 0.5) +
        Math.cos(x * freq * 2.1 - t * 1.9) * (amp * 0.35 * turb);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const x = i * dx;
      const thick = bandThickness * (0.65 + 0.35 * Math.sin(x * 0.006 + t));
      const y =
        baseY +
        thick +
        Math.sin(x * freq + t * 1.4 + 0.45) * amp * (0.7 + turb * 0.5) +
        Math.cos(x * freq * 2.1 - t * 1.9) * (amp * 0.3 * turb);
      ctx.lineTo(x, y);
    }
    ctx.closePath();

    const ribbonGrad = ctx.createLinearGradient(0, baseY - amp, 0, baseY + bandThickness + amp);
    ribbonGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
    ribbonGrad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${alpha})`);
    ribbonGrad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${alpha * 1.15})`);
    ribbonGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = ribbonGrad;
    ctx.fill();

    // Crisp luminous spine line
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const x = i * dx;
      const y =
        baseY +
        bandThickness * 0.45 +
        Math.sin(x * freq + t * 1.4 + 0.2) * amp * (0.7 + turb * 0.5) +
        Math.cos(x * freq * 2.1 - t * 1.9) * (amp * 0.32 * turb);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.75, alpha * 2.4)})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  private updateAndDrawParticles(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    dt: number
  ): void {
    const r = Math.round(this.curA[0]);
    const g = Math.round(this.curA[1]);
    const b = Math.round(this.curA[2]);

    ctx.save();
    for (const p of this.particles) {
      if (this.targetRegime === 'crash') {
        // Diagonal storm rain streaks
        p.x -= dt * 0.24;
        p.y += dt * 0.55;
      } else if (this.targetRegime === 'bull') {
        // Rising emerald/gold updrafts
        p.x += p.vx * dt * 1.1;
        p.y -= dt * 0.06;
      } else if (this.targetRegime === 'inflation') {
        // Shimmering rising heat embers
        p.x += Math.sin(this.time * 2 + p.phase) * dt * 0.025;
        p.y -= dt * 0.045;
      } else if (this.targetRegime === 'rate_shock') {
        // Crisp drifting ice shards
        p.x += p.vx * dt * 1.6;
        p.y += dt * 0.035;
      } else {
        p.x += p.vx * dt * 0.6;
        p.y += p.vy * dt * 0.5;
      }

      if (p.x > 1.05) p.x = -0.05;
      if (p.x < -0.05) p.x = 1.05;
      if (p.y > 1.05) p.y = -0.05;
      if (p.y < -0.05) p.y = 1.05;

      const px = p.x * w;
      const py = p.y * h;

      if (this.targetRegime === 'crash') {
        ctx.strokeStyle = `rgba(251, 113, 133, ${p.alpha * 0.55})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 9, py - 18);
        ctx.stroke();
      } else {
        const pulse = 0.65 + 0.35 * Math.sin(this.time * 2.5 + p.phase);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${p.alpha * pulse * 0.65})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
