interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'confetti' | 'coin';
}

const CONFETTI_COLORS = ['#10b981', '#0284c7', '#eab308', '#f97316', '#8b5cf6', '#ec4899'];

export class FxCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private alertFlash = 0;
  private width = 1280;
  private height = 720;
  private onResizeBound: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for FX canvas');
    }
    this.ctx = ctx;
    this.onResizeBound = () => this.resize();
    this.resize();
    window.addEventListener('resize', this.onResizeBound);
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public burstCoins(x?: number, y?: number, count = 14): void {
    const cx = x ?? this.width * 0.78;
    const cy = y ?? this.height * 0.45;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
      const speed = 170 + Math.random() * 220;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 30,
        y: cy + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 9 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        color: '#facc15',
        alpha: 1,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.45,
        kind: 'coin',
      });
    }
  }

  public burstConfetti(count = 85): void {
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      const startX = fromLeft ? this.width * 0.18 : this.width * 0.82;
      const startY = this.height * 0.65;
      const spread = (Math.random() - 0.5) * 0.9;
      const baseAngle = fromLeft ? -Math.PI * 0.34 : -Math.PI * 0.66;
      const speed = 340 + Math.random() * 380;
      this.particles.push({
        x: startX + (Math.random() - 0.5) * 60,
        y: startY + (Math.random() - 0.5) * 40,
        vx: Math.cos(baseAngle + spread) * speed,
        vy: Math.sin(baseAngle + spread) * speed - 120,
        size: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        alpha: 1,
        life: 0,
        maxLife: 2.0 + Math.random() * 1.3,
        kind: 'confetti',
      });
    }
  }

  public pulseAlert(): void {
    this.alertFlash = 1.0;
  }

  public step(dt: number): void {
    const clamped = Math.min(Math.max(dt, 0), 0.05);
    if (this.alertFlash > 0) {
      this.alertFlash = Math.max(0, this.alertFlash - clamped * 2.2);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += clamped;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const gravity = p.kind === 'coin' ? 680 : 420;
      p.vy += gravity * clamped;
      p.vx *= p.kind === 'confetti' ? 0.992 : 0.996;
      p.x += p.vx * clamped;
      p.y += p.vy * clamped;
      p.rot += p.vrot * clamped;
      const t = p.life / p.maxLife;
      p.alpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
    }

    this.render();
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    if (this.alertFlash > 0) {
      const grad = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        Math.min(this.width, this.height) * 0.25,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.65
      );
      grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
      grad.addColorStop(1, `rgba(220, 38, 38, ${(this.alertFlash * 0.28).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === 'coin') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ca8a04';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
      }
      ctx.restore();
    }
  }

  public dispose(): void {
    window.removeEventListener('resize', this.onResizeBound);
  }
}
