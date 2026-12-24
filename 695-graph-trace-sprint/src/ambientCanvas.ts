export class AmbientLabCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bgImage: HTMLImageElement | null = null;
  private bgLoaded = false;
  private width = 1280;
  private height = 720;
  private time = 0;
  private pulseColor = 'rgba(0, 229, 255, 0)';
  private pulseAlpha = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D context for ambient canvas');
    }
    this.ctx = ctx;

    const img = new Image();
    img.src = 'assets/bg_lab_grid.png';
    img.onload = () => {
      this.bgImage = img;
      this.bgLoaded = true;
    };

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

  public triggerPulse(kind: 'blue' | 'emerald' | 'crimson'): void {
    if (kind === 'blue') this.pulseColor = '0, 229, 255';
    else if (kind === 'emerald') this.pulseColor = '52, 211, 153';
    else this.pulseColor = '248, 113, 113';
    this.pulseAlpha = 0.28;
  }

  public update(dt: number): void {
    this.time += dt;
    if (this.pulseAlpha > 0) {
      this.pulseAlpha = Math.max(0, this.pulseAlpha - dt * 0.55);
    }
  }

  public render(isTitle: boolean): void {
    const { ctx, width: w, height: h, time } = this;
    ctx.clearRect(0, 0, w, h);

    if (this.bgLoaded && this.bgImage) {
      // Cover fit
      const imgAspect = this.bgImage.width / this.bgImage.height;
      const viewAspect = w / h;
      let drawW = w;
      let drawH = h;
      let ox = 0;
      let oy = 0;
      if (viewAspect > imgAspect) {
        drawH = w / imgAspect;
        oy = (h - drawH) * 0.5;
      } else {
        drawW = h * imgAspect;
        ox = (w - drawW) * 0.5;
      }
      ctx.globalAlpha = 0.85;
      ctx.drawImage(this.bgImage, ox, oy, drawW, drawH);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = '#070c14';
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle dark overlay for crisp foreground readability
    ctx.fillStyle = 'rgba(6, 11, 20, 0.42)';
    ctx.fillRect(0, 0, w, h);

    // Animated scanning telemetry crosshair on title screen
    if (isTitle) {
      const cx = w * 0.5 + Math.cos(time * 0.45) * (w * 0.26);
      const cy = h * 0.5 + Math.sin(time * 0.62) * (h * 0.22);

      ctx.save();
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(cx, cy, 14 + Math.sin(time * 3) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Edge feedback pulse
    if (this.pulseAlpha > 0.005) {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      grad.addColorStop(0, `rgba(${this.pulseColor}, 0)`);
      grad.addColorStop(1, `rgba(${this.pulseColor}, ${this.pulseAlpha.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
