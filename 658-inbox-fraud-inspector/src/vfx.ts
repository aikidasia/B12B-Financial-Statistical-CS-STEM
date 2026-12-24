import { ForensicVerdict } from './types';

interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  scale: number;
}

interface StampBurst {
  x: number;
  y: number;
  label: string;
  color: string;
  life: number;
  maxLife: number;
  rotation: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export class DeskVfxRenderer {
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private vfxCanvas: HTMLCanvasElement;
  private vfxCtx: CanvasRenderingContext2D;
  private bgImage: HTMLImageElement;
  private bgReady = false;

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private time = 0;

  // Magnifier visual state
  public pointerX = 640;
  public pointerY = 360;
  private lensX = 640;
  private lensY = 360;
  public lensVisible = false;
  public lensEnabled = true;
  public activeVerdict: ForensicVerdict | null = null;
  public trustRatio = 1;
  private damageFlash = 0;
  private successFlash = 0;

  private popups: FloatingPopup[] = [];
  private stamps: StampBurst[] = [];
  private sparks: Spark[] = [];

  constructor(bgCanvas: HTMLCanvasElement, vfxCanvas: HTMLCanvasElement) {
    this.bgCanvas = bgCanvas;
    const bgCtx = bgCanvas.getContext('2d');
    if (!bgCtx) throw new Error('2D context unavailable for bgCanvas');
    this.bgCtx = bgCtx;

    this.vfxCanvas = vfxCanvas;
    const vfxCtx = vfxCanvas.getContext('2d');
    if (!vfxCtx) throw new Error('2D context unavailable for vfxCanvas');
    this.vfxCtx = vfxCtx;

    this.bgImage = new Image();
    this.bgImage.onload = () => {
      this.bgReady = true;
    };
    this.bgImage.src = 'assets/backgrounds/cyber_desk_bg.png';

    this.resize();
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, window.innerWidth);
    this.height = Math.max(320, window.innerHeight);

    for (const c of [this.bgCanvas, this.vfxCanvas]) {
      c.width = Math.floor(this.width * this.dpr);
      c.height = Math.floor(this.height * this.dpr);
      c.style.width = `${this.width}px`;
      c.style.height = `${this.height}px`;
    }

    this.bgCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.vfxCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setPointer(x: number, y: number, visible: boolean): void {
    this.pointerX = x;
    this.pointerY = y;
    this.lensVisible = visible;
  }

  spawnPopup(x: number, y: number, text: string, color: string): void {
    this.popups.push({
      x,
      y,
      vy: -46,
      text,
      color,
      alpha: 1,
      life: 0,
      maxLife: 1.05,
      scale: 1,
    });
  }

  spawnStamp(x: number, y: number, label: string, color: string): void {
    this.stamps.push({
      x,
      y,
      label,
      color,
      life: 0,
      maxLife: 0.72,
      rotation: (Math.random() - 0.5) * 0.14,
    });
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.25;
      const spd = 70 + Math.random() * 140;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: 2.2 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.2,
      });
    }
  }

  spawnScanSparks(x: number, y: number, verdict: ForensicVerdict): void {
    const color =
      verdict === 'danger' ? '#f43f5e' : verdict === 'warning' ? '#f59e0b' : '#10b981';
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      const spd = 38 + Math.random() * 55;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: 2,
        life: 0,
        maxLife: 0.3,
      });
    }
  }

  triggerDamageFlash(): void {
    this.damageFlash = 1;
  }

  triggerSuccessFlash(): void {
    this.successFlash = 1;
  }

  update(dt: number): void {
    this.time += dt;

    // Smooth follow for magnifier lens
    const lerp = Math.min(1, dt * 22);
    this.lensX += (this.pointerX - this.lensX) * lerp;
    this.lensY += (this.pointerY - this.lensY) * lerp;

    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    if (this.successFlash > 0) this.successFlash = Math.max(0, this.successFlash - dt * 3.0);

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life += dt;
      p.y += p.vy * dt;
      p.vy *= 0.96;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);
      if (p.life >= p.maxLife) this.popups.splice(i, 1);
    }

    for (let i = this.stamps.length - 1; i >= 0; i--) {
      const s = this.stamps[i];
      s.life += dt;
      if (s.life >= s.maxLife) this.stamps.splice(i, 1);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.93;
      sp.vy *= 0.93;
      if (sp.life >= sp.maxLife) this.sparks.splice(i, 1);
    }
  }

  render(): void {
    this.renderBackground();
    this.renderVfx();
  }

  private renderBackground(): void {
    const ctx = this.bgCtx;
    const w = this.width;
    const h = this.height;

    ctx.fillStyle = '#070d1a';
    ctx.fillRect(0, 0, w, h);

    if (this.bgReady) {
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
      ctx.globalAlpha = 0.72;
      ctx.drawImage(this.bgImage, ox, oy, drawW, drawH);
      ctx.globalAlpha = 1;
    }

    // Subtle animated horizontal cyber scanline sweep
    const scanY = ((this.time * 48) % (h + 160)) - 80;
    const scanGrad = ctx.createLinearGradient(0, scanY - 50, 0, scanY + 50);
    scanGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
    scanGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.055)');
    scanGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(0, scanY - 50, w, 100);

    // Subtle radial focus vignette
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(7, 13, 26, 0.08)');
    vig.addColorStop(1, 'rgba(4, 8, 18, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  private renderVfx(): void {
    const ctx = this.vfxCtx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    // Low trust edge pulse
    if (this.trustRatio <= 0.35) {
      const pulse = 0.14 + 0.1 * Math.sin(this.time * 6.5);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      grad.addColorStop(0, 'rgba(244, 63, 94, 0)');
      grad.addColorStop(1, `rgba(244, 63, 94, ${pulse.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Brief damage/success screen edge flashes
    if (this.damageFlash > 0.01) {
      ctx.strokeStyle = `rgba(244, 63, 94, ${(this.damageFlash * 0.65).toFixed(3)})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
    }
    if (this.successFlash > 0.01) {
      ctx.strokeStyle = `rgba(16, 185, 129, ${(this.successFlash * 0.45).toFixed(3)})`;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }

    // Sparks
    for (const sp of this.sparks) {
      const a = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Stamp bursts
    for (const s of this.stamps) {
      const t = s.life / s.maxLife;
      const scale = t < 0.18 ? 1.55 - (t / 0.18) * 0.55 : 1 + t * 0.06;
      const alpha = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rotation);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      ctx.font = '700 22px "ChakraPetch", sans-serif';
      const textW = ctx.measureText(s.label).width;
      const padX = 18;
      const boxW = textW + padX * 2;
      const boxH = 42;

      ctx.fillStyle = 'rgba(7, 13, 26, 0.86)';
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = s.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.label, 0, 1);
      ctx.restore();
    }

    // Floating score popups
    for (const p of this.popups) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.font = '700 18px "SpaceMono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(7, 13, 26, 0.85)';
      ctx.fillText(p.text, p.x + 1, p.y + 2);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }

    // Glowing Metadata Magnifier Reticle
    if (this.lensEnabled && this.lensVisible) {
      this.renderMagnifier(ctx, this.lensX, this.lensY);
    }
  }

  private renderMagnifier(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const isLocked = this.activeVerdict !== null;
    const accent =
      this.activeVerdict === 'danger'
        ? '#f43f5e'
        : this.activeVerdict === 'warning'
        ? '#f59e0b'
        : this.activeVerdict === 'safe'
        ? '#10b981'
        : '#22d3ee';

    const radius = isLocked ? 36 : 30;

    ctx.save();
    ctx.translate(x, y);

    // Subtle lens tint fill
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, radius);
    grad.addColorStop(0, `${accent}24`);
    grad.addColorStop(0.75, `${accent}12`);
    grad.addColorStop(1, `${accent}04`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Outer rotating dashed tactical ring
    ctx.save();
    ctx.rotate(this.time * (isLocked ? 2.4 : 0.9));
    ctx.strokeStyle = accent;
    ctx.lineWidth = isLocked ? 2.4 : 1.75;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner solid precision ring
    ctx.strokeStyle = `${accent}bb`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 6, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshair ticks
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    const tickIn = radius - 3;
    const tickOut = radius + 6;
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * tickIn, Math.sin(a) * tickIn);
      ctx.lineTo(Math.cos(a) * tickOut, Math.sin(a) * tickOut);
      ctx.stroke();
    }

    // Magnifier handle nub at 45 deg
    const hx1 = Math.cos(Math.PI * 0.25) * (radius + 2);
    const hy1 = Math.sin(Math.PI * 0.25) * (radius + 2);
    const hx2 = Math.cos(Math.PI * 0.25) * (radius + 17);
    const hy2 = Math.sin(Math.PI * 0.25) * (radius + 17);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx1, hy1);
    ctx.lineTo(hx2, hy2);
    ctx.stroke();

    // Center dot
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
