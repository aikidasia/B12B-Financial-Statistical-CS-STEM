export interface Point2D {
  x: number;
  y: number;
}

export interface JoinRibbonLink {
  from: Point2D;
  to: Point2D;
  colorA: string;
  colorB: string;
  label: string;
}

export interface CanvasSceneLinks {
  joinRibbons: JoinRibbonLink[];
  pipelineStart: Point2D | null;
  pipelineEnd: Point2D | null;
  gatePoints: Array<{ x: number; y: number; color: string; isError?: boolean }>;
  isPausedByError: boolean;
  isSolved: boolean;
  activeRowRatio: number;
}

interface DataPacket {
  t: number;
  speed: number;
  laneOffset: number;
  size: number;
  color: string;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  radius: number;
}

export class PipelineCanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private fxCanvas: HTMLCanvasElement | null;
  private fxCtx: CanvasRenderingContext2D | null;
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private time = 0;
  private packets: DataPacket[] = [];
  private bursts: BurstParticle[] = [];
  private links: CanvasSceneLinks = {
    joinRibbons: [],
    pipelineStart: null,
    pipelineEnd: null,
    gatePoints: [],
    isPausedByError: false,
    isSolved: false,
    activeRowRatio: 1,
  };

  constructor(canvas: HTMLCanvasElement, fxCanvas?: HTMLCanvasElement | null) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for pipeline canvas');
    }
    this.ctx = ctx;
    this.fxCanvas = fxCanvas ?? null;
    this.fxCtx = this.fxCanvas ? this.fxCanvas.getContext('2d') : null;
    this.seedPackets();
    this.resize();
  }

  private seedPackets(): void {
    const colors = ['#22D3EE', '#34D399', '#FBBF24', '#A78BFA'];
    this.packets = [];
    for (let i = 0; i < 24; i++) {
      this.packets.push({
        t: (i / 24) % 1,
        speed: 0.16 + (i % 5) * 0.025,
        laneOffset: ((i % 3) - 1) * 7,
        size: 2.5 + (i % 3) * 0.9,
        color: colors[i % colors.length],
      });
    }
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (this.fxCanvas && this.fxCtx) {
      this.fxCanvas.width = this.canvas.width;
      this.fxCanvas.height = this.canvas.height;
      this.fxCanvas.style.width = `${this.width}px`;
      this.fxCanvas.style.height = `${this.height}px`;
      this.fxCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
  }

  setLinks(links: CanvasSceneLinks): void {
    this.links = links;
  }

  spawnBurst(x: number, y: number, color: string, count = 16): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = 55 + Math.random() * 115;
      this.bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
        color,
        radius: 2 + Math.random() * 2.5,
      });
    }
  }

  update(dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    this.time += safeDt;

    if (!this.links.isPausedByError) {
      const speedMult = this.links.isSolved ? 1.45 : 1.0;
      for (const p of this.packets) {
        p.t = (p.t + p.speed * speedMult * safeDt) % 1;
      }
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += safeDt;
      b.x += b.vx * safeDt;
      b.y += b.vy * safeDt;
      b.vx *= 0.94;
      b.vy *= 0.94;
      if (b.life >= b.maxLife) {
        this.bursts.splice(i, 1);
      }
    }
  }

  render(): void {
    const ctx = this.ctx;
    const fx = this.fxCtx ?? this.ctx;
    const w = this.width;
    const h = this.height;

    if (this.fxCtx) {
      this.fxCtx.clearRect(0, 0, w, h);
    }

    // 1. Deep slate/navy gradient backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#0B1220');
    bgGrad.addColorStop(0.5, '#0F172A');
    bgGrad.addColorStop(1, '#111C33');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Subtle ambient radial glows
    const cyanGlow = ctx.createRadialGradient(w * 0.18, h * 0.25, 10, w * 0.18, h * 0.25, w * 0.42);
    cyanGlow.addColorStop(0, 'rgba(6, 182, 212, 0.08)');
    cyanGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = cyanGlow;
    ctx.fillRect(0, 0, w, h);

    const emeraldGlow = ctx.createRadialGradient(w * 0.84, h * 0.72, 10, w * 0.84, h * 0.72, w * 0.38);
    emeraldGlow.addColorStop(0, 'rgba(16, 185, 129, 0.075)');
    emeraldGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = emeraldGlow;
    ctx.fillRect(0, 0, w, h);

    // 3. Crisp technical grid lines & intersection dots
    const gridSize = 36;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = gridSize; x < w; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = gridSize; y < h; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Subtle animated scanline accent
    const scanY = ((this.time * 28) % (h + 120)) - 60;
    const scanGrad = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
    scanGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
    scanGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.035)');
    scanGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(0, scanY - 40, w, 80);

    // 4. Decorative ambient data ribbons when on title screen (no DOM links yet)
    if (!this.links.pipelineStart || !this.links.pipelineEnd) {
      this.renderAmbientTitleRibbons(ctx, w, h);
    } else {
      // 5. Active pipeline conveyor energy stream
      this.renderPipelineConveyor(ctx);
      // 6. Pulsing glowing Table-JOIN energy bridges on foreground FX canvas
      for (const ribbon of this.links.joinRibbons) {
        this.renderJoinRibbon(fx, ribbon);
      }
    }

    // 7. Particle bursts on foreground FX canvas
    for (const b of this.bursts) {
      const alpha = Math.max(0, 1 - b.life / b.maxLife);
      fx.save();
      fx.globalAlpha = alpha;
      fx.fillStyle = b.color;
      fx.shadowColor = b.color;
      fx.shadowBlur = 10;
      fx.beginPath();
      fx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      fx.fill();
      fx.restore();
    }
  }

  private renderAmbientTitleRibbons(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const ribbons = [
      { y1: h * 0.28, y2: h * 0.56, c1: '#06B6D4', c2: '#10B981', phase: 0 },
      { y1: h * 0.72, y2: h * 0.44, c1: '#8B5CF6', c2: '#06B6D4', phase: 2.1 },
      { y1: h * 0.52, y2: h * 0.65, c1: '#F59E0B', c2: '#10B981', phase: 4.2 },
    ];
    for (const r of ribbons) {
      const grad = ctx.createLinearGradient(0, r.y1, w, r.y2);
      grad.addColorStop(0, r.c1);
      grad.addColorStop(1, r.c2);
      const cp1y = r.y1 + Math.sin(this.time * 0.9 + r.phase) * 55;
      const cp2y = r.y2 + Math.cos(this.time * 0.8 + r.phase) * 55;

      ctx.save();
      ctx.strokeStyle = grad;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 6;
      ctx.shadowColor = r.c1;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(-20, r.y1);
      ctx.bezierCurveTo(w * 0.35, cp1y, w * 0.65, cp2y, w + 20, r.y2);
      ctx.stroke();

      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 16]);
      ctx.lineDashOffset = -this.time * 60;
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderPipelineConveyor(ctx: CanvasRenderingContext2D): void {
    const start = this.links.pipelineStart;
    const end = this.links.pipelineEnd;
    if (!start || !end) return;

    const pulse = 0.7 + 0.3 * Math.sin(this.time * 4.5);
    const baseColor = this.links.isPausedByError
      ? '#F43F5E'
      : this.links.isSolved
        ? '#10B981'
        : '#06B6D4';

    ctx.save();
    ctx.strokeStyle = baseColor;
    ctx.globalAlpha = 0.22 * pulse;
    ctx.lineWidth = 10;
    ctx.shadowColor = baseColor;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    ctx.lineDashOffset = this.links.isPausedByError ? 0 : -this.time * 48;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.restore();

    // Animated data packets traveling across the conveyor track
    const activeCount = Math.max(4, Math.round(this.packets.length * Math.max(0.25, this.links.activeRowRatio)));
    for (let i = 0; i < activeCount; i++) {
      const p = this.packets[i];
      const px = start.x + (end.x - start.x) * p.t;
      const py = start.y + (end.y - start.y) * p.t + p.laneOffset;
      const packetColor = this.links.isPausedByError
        ? '#FB7185'
        : this.links.isSolved
          ? '#34D399'
          : p.color;

      ctx.save();
      ctx.fillStyle = packetColor;
      ctx.shadowColor = packetColor;
      ctx.shadowBlur = 9;
      ctx.globalAlpha = this.links.isPausedByError ? 0.45 + 0.35 * Math.sin(this.time * 8) : 0.85;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Error pulse rings around any broken gate
    for (const gate of this.links.gatePoints) {
      if (!gate.isError) continue;
      const ringProgress = (this.time * 1.4) % 1;
      const radius = 18 + ringProgress * 32;
      ctx.save();
      ctx.strokeStyle = '#F43F5E';
      ctx.globalAlpha = (1 - ringProgress) * 0.75;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(gate.x, gate.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderJoinRibbon(ctx: CanvasRenderingContext2D, ribbon: JoinRibbonLink): void {
    const { from, to, colorA, colorB } = ribbon;
    const midX = (from.x + to.x) * 0.5;
    const midY = (from.y + to.y) * 0.5;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Gentle outward curve
    const curveOffset = Math.min(44, Math.max(18, dist * 0.22));
    const nx = -dy / dist;
    const ny = dx / dist;
    const cpx = midX + nx * curveOffset;
    const cpy = midY + ny * curveOffset;

    const grad = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
    grad.addColorStop(0, colorA);
    grad.addColorStop(0.5, '#38BDF8');
    grad.addColorStop(1, colorB);

    const pulse = 0.72 + 0.28 * Math.sin(this.time * 5.2);

    ctx.save();
    // Outer glowing energy halo
    ctx.strokeStyle = grad;
    ctx.globalAlpha = 0.32 * pulse;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#22D3EE';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(cpx, cpy, to.x, to.y);
    ctx.stroke();

    // Inner bright core line
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(cpx, cpy, to.x, to.y);
    ctx.stroke();

    // Animated neon energy dashes
    ctx.strokeStyle = '#E0F2FE';
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 13]);
    ctx.lineDashOffset = -this.time * 68;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(cpx, cpy, to.x, to.y);
    ctx.stroke();

    // Traveling glowing orb on the quadratic curve
    for (let k = 0; k < 2; k++) {
      const t = (this.time * 0.55 + k * 0.5) % 1;
      const omt = 1 - t;
      const ox = omt * omt * from.x + 2 * omt * t * cpx + t * t * to.x;
      const oy = omt * omt * from.y + 2 * omt * t * cpy + t * t * to.y;
      ctx.fillStyle = '#F0F9FF';
      ctx.shadowColor = '#22D3EE';
      ctx.shadowBlur = 14;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(ox, oy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Anchor nodes
    for (const pt of [from, to]) {
      ctx.fillStyle = '#22D3EE';
      ctx.shadowColor = '#22D3EE';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
