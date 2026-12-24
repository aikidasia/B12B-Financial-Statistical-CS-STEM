import {
  buildSnowflakeLayers,
  buildSquareTiles,
  classifySeries,
  computeLimit,
  formatFraction,
} from './math';
import {
  ExplosionShard,
  GameMode,
  SnowflakeLayer,
  SparkParticle,
  TileRect,
  VisualStyle,
} from './types';

export interface RenderState {
  mode: GameMode;
  visualStyle: VisualStyle;
  a1: number;
  r: number;
  n: number;
  visibleTerms: number; // smoothly animated term count (float, e.g. 0..N)
  targetLimit: number | null; // set in challenge mode
  exploded: boolean;
  explodeFlash: number; // 0..1
  convergeGlow: number; // 0..1
  shakeIntensity: number;
  time: number;
  hoveredIndex: number | null; // 1-based term index
  shards: ExplosionShard[];
  sparks: SparkParticle[];
}

export interface FrameLayout {
  x: number;
  y: number;
  size: number;
  meterY: number;
  meterH: number;
}

export class StudioRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bgImg: HTMLImageElement;
  private bgReady = false;
  private width = 800;
  private height = 600;
  private dpr = 1;
  private layout: FrameLayout = { x: 100, y: 80, size: 400, meterY: 500, meterH: 22 };
  private cachedTiles: TileRect[] = [];
  private cachedLayers: SnowflakeLayer[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    this.ctx = ctx;

    this.bgImg = new Image();
    this.bgImg.onload = () => {
      this.bgReady = true;
    };
    this.bgImg.src = 'assets/bg_studio.png';
  }

  public resize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect?.width ?? window.innerWidth));
    const h = Math.max(240, Math.floor(rect?.height ?? window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.computeLayout();
  }

  private computeLayout(): void {
    const topSafe = this.height < 450 ? 60 : 66;
    const bottomSafe = this.height < 450 ? 54 : 82;
    const sidePad = this.width < 520 ? 26 : 48;

    const availW = Math.max(140, this.width - sidePad * 2);
    const availH = Math.max(140, this.height - topSafe - bottomSafe);
    const size = Math.floor(Math.min(availW, availH, 540));

    const x = Math.floor((this.width - size) * 0.5);
    const y = Math.floor(topSafe + (availH - size) * 0.44);
    const meterH = this.height < 450 ? 16 : 20;
    const meterY = y + size + (this.height < 450 ? 22 : 30);

    this.layout = { x, y, size, meterY, meterH };
  }

  public getFrameLayout(): FrameLayout {
    return this.layout;
  }

  public hitTestTile(clientX: number, clientY: number, style: VisualStyle): number | null {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const { x, y, size } = this.layout;

    if (style === 'squares') {
      const nx = (px - x) / size;
      const ny = (py - y) / size;
      // Search top-most first
      for (let i = this.cachedTiles.length - 1; i >= 0; i--) {
        const t = this.cachedTiles[i];
        if (nx >= t.x && nx <= t.x + t.w && ny >= t.y && ny <= t.y + t.h) {
          return t.index;
        }
      }
      return null;
    } else {
      const cx = x + size * 0.5;
      const cy = y + size * 0.5;
      const dist = Math.hypot(px - cx, py - cy) / (size * 0.46);
      // Match nearest layer ring
      let bestIdx: number | null = null;
      let bestDiff = 0.14;
      for (const layer of this.cachedLayers) {
        const diff = Math.abs(dist - layer.radius);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = layer.index;
        }
      }
      return bestIdx;
    }
  }

  public render(state: RenderState): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Studio background
    this.drawBackdrop(ctx, state.time);

    // Camera shake on explosion
    if (state.shakeIntensity > 0.1) {
      const sx = (Math.random() - 0.5) * 2 * state.shakeIntensity;
      const sy = (Math.random() - 0.5) * 2 * state.shakeIntensity;
      ctx.translate(sx, sy);
    }

    const { x, y, size } = this.layout;
    const status = classifySeries(state.a1, state.r);
    const limit = computeLimit(state.a1, state.r);
    const intVisible = Math.min(state.n, Math.ceil(state.visibleTerms));

    // 2. 1x1 Finite Studio Frame Base & Grid Lines
    this.drawStudioFrameBase(ctx, x, y, size, status, state.explodeFlash, state.convergeGlow);

    // 3. Geometric Mosaic Content (Shrinking Squares OR Fractal Snowflakes)
    if (!state.exploded) {
      if (state.visualStyle === 'squares') {
        this.cachedTiles = buildSquareTiles(state.a1, state.r, intVisible);
        this.cachedLayers = [];
        this.drawShrinkingSquares(ctx, x, y, size, this.cachedTiles, state);
      } else {
        this.cachedLayers = buildSnowflakeLayers(state.a1, state.r, intVisible);
        this.cachedTiles = [];
        this.drawFractalSnowflake(ctx, x, y, size, this.cachedLayers, state);
      }
    } else {
      this.cachedTiles = [];
      this.cachedLayers = [];
      this.drawShatteredFrameCracks(ctx, x, y, size, state.explodeFlash);
    }

    // 4. Asymptotic Limit Line & Target Line inside the 1x1 frame
    this.drawLimitLines(ctx, x, y, size, state, limit, status);

    // 5. Crisp Foreground Frame Border & Axis Ticks
    this.drawFrameOverlayTicks(ctx, x, y, size, status, state.explodeFlash, state.convergeGlow);

    // 6. Convergence Meter Bar below the 1x1 frame (S_N vs S_inf vs 1.0)
    this.drawConvergenceMeter(ctx, state, limit, status);

    // 7. Sparks & Explosion Shards
    this.drawSparks(ctx, state.sparks);
    this.drawShards(ctx, state.shards);

    // 8. Tile Inspection Callout
    if (!state.exploded && state.hoveredIndex !== null) {
      this.drawInspectionTooltip(ctx, state);
    }

    ctx.restore();
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, time: number): void {
    const w = this.width;
    const h = this.height;
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, w, h);

    if (this.bgReady) {
      const imgRatio = this.bgImg.width / this.bgImg.height;
      const viewRatio = w / h;
      let dw = w;
      let dh = h;
      let dx = 0;
      let dy = 0;
      if (viewRatio > imgRatio) {
        dh = w / imgRatio;
        dy = (h - dh) * 0.5;
      } else {
        dw = h * imgRatio;
        dx = (w - dw) * 0.5;
      }
      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.drawImage(this.bgImg, dx, dy, dw, dh);
      ctx.restore();
    }

    // Subtle breathing radial studio glow centered on the 1x1 frame
    const cx = this.layout.x + this.layout.size * 0.5;
    const cy = this.layout.y + this.layout.size * 0.5;
    const pulse = 0.85 + Math.sin(time * 1.1) * 0.15;
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, this.layout.size * 0.95);
    grad.addColorStop(0, `rgba(60, 130, 210, ${0.11 * pulse})`);
    grad.addColorStop(0.6, 'rgba(12, 18, 36, 0.25)');
    grad.addColorStop(1, 'rgba(6, 9, 18, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  private drawStudioFrameBase(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    status: string,
    explodeFlash: number,
    convergeGlow: number,
  ): void {
    ctx.save();

    // Soft outer ambient shadow
    ctx.shadowColor =
      explodeFlash > 0.05
        ? `rgba(255, 77, 109, ${0.65 * explodeFlash})`
        : convergeGlow > 0.05
          ? `rgba(68, 229, 168, ${0.55 * convergeGlow})`
          : 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = explodeFlash > 0.05 || convergeGlow > 0.05 ? 36 : 24;

    ctx.fillStyle = 'rgba(9, 14, 28, 0.86)';
    ctx.fillRect(x, y, size, size);
    ctx.restore();

    // Subtle internal 1/4 and 1/8 architectural grid lines
    ctx.save();
    for (let i = 1; i < 8; i++) {
      const pos = (i / 8) * size;
      const major = i % 2 === 0;
      ctx.strokeStyle = major ? 'rgba(130, 175, 230, 0.16)' : 'rgba(130, 175, 230, 0.07)';
      ctx.lineWidth = major ? 1 : 0.75;

      ctx.beginPath();
      ctx.moveTo(x + pos, y);
      ctx.lineTo(x + pos, y + size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, y + pos);
      ctx.lineTo(x + size, y + pos);
      ctx.stroke();
    }

    // Danger tint if divergent
    if (status !== 'converges') {
      ctx.fillStyle = 'rgba(255, 75, 105, 0.055)';
      ctx.fillRect(x, y, size, size);
    }
    ctx.restore();
  }

  private drawShrinkingSquares(
    ctx: CanvasRenderingContext2D,
    fx: number,
    fy: number,
    size: number,
    tiles: TileRect[],
    state: RenderState,
  ): void {
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      const appear = Math.max(0, Math.min(1, state.visibleTerms - i));
      if (appear <= 0.001) continue;

      // Smooth easeOutBack-like pop for incoming tiles
      const ease = 1 - Math.pow(1 - appear, 3);
      const px = fx + t.x * size;
      const py = fy + t.y * size;
      const pw = t.w * size;
      const ph = t.h * size;

      const pad = Math.min(2.2, Math.min(pw, ph) * 0.06);
      const cx = px + pw * 0.5;
      const cy = py + ph * 0.5;
      const drawW = Math.max(1, (pw - pad * 2) * (0.82 + 0.18 * ease));
      const drawH = Math.max(1, (ph - pad * 2) * (0.82 + 0.18 * ease));
      const rx = cx - drawW * 0.5;
      const ry = cy - drawH * 0.5;

      ctx.save();
      ctx.globalAlpha = (t.isNegative ? 0.72 : 0.9) * ease;

      // Jewel-toned gradient fill
      const grad = ctx.createLinearGradient(rx, ry, rx + drawW, ry + drawH);
      grad.addColorStop(0, t.accent);
      grad.addColorStop(0.28, t.color);
      grad.addColorStop(1, '#101a36');
      ctx.fillStyle = grad;
      ctx.fillRect(rx, ry, drawW, drawH);

      // Subtle mosaic diagonal facet sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + drawW, ry);
      ctx.lineTo(rx, ry + drawH * 0.65);
      ctx.closePath();
      ctx.fill();

      // Crisp gilded/cyan tile rim
      const isHovered = state.hoveredIndex === t.index;
      ctx.strokeStyle = isHovered
        ? '#ffffff'
        : t.overflowed
          ? '#ffd166'
          : 'rgba(235, 245, 255, 0.55)';
      ctx.lineWidth = isHovered ? 2.5 : 1.1;
      ctx.strokeRect(rx + 0.5, ry + 0.5, Math.max(0, drawW - 1), Math.max(0, drawH - 1));

      // Term label inside larger tiles
      if (drawW >= 42 && drawH >= 28) {
        ctx.globalAlpha = ease * 0.95;
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
        ctx.shadowBlur = 4;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const fontSize = Math.min(15, Math.max(10, Math.floor(Math.min(drawW * 0.22, drawH * 0.28))));
        ctx.font = `700 ${fontSize}px "Space Mono", monospace`;
        ctx.fillText(`a${this.toSubscript(t.index)}`, cx, cy - (drawH >= 52 ? 8 : 0));

        if (drawW >= 58 && drawH >= 52) {
          ctx.font = `400 ${Math.max(10, fontSize - 2)}px "Space Mono", monospace`;
          ctx.fillStyle = 'rgba(240, 248, 255, 0.88)';
          ctx.fillText(formatFraction(t.value), cx, cy + 10);
        }
      }

      ctx.restore();
    }
  }

  private drawFractalSnowflake(
    ctx: CanvasRenderingContext2D,
    fx: number,
    fy: number,
    size: number,
    layers: SnowflakeLayer[],
    state: RenderState,
  ): void {
    const cx = fx + size * 0.5;
    const cy = fy + size * 0.5;
    const maxR = size * 0.46;

    // Unit containment circle (Area = 1.0)
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 180, 240, 0.28)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Draw snowflake crystal layers from outermost to innermost so each concentric fractal ring reads clearly
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i];
      const appear = Math.max(0, Math.min(1, state.visibleTerms - i));
      if (appear <= 0.001) continue;
      const ease = 1 - Math.pow(1 - appear, 3);
      const r = layer.radius * maxR * (0.7 + 0.3 * ease);
      const innerR = r * (0.64 + 0.12 * Math.sin(state.time * 0.8 + i));
      const points = layer.petals;
      const rot = layer.rotation + state.time * (0.04 * (i % 2 === 0 ? 1 : -1));
      const isHovered = state.hoveredIndex === layer.index;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.globalAlpha = (isHovered ? 0.95 : 0.72) * ease;

      // Star / Koch snowflake polygon
      ctx.beginPath();
      for (let p = 0; p < points * 2; p++) {
        const angle = (p * Math.PI) / points;
        const rad = p % 2 === 0 ? r : innerR;
        const vx = Math.cos(angle) * rad;
        const vy = Math.sin(angle) * rad;
        if (p === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
      grad.addColorStop(0, layer.accent);
      grad.addColorStop(0.55, layer.color);
      grad.addColorStop(1, 'rgba(12, 22, 48, 0.82)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = isHovered ? '#ffffff' : layer.accent;
      ctx.lineWidth = isHovered ? 2.4 : 1.15;
      ctx.stroke();

      // Delicate crystalline spokes on first 4 layers
      if (i < 4) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 0.8;
        for (let s = 0; s < 6; s++) {
          const a = (s * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  private drawLimitLines(
    ctx: CanvasRenderingContext2D,
    fx: number,
    fy: number,
    size: number,
    state: RenderState,
    limit: number | null,
    status: string,
  ): void {
    const pulse = 0.75 + Math.sin(state.time * 3.2) * 0.25;

    if (state.visualStyle === 'squares') {
      // Challenge target vertical limit line (gold dashed)
      if (state.mode === 'challenge' && state.targetLimit !== null) {
        const tx = fx + state.targetLimit * size;
        ctx.save();
        ctx.strokeStyle = 'rgba(240, 201, 110, 0.92)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.shadowColor = 'rgba(240, 201, 110, 0.75)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(tx, fy - 8);
        ctx.lineTo(tx, fy + size + 8);
        ctx.stroke();
        ctx.setLineDash([]);

        // Target tag above frame
        this.drawPillLabel(
          ctx,
          `TARGET ${state.targetLimit.toFixed(2)}`,
          Math.max(fx + 52, Math.min(fx + size - 52, tx)),
          fy - 16,
          '#f0c96e',
          '#0a1020',
        );
        ctx.restore();
      }

      // Live glowing asymptotic limit line S_inf
      if (limit !== null && limit >= 0 && limit <= 1.12) {
        const lx = fx + limit * size;
        const isOverflow = status !== 'converges';
        const col = isOverflow ? '#ff5b73' : '#5be4ff';
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.4;
        ctx.shadowColor = col;
        ctx.shadowBlur = 16 * pulse;
        ctx.beginPath();
        ctx.moveTo(lx, fy - 4);
        ctx.lineTo(lx, fy + size + 4);
        ctx.stroke();

        // Small glowing diamond nodes at top and bottom of limit line
        ctx.fillStyle = col;
        this.drawDiamond(ctx, lx, fy, 4.5);
        this.drawDiamond(ctx, lx, fy + size, 4.5);

        // Label tucked cleanly inside the bottom edge of the frame so it never collides with 0 / 0.5 / 1.0 ticks
        const labelX = Math.max(fx + 44, Math.min(fx + size - 44, lx));
        this.drawPillLabel(
          ctx,
          `S∞=${limit.toFixed(2)}`,
          labelX,
          fy + size - 14,
          col,
          '#081122',
        );
        ctx.restore();
      }
    } else {
      // Snowflake mode: concentric glowing target & asymptotic limit rings
      const cx = fx + size * 0.5;
      const cy = fy + size * 0.5;
      const maxR = size * 0.46;

      if (state.mode === 'challenge' && state.targetLimit !== null) {
        const tr = Math.sqrt(Math.max(0.01, state.targetLimit)) * maxR;
        ctx.save();
        ctx.strokeStyle = 'rgba(240, 201, 110, 0.95)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.shadowColor = 'rgba(240, 201, 110, 0.75)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(cx, cy, tr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        this.drawPillLabel(ctx, `TARGET ${state.targetLimit.toFixed(2)}`, cx, fy - 16, '#f0c96e', '#0a1020');
        ctx.restore();
      }

      if (limit !== null && limit > 0 && limit <= 1.25) {
        const lr = Math.sqrt(limit) * maxR;
        const col = status !== 'converges' ? '#ff5b73' : '#5be4ff';
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = col;
        ctx.shadowBlur = 14 * pulse;
        ctx.beginPath();
        ctx.arc(cx, cy, lr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawFrameOverlayTicks(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    status: string,
    explodeFlash: number,
    convergeGlow: number,
  ): void {
    ctx.save();
    const borderCol =
      explodeFlash > 0.05
        ? '#ff5b73'
        : convergeGlow > 0.05
          ? '#44e5a8'
          : status !== 'converges'
            ? 'rgba(255, 91, 115, 0.72)'
            : 'rgba(240, 201, 110, 0.65)';

    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, size, size);

    // Subtle outer hairline architectural double-border
    ctx.strokeStyle = 'rgba(130, 175, 230, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 5, y - 5, size + 10, size + 10);

    // Corner ticks & axis labels (0, 0.5, 1.0)
    ctx.fillStyle = 'rgba(180, 200, 235, 0.78)';
    ctx.font = '400 10.5px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('0', x, y + size + 8);
    ctx.fillText('0.5', x + size * 0.5, y + size + 8);
    ctx.fillText('1.0', x + size, y + size + 8);

    // Frame title on left vertical margin
    ctx.save();
    ctx.translate(x - 16, y + size * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(158, 176, 209, 0.65)';
    ctx.font = '700 10px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1 × 1 FINITE STUDIO FRAME', 0, 0);
    ctx.restore();

    ctx.restore();
  }

  private drawConvergenceMeter(
    ctx: CanvasRenderingContext2D,
    state: RenderState,
    limit: number | null,
    status: string,
  ): void {
    const { x, size, meterY, meterH } = this.layout;
    if (meterY + meterH + 14 > this.height) return;

    // Compute current visible partial sum S_N
    const termsCount = Math.min(state.n, Math.max(1, Math.floor(state.visibleTerms)));
    let partial = 0;
    for (let i = 0; i < termsCount; i++) {
      partial += state.a1 * Math.pow(state.r, i);
    }

    ctx.save();
    // Bar track
    ctx.fillStyle = 'rgba(8, 13, 27, 0.85)';
    ctx.strokeStyle = 'rgba(120, 170, 225, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, meterY, size, meterH, 6);
    ctx.fill();
    ctx.stroke();

    // Filled S_N bar
    const fillFrac = Math.max(0, Math.min(1.06, partial));
    const fillW = Math.min(size, fillFrac * size);
    const barGrad = ctx.createLinearGradient(x, meterY, x + size, meterY);
    if (status !== 'converges' || partial > 1.005) {
      barGrad.addColorStop(0, '#ff5b73');
      barGrad.addColorStop(1, '#ffb703');
    } else {
      barGrad.addColorStop(0, '#2c8cff');
      barGrad.addColorStop(0.55, '#22c997');
      barGrad.addColorStop(1, '#5be4ff');
    }
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(x + 1, meterY + 1, Math.max(0, fillW - 2), meterH - 2, 5);
    ctx.fill();

    // Target limit needle in Challenge mode
    if (state.mode === 'challenge' && state.targetLimit !== null) {
      const tx = x + Math.min(1, state.targetLimit) * size;
      ctx.strokeStyle = '#f0c96e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tx, meterY - 3);
      ctx.lineTo(tx, meterY + meterH + 3);
      ctx.stroke();
    }

    // Asymptotic limit needle S_inf
    if (limit !== null && limit >= 0 && limit <= 1.02) {
      const lx = x + Math.min(1, limit) * size;
      ctx.strokeStyle = '#5be4ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, meterY - 2);
      ctx.lineTo(lx, meterY + meterH + 2);
      ctx.stroke();
    }

    // Meter text inside bar
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 4;
    ctx.font = '700 11px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`S${this.toSubscript(termsCount)} = ${partial.toFixed(4)}`, x + 10, meterY + meterH * 0.5);

    ctx.textAlign = 'right';
    const rightTxt =
      status === 'diverges'
        ? 'DIVERGES (|r| ≥ 1)'
        : status === 'overflow'
          ? `OVERFLOW (S∞ = ${limit?.toFixed(2)})`
          : `S∞ = ${limit?.toFixed(4)}`;
    ctx.fillStyle = status !== 'converges' ? '#ffd166' : '#d8f6ff';
    ctx.fillText(rightTxt, x + size - 10, meterY + meterH * 0.5);
    ctx.restore();
  }

  private drawShatteredFrameCracks(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    flash: number,
  ): void {
    ctx.save();
    ctx.fillStyle = `rgba(255, 65, 95, ${0.14 + 0.16 * flash})`;
    ctx.fillRect(x, y, size, size);

    // Jagged fracture lines radiating from center
    const cx = x + size * 0.5;
    const cy = y + size * 0.5;
    ctx.strokeStyle = `rgba(255, 160, 175, ${0.45 + 0.4 * flash})`;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + 0.25;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a + 0.08) * size * 0.25, cy + Math.sin(a + 0.08) * size * 0.25);
      ctx.lineTo(cx + Math.cos(a) * size * 0.52, cy + Math.sin(a) * size * 0.52);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffd9df';
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GRID OVERFILLED — DIVERGENT!', cx, cy - 10);
    ctx.font = '400 12.5px "Space Mono", monospace';
    ctx.fillStyle = '#f0c96e';
    ctx.fillText('Keep |r| < 1 and S∞ ≤ 1.00', cx, cy + 16);
    ctx.restore();
  }

  private drawSparks(ctx: CanvasRenderingContext2D, sparks: SparkParticle[]): void {
    for (const s of sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.alpha);
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawShards(ctx: CanvasRenderingContext2D, shards: ExplosionShard[]): void {
    for (const sh of shards) {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.angle);
      ctx.globalAlpha = Math.max(0, sh.alpha);
      ctx.fillStyle = sh.color;
      ctx.strokeStyle = '#fff3d1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < sh.sides; i++) {
        const a = (i * Math.PI * 2) / sh.sides;
        const px = Math.cos(a) * sh.size;
        const py = Math.sin(a) * sh.size;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawInspectionTooltip(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const idx = state.hoveredIndex;
    if (!idx) return;
    const val = state.a1 * Math.pow(state.r, idx - 1);
    let partial = 0;
    for (let i = 0; i < idx; i++) partial += state.a1 * Math.pow(state.r, i);

    const text = `Term n=${idx}  |  a${this.toSubscript(idx)} = ${val.toFixed(4)} (${formatFraction(val)})  |  S${this.toSubscript(idx)} = ${partial.toFixed(4)}`;
    ctx.save();
    ctx.font = '700 11.5px "Space Mono", monospace';
    const w = ctx.measureText(text).width + 22;
    const h = 26;
    const tx = Math.max(12, Math.min(this.width - w - 12, this.layout.x + (this.layout.size - w) * 0.5));
    const ty = Math.max(52, this.layout.y + 10);

    ctx.fillStyle = 'rgba(8, 13, 27, 0.92)';
    ctx.strokeStyle = 'rgba(91, 228, 255, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(tx, ty, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#eaf6ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, tx + w * 0.5, ty + h * 0.5);
    ctx.restore();
  }

  private drawPillLabel(
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    cy: number,
    bg: string,
    fg: string,
  ): void {
    ctx.save();
    ctx.font = '700 10.5px "Space Mono", monospace';
    const w = ctx.measureText(text).width + 12;
    const h = 18;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, 5);
    ctx.fill();

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  }

  private drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
  }

  private toSubscript(num: number): string {
    const subs = '₀₁₂₃₄₅₆₇₈₉';
    return String(num)
      .split('')
      .map((ch) => subs[Number(ch)] ?? ch)
      .join('');
  }
}
