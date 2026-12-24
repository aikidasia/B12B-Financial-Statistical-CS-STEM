interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  confetti?: boolean;
  rot?: number;
  vrot?: number;
}

interface PulseRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export class BackdropRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private time = 0;
  private particles: Particle[] = [];
  private rings: PulseRing[] = [];
  private heatLevel = 0.7; // 0 = debt-free emerald, 1 = high APR burn amber/crimson
  private resizeHandler: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for backdrop canvas');
    }
    this.ctx = ctx;

    this.resizeHandler = () => this.resize();
    window.addEventListener('resize', this.resizeHandler);
    this.resize();
    this.seedAmbientParticles();
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, window.innerWidth);
    this.height = Math.max(320, window.innerHeight);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setHeatLevel(level: number): void {
    this.heatLevel = Math.max(0, Math.min(1, level));
  }

  emitPaymentBurst(positive: boolean): void {
    const count = positive ? 14 : 8;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: this.width * (0.25 + Math.random() * 0.65),
        y: this.height * (0.35 + Math.random() * 0.45),
        vx: (Math.random() - 0.5) * 45,
        vy: positive ? -35 - Math.random() * 65 : 15 + Math.random() * 35,
        size: 2 + Math.random() * 2.5,
        alpha: 0.9,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.6,
        color: positive ? (Math.random() > 0.4 ? '#34d399' : '#22d3ee') : '#f59e0b',
      });
    }
  }

  emitHikeShockwave(): void {
    this.rings.push({
      x: this.width * 0.5,
      y: this.height * 0.4,
      radius: 20,
      maxRadius: Math.max(this.width, this.height) * 0.75,
      alpha: 0.7,
      color: '#ef4444',
    });
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      this.particles.push({
        x: this.width * 0.5,
        y: this.height * 0.35,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 2.5,
        alpha: 0.95,
        life: 0,
        maxLife: 0.8 + Math.random() * 0.5,
        color: Math.random() > 0.45 ? '#ef4444' : '#fbbf24',
      });
    }
  }

  emitVictoryCelebration(): void {
    this.rings.push({
      x: this.width * 0.5,
      y: this.height * 0.5,
      radius: 30,
      maxRadius: Math.max(this.width, this.height) * 0.85,
      alpha: 0.85,
      color: '#eab308',
    });
    const colors = ['#34d399', '#22d3ee', '#fde047', '#f59e0b', '#f8fafc'];
    for (let i = 0; i < 85; i++) {
      const a = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.4;
      const spd = 90 + Math.random() * 240;
      this.particles.push({
        x: this.width * (0.3 + Math.random() * 0.4),
        y: this.height * 0.48,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: 4 + Math.random() * 4,
        alpha: 1,
        life: 0,
        maxLife: 1.8 + Math.random() * 1.4,
        color: colors[i % colors.length],
        confetti: true,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
      });
    }
  }

  private seedAmbientParticles(): void {
    for (let i = 0; i < 28; i++) {
      this.particles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 10,
        vy: -12 - Math.random() * 18,
        size: 1.5 + Math.random() * 2,
        alpha: 0.25 + Math.random() * 0.35,
        life: Math.random() * 4,
        maxLife: 4 + Math.random() * 4,
        color: '#22d3ee',
      });
    }
  }

  updateAndDraw(dt: number): void {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    this.time += safeDt;
    const ctx = this.ctx;

    // 1. Deep dark-slate radial gradient background
    const grad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.22,
      40,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.85
    );
    grad.addColorStop(0, '#132038');
    grad.addColorStop(0.55, '#0f172a');
    grad.addColorStop(1, '#070c18');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Subtle animated financial telemetry grid
    const gridSize = 44;
    const offsetY = (this.time * 8) % gridSize;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = offsetY; y <= this.height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // 3. Ambient bottom glow reflecting APR burn heat vs debt-free emerald
    const glowGrad = ctx.createLinearGradient(0, this.height, 0, this.height * 0.55);
    if (this.heatLevel > 0.35) {
      const a = 0.08 + this.heatLevel * 0.14;
      glowGrad.addColorStop(0, `rgba(239, 68, 68, ${a.toFixed(3)})`);
      glowGrad.addColorStop(0.45, `rgba(245, 158, 11, ${(a * 0.45).toFixed(3)})`);
      glowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    } else {
      glowGrad.addColorStop(0, 'rgba(16, 185, 129, 0.14)');
      glowGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.06)');
      glowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    }
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, this.height * 0.55, this.width, this.height * 0.45);

    // 4. Maintain ambient floating particles
    if (this.particles.length < 30 && Math.random() < 0.3) {
      const isHot = Math.random() < this.heatLevel;
      this.particles.push({
        x: Math.random() * this.width,
        y: this.height + 6,
        vx: (Math.random() - 0.5) * 14,
        vy: -16 - Math.random() * 28,
        size: 1.5 + Math.random() * 2,
        alpha: 0.45,
        life: 0,
        maxLife: 4.5 + Math.random() * 3.5,
        color: isHot ? (Math.random() > 0.5 ? '#f59e0b' : '#ef4444') : '#34d399',
      });
    }

    // 5. Update & draw shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.radius += safeDt * 520;
      r.alpha = Math.max(0, 1 - r.radius / r.maxRadius) * 0.65;
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = r.alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (r.radius >= r.maxRadius) {
        this.rings.splice(i, 1);
      }
    }

    // 6. Update & draw particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += safeDt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.confetti) {
        p.vy += 260 * safeDt;
        p.vx *= 0.99;
        p.rot = (p.rot ?? 0) + (p.vrot ?? 0) * safeDt;
      }
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;

      const fade = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = p.alpha * Math.min(1, fade * 1.4);
      ctx.fillStyle = p.color;
      if (p.confetti) {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot ?? 0);
        ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  dispose(): void {
    window.removeEventListener('resize', this.resizeHandler);
  }
}
