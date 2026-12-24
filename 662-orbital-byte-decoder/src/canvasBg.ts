interface RainColumn {
  x: number;
  y: number;
  speed: number;
  chars: string[];
  alpha: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const MATRIX_GLYPHS = '0101010101ABCDEF';

export class ConsoleCanvasBackdrop {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bgImage: HTMLImageElement;
  private bgReady = false;
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private time = 0;
  private columns: RainColumn[] = [];
  private particles: SparkParticle[] = [];
  private flashAlpha = 0;
  private flashColor = '#22ff88';
  private activeByte = 0;
  private powerLevel = 100;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;

    this.bgImage = new Image();
    this.bgImage.onload = () => {
      this.bgReady = true;
    };
    this.bgImage.src = 'assets/backgrounds/station_backdrop.png';

    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width || window.innerWidth));
    this.height = Math.max(240, Math.floor(rect.height || window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.initRainColumns();
  }

  private initRainColumns(): void {
    const count = Math.max(14, Math.min(34, Math.floor(this.width / 46)));
    this.columns = [];
    for (let i = 0; i < count; i++) {
      const len = 5 + (i % 5);
      const chars: string[] = [];
      for (let j = 0; j < len; j++) {
        chars.push(MATRIX_GLYPHS[(i * 7 + j * 3) % MATRIX_GLYPHS.length]);
      }
      this.columns.push({
        x: ((i + 0.5) / count) * this.width,
        y: ((i * 97) % this.height),
        speed: 22 + (i % 5) * 9,
        chars,
        alpha: 0.08 + (i % 3) * 0.04,
      });
    }
  }

  public setTelemetry(activeByte: number, powerLevel: number): void {
    this.activeByte = activeByte;
    this.powerLevel = powerLevel;
  }

  public triggerBurst(type: 'success' | 'error' | 'mission'): void {
    const color =
      type === 'error' ? '#ff4d6d' : type === 'mission' ? '#00e5ff' : '#22ff88';
    this.flashColor = color;
    this.flashAlpha = type === 'mission' ? 0.24 : 0.16;

    const cx = this.width * 0.5;
    const cy = this.height * 0.52;
    const count = type === 'mission' ? 32 : 18;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (i % 3) * 0.12;
      const speed = 90 + (i % 5) * 45;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.65 + (i % 4) * 0.12,
        maxLife: 0.9,
        color,
        size: 2.5 + (i % 3),
      });
    }
  }

  public step(dt: number): void {
    const clamped = Math.min(Math.max(dt, 0), 0.1);
    this.time += clamped;

    for (const col of this.columns) {
      col.y += col.speed * clamped;
      if (col.y - col.chars.length * 18 > this.height) {
        col.y = -20;
      }
    }

    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - clamped * 0.55);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * clamped;
      p.y += p.vy * clamped;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= clamped;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  public render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Base dark console fill
    ctx.fillStyle = '#060d14';
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Draw generated station console backdrop (cover fit)
    if (this.bgReady && this.bgImage.naturalWidth > 0) {
      const imgAspect = this.bgImage.naturalWidth / this.bgImage.naturalHeight;
      const viewAspect = this.width / this.height;
      let dw = this.width;
      let dh = this.height;
      let dx = 0;
      let dy = 0;
      if (viewAspect > imgAspect) {
        dw = this.width;
        dh = this.width / imgAspect;
        dy = (this.height - dh) * 0.5;
      } else {
        dh = this.height;
        dw = this.height * imgAspect;
        dx = (this.width - dw) * 0.5;
      }
      ctx.globalAlpha = 0.86;
      ctx.drawImage(this.bgImage, dx, dy, dw, dh);
      ctx.globalAlpha = 1;
    }

    // 3. Subtle dark vignette for crisp foreground contrast
    const grad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.5,
      Math.min(this.width, this.height) * 0.15,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.72,
    );
    grad.addColorStop(0, 'rgba(6, 14, 22, 0.35)');
    grad.addColorStop(1, 'rgba(3, 7, 12, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // 4. Subtle matrix binary/hex rain columns
    ctx.font = '13px "Space Mono", monospace';
    ctx.textAlign = 'center';
    for (const col of this.columns) {
      for (let j = 0; j < col.chars.length; j++) {
        const cy = col.y - j * 18;
        if (cy < -20 || cy > this.height + 20) continue;
        const fade = 1 - j / col.chars.length;
        ctx.fillStyle =
          j === 0
            ? `rgba(0, 229, 255, ${(col.alpha * 1.9).toFixed(3)})`
            : `rgba(34, 255, 136, ${(col.alpha * fade).toFixed(3)})`;
        ctx.fillText(col.chars[j], col.x, cy);
      }
    }

    // 5. Subtle live telemetry waveform across the bottom background strip
    const waveY = this.height - 22;
    const freqFactor = 0.015 + (this.activeByte / 255) * 0.028;
    const amp = 5 + (this.activeByte / 255) * 7;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += 8) {
      const y =
        waveY +
        Math.sin(x * freqFactor + this.time * 3.2) * amp * Math.sin((x / this.width) * Math.PI);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle =
      this.powerLevel <= 25 ? 'rgba(255, 77, 109, 0.35)' : 'rgba(0, 229, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 6. Phosphor spark particles
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 7. Subtle screen-edge status flash on decode / power drain
    if (this.flashAlpha > 0.005) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }

    // 8. Fine CRT scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 0; y < this.height; y += 4) {
      ctx.fillRect(0, y, this.width, 1);
    }

    ctx.restore();
  }
}
