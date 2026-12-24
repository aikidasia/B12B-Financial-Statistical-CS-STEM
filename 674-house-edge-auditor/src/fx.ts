interface GraphParticle {
  kind: 'graph' | 'confetti';
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  scale: number;
  life: number;
  maxLife: number;
  color: string;
  curveSeed: number;
  trendDown: boolean;
}

const CONFETTI_COLORS = ['#ffb703', '#e63946', '#06d6a0', '#4cc9f0', '#fdf7ea'];

/**
 * Full-viewport transparent FX overlay that showers tiny animated actuarial
 * graphs and carnival confetti whenever the player nails an exact EV calculation.
 */
export class ActuarialFxOverlay {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: GraphParticle[] = [];
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D context for FX canvas');
    this.ctx = ctx;
    this.resize();
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public triggerExactEvShower(trendDown = true): void {
    const countGraphs = 24;
    const countConfetti = 44;

    for (let i = 0; i < countGraphs; i++) {
      const fromTop = i < 14;
      const x = fromTop
        ? Math.random() * this.width
        : this.width * (0.2 + Math.random() * 0.6);
      const y = fromTop ? -30 - Math.random() * 140 : this.height * 0.48;
      this.particles.push({
        kind: 'graph',
        x,
        y,
        vx: (Math.random() - 0.5) * (fromTop ? 120 : 420),
        vy: fromTop ? 80 + Math.random() * 150 : -240 - Math.random() * 280,
        rot: (Math.random() - 0.5) * 0.9,
        vrot: (Math.random() - 0.5) * 2.8,
        scale: 0.62 + Math.random() * 0.36,
        life: 0,
        maxLife: 2.3 + Math.random() * 1.1,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        curveSeed: Math.random() * 10,
        trendDown: i % 3 === 0 ? !trendDown : trendDown,
      });
    }

    for (let i = 0; i < countConfetti; i++) {
      this.particles.push({
        kind: 'confetti',
        x: Math.random() * this.width,
        y: -20 - Math.random() * 180,
        vx: (Math.random() - 0.5) * 160,
        vy: 110 + Math.random() * 210,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
        scale: 0.8 + Math.random() * 0.7,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.2,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        curveSeed: 0,
        trendDown: false,
      });
    }
  }

  public triggerMiniSpark(xRatio = 0.5, yRatio = 0.5, accent = '#06d6a0'): void {
    const cx = this.width * xRatio;
    const cy = this.height * yRatio;
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const spd = 110 + Math.random() * 140;
      this.particles.push({
        kind: i % 2 === 0 ? 'graph' : 'confetti',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        rot: (Math.random() - 0.5) * 0.6,
        vrot: (Math.random() - 0.5) * 3.5,
        scale: 0.65 + Math.random() * 0.3,
        life: 0,
        maxLife: 1.25 + Math.random() * 0.45,
        color: accent,
        curveSeed: Math.random() * 10,
        trendDown: accent === '#e63946',
      });
    }
  }

  public update(dt: number): void {
    if (this.particles.length === 0) return;

    const gravity = 380;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife || p.y > this.height + 90) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += gravity * dt;
      p.vx *= Math.pow(0.96, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }
  }

  public render(): void {
    this.ctx.clearRect(0, 0, this.width, this.height);
    if (this.particles.length === 0) return;

    for (const p of this.particles) {
      const fade = Math.max(0, 1 - Math.max(0, (p.life - p.maxLife * 0.65) / (p.maxLife * 0.35)));
      this.ctx.save();
      this.ctx.globalAlpha = fade;
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate(p.rot);
      this.ctx.scale(p.scale, p.scale);

      if (p.kind === 'graph') {
        this.drawTinyActuarialGraph(p);
      } else {
        this.ctx.fillStyle = p.color;
        this.ctx.fillRect(-5, -3, 10, 6);
      }
      this.ctx.restore();
    }
  }

  private drawTinyActuarialGraph(p: GraphParticle): void {
    const w = 44;
    const h = 32;
    const x0 = -w / 2;
    const y0 = -h / 2;

    // Cream actuarial card backing
    this.ctx.fillStyle = '#fdf7ea';
    this.ctx.strokeStyle = '#14192b';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.roundRect(x0, y0, w, h, 4);
    this.ctx.fill();
    this.ctx.stroke();

    // Subtle graph paper grid
    this.ctx.strokeStyle = 'rgba(20, 25, 43, 0.14)';
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    for (let gx = x0 + 10; gx < x0 + w; gx += 10) {
      this.ctx.moveTo(gx, y0 + 4);
      this.ctx.lineTo(gx, y0 + h - 4);
    }
    for (let gy = y0 + 9; gy < y0 + h; gy += 9) {
      this.ctx.moveTo(x0 + 4, gy);
      this.ctx.lineTo(x0 + w - 4, gy);
    }
    this.ctx.stroke();

    // Dashed EV line
    const targetY = p.trendDown ? y0 + h - 9 : y0 + 10;
    this.ctx.save();
    this.ctx.strokeStyle = '#ffb703';
    this.ctx.setLineDash([3, 2]);
    this.ctx.lineWidth = 1.4;
    this.ctx.beginPath();
    this.ctx.moveTo(x0 + 5, targetY);
    this.ctx.lineTo(x0 + w - 5, targetY);
    this.ctx.stroke();
    this.ctx.restore();

    // Convergence curve
    this.ctx.strokeStyle = p.trendDown ? '#e63946' : '#06d6a0';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    for (let step = 0; step <= 6; step++) {
      const t = step / 6;
      const px = x0 + 5 + t * (w - 10);
      const damp = Math.exp(-t * 2.6);
      const wave = Math.sin(t * 9 + p.curveSeed) * 8 * damp;
      const py = targetY + wave;
      if (step === 0) this.ctx.moveTo(px, py);
      else this.ctx.lineTo(px, py);
    }
    this.ctx.stroke();
  }
}
