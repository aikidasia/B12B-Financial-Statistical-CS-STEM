import type { GridCell, MissionConfig, PassYear, SpectralBand } from './types';

const COL_LABELS = 'ABCDEFGHIJ';

export interface RadarRenderState {
  mission: MissionConfig;
  band: SpectralBand;
  pass: PassYear;
  diffOverlay: boolean;
  selectedCoord: string;
  flareActive: boolean;
  time: number;
}

export class RadarCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private stageEl: HTMLElement;
  private imageCache = new Map<string, HTMLImageElement>();
  private cssSize = 520;
  private gutter = 24;
  private gridPixels = 490;
  private onCellClick: (cell: GridCell) => void;
  private lastState: RadarRenderState | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    stageEl: HTMLElement,
    onCellClick: (cell: GridCell) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context for radar canvas');
    this.ctx = ctx;
    this.stageEl = stageEl;
    this.onCellClick = onCellClick;

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  preloadImage(path: string): void {
    if (this.imageCache.has(path)) return;
    const img = new Image();
    img.src = path;
    this.imageCache.set(path, img);
  }

  resize = (): void => {
    const rect = this.stageEl.getBoundingClientRect();
    const availW = Math.max(240, rect.width - 16);
    const availH = Math.max(240, rect.height - 16);
    const side = Math.floor(Math.min(availW, availH));
    this.cssSize = side;
    this.gutter = side < 360 ? 20 : 26;
    this.gridPixels = side - this.gutter - 4;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(side * dpr);
    this.canvas.height = Math.floor(side * dpr);
    this.canvas.style.width = `${side}px`;
    this.canvas.style.height = `${side}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (this.lastState) {
      this.render(this.lastState);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (!this.lastState) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left - this.gutter;
    const y = e.clientY - rect.top - this.gutter;
    if (x < 0 || y < 0 || x >= this.gridPixels || y >= this.gridPixels) return;

    const n = this.lastState.mission.gridSize;
    const col = Math.min(n - 1, Math.max(0, Math.floor((x / this.gridPixels) * n)));
    const row = Math.min(n - 1, Math.max(0, Math.floor((y / this.gridPixels) * n)));
    const cell = this.lastState.mission.cells[row * n + col];
    if (cell) {
      this.onCellClick(cell);
    }
  };

  render(state: RadarRenderState): void {
    this.lastState = state;
    const { ctx } = this;
    const { mission, band, pass, diffOverlay, selectedCoord, flareActive, time } = state;
    const n = mission.gridSize;
    const g0 = this.gutter;
    const gp = this.gridPixels;
    const cellSize = gp / n;

    // Clear canvas
    ctx.clearRect(0, 0, this.cssSize, this.cssSize);
    ctx.fillStyle = '#050c17';
    ctx.fillRect(0, 0, this.cssSize, this.cssSize);

    // Coordinate labels
    ctx.font = `700 ${this.cssSize < 360 ? 10 : 12}px "Space Mono", monospace`;
    ctx.fillStyle = '#7cb3cc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const cx = g0 + (i + 0.5) * cellSize;
      const cy = g0 + (i + 0.5) * cellSize;
      ctx.fillText(COL_LABELS[i], cx, g0 * 0.52);
      ctx.fillText(String(i + 1), g0 * 0.48, cy);
    }

    // Clip to satellite viewport
    ctx.save();
    ctx.beginPath();
    ctx.rect(g0, g0, gp, gp);
    ctx.clip();

    // Base satellite imagery
    const img = this.imageCache.get(mission.imagePath);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, g0, g0, gp, gp);
    } else {
      ctx.fillStyle = '#0b2233';
      ctx.fillRect(g0, g0, gp, gp);
    }

    // Darken/desaturate base slightly for non-RGB spectral bands so false-color is crisp
    if (band === 'RED') {
      ctx.fillStyle = 'rgba(18, 6, 10, 0.72)';
      ctx.fillRect(g0, g0, gp, gp);
    } else if (band === 'NIR') {
      ctx.fillStyle = 'rgba(4, 14, 28, 0.74)';
      ctx.fillRect(g0, g0, gp, gp);
    } else if (band === 'NDVI') {
      ctx.fillStyle = 'rgba(4, 12, 22, 0.42)';
      ctx.fillRect(g0, g0, gp, gp);
    }

    // Per-cell spectral overlays
    for (const cell of mission.cells) {
      const sample = pass === 1 ? cell.pass1 : cell.pass2;
      const x = g0 + cell.col * cellSize;
      const y = g0 + cell.row * cellSize;

      if (band === 'RGB') {
        if (sample.zoneClass === 'logging') {
          ctx.fillStyle = 'rgba(116, 76, 52, 0.64)';
          ctx.fillRect(x, y, cellSize, cellSize);
        } else if (sample.zoneClass === 'drought') {
          ctx.fillStyle = 'rgba(154, 128, 52, 0.36)';
          ctx.fillRect(x, y, cellSize, cellSize);
        } else if (sample.zoneClass === 'healthy' && cell.changeType === 'regrowth' && pass === 2) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      } else if (band === 'RED') {
        // High Red reflectance = bare soil/logging (bright crimson-white); low Red = healthy chlorophyll (dark)
        const v = Math.min(1, Math.max(0, sample.red * 2.1));
        const r = Math.round(70 + v * 185);
        const g = Math.round(16 + v * 95);
        const b = Math.round(24 + v * 85);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.76)`;
        ctx.fillRect(x, y, cellSize, cellSize);
      } else if (band === 'NIR') {
        // High NIR reflectance = lush foliage (glowing cyan-white); low NIR = water/cleared (dark navy)
        const v = Math.min(1, Math.max(0, sample.nir));
        const r = Math.round(12 + v * 165);
        const g = Math.round(35 + v * 215);
        const b = Math.round(58 + v * 195);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.78)`;
        ctx.fillRect(x, y, cellSize, cellSize);
      } else {
        // NDVI False-Color Heatmap
        if (sample.zoneClass === 'water') {
          ctx.fillStyle = 'rgba(10, 34, 62, 0.76)';
        } else if (sample.zoneClass === 'healthy') {
          const intensity = Math.min(1, Math.max(0, (sample.ndvi - 0.52) / 0.35));
          const g = Math.round(158 + intensity * 62);
          ctx.fillStyle = `rgba(16, ${g}, 125, 0.60)`;
        } else if (sample.zoneClass === 'drought') {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.66)';
        } else {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
        }
        ctx.fillRect(x, y, cellSize, cellSize);
      }
    }

    // Subtle coordinate grid lines
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.24)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= n; i++) {
      const px = Math.round(g0 + i * cellSize) + 0.5;
      const py = Math.round(g0 + i * cellSize) + 0.5;
      ctx.beginPath();
      ctx.moveTo(px, g0);
      ctx.lineTo(px, g0 + gp);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(g0, py);
      ctx.lineTo(g0 + gp, py);
      ctx.stroke();
    }

    // Annual Change Delta Overlay
    if (diffOverlay) {
      for (const cell of mission.cells) {
        if (cell.changeType === 'none') continue;
        const x = g0 + cell.col * cellSize;
        const y = g0 + cell.row * cellSize;
        const pad = 3;
        const color =
          cell.changeType === 'logging'
            ? '#ff4d6d'
            : cell.changeType === 'drought'
              ? '#fbbf24'
              : '#34d399';
        const tag =
          cell.changeType === 'logging' ? '−' : cell.changeType === 'drought' ? '!' : '+';

        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + pad, y + pad, cellSize - pad * 2, cellSize - pad * 2);

        // Small high-contrast badge in top-right corner of cell
        ctx.fillStyle = 'rgba(5, 12, 23, 0.86)';
        ctx.fillRect(x + cellSize - 17, y + 3, 14, 14);
        ctx.fillStyle = color;
        ctx.font = '700 11px "Space Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, x + cellSize - 10, y + 10);
      }
    }

    // Flagged anomaly markers & verified badges
    for (const cell of mission.cells) {
      if (!cell.flagged) continue;
      const cx = g0 + (cell.col + 0.5) * cellSize;
      const cy = g0 + (cell.row + 0.5) * cellSize;

      if (cell.verified) {
        ctx.fillStyle = 'rgba(5, 22, 18, 0.85)';
        ctx.beginPath();
        ctx.arc(cx, cy, cellSize * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#34d399';
        ctx.font = `700 ${Math.max(10, Math.round(cellSize * 0.28))}px "Chakra Petch", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✓', cx, cy + 0.5);
      } else {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.5 + cell.col + cell.row);
        const radius = cellSize * (0.28 + pulse * 0.1);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Corner target ticks
        const half = cellSize * 0.36;
        const tick = cellSize * 0.14;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.2;
        // Top-left
        ctx.beginPath();
        ctx.moveTo(cx - half, cy - half + tick);
        ctx.lineTo(cx - half, cy - half);
        ctx.lineTo(cx - half + tick, cy - half);
        // Top-right
        ctx.moveTo(cx + half - tick, cy - half);
        ctx.lineTo(cx + half, cy - half);
        ctx.lineTo(cx + half, cy - half + tick);
        // Bottom-left
        ctx.moveTo(cx - half, cy + half - tick);
        ctx.lineTo(cx - half, cy + half);
        ctx.lineTo(cx - half + tick, cy + half);
        // Bottom-right
        ctx.moveTo(cx + half - tick, cy + half);
        ctx.lineTo(cx + half, cy + half);
        ctx.lineTo(cx + half, cy + half - tick);
        ctx.stroke();
      }
    }

    // Selected cell highlight crosshair
    const sel = mission.cells.find((c) => c.coord === selectedCoord);
    if (sel) {
      const sx = g0 + sel.col * cellSize;
      const sy = g0 + sel.row * cellSize;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx + 1.5, sy + 1.5, cellSize - 3, cellSize - 3);
    }

    // Subtle orbital radar sweep beam
    const sweepY = g0 + ((time * 48) % gp);
    const grad = ctx.createLinearGradient(0, sweepY - 36, 0, sweepY + 4);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0)');
    grad.addColorStop(0.85, 'rgba(34, 211, 238, 0.14)');
    grad.addColorStop(1, 'rgba(34, 211, 238, 0.38)');
    ctx.fillStyle = grad;
    ctx.fillRect(g0, sweepY - 36, gp, 40);

    // Solar flare electromagnetic static scramble
    if (flareActive) {
      ctx.fillStyle = 'rgba(20, 10, 14, 0.45)';
      ctx.fillRect(g0, g0, gp, gp);
      for (let i = 0; i < 18; i++) {
        const y = g0 + (((Math.sin(time * 19 + i * 7.3) * 0.5 + 0.5) * gp) % gp);
        const h = 3 + ((i * 5) % 10);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(245, 158, 11, 0.32)' : 'rgba(34, 211, 238, 0.28)';
        ctx.fillRect(g0, y, gp, h);
      }
    }

    ctx.restore();

    // Outer frame border
    ctx.strokeStyle = flareActive ? '#f59e0b' : 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(g0, g0, gp, gp);
  }
}
