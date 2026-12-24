import { GraphFigure, GraphSeries } from './types';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CrosshairState {
  active: boolean;
  px: number;
  py: number;
  dataX: number;
  dataY: number;
}

export class GraphRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private figure: GraphFigure | null = null;
  private width = 400;
  private height = 240;
  private reveal = 1;
  private crosshair: CrosshairState = { active: false, px: 0, py: 0, dataX: 0, dataY: 0 };
  private axisInteractive = false;
  private hoveredAxis: 'x' | 'y' | null = null;
  private xLabelRect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private yLabelRect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private plotRect: Rect = { x: 56, y: 26, w: 300, h: 160 };
  private onAxisTap?: (axis: 'x' | 'y') => void;
  private onTraceMove?: (dataX: number, dataY: number) => void;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks?: {
      onAxisTap?: (axis: 'x' | 'y') => void;
      onTraceMove?: (dataX: number, dataY: number) => void;
    }
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get 2D context for graph canvas');
    this.ctx = ctx;
    this.onAxisTap = callbacks?.onAxisTap;
    this.onTraceMove = callbacks?.onTraceMove;
    this.bindEvents();
    this.resize();
  }

  public setFigure(fig: GraphFigure | null): void {
    this.figure = fig;
    this.reveal = 0;
    this.crosshair.active = false;
    this.hoveredAxis = null;
    this.resize();
    this.render();
  }

  public setAxisInteractive(enabled: boolean): void {
    this.axisInteractive = enabled;
    if (!enabled) this.hoveredAxis = null;
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public update(dt: number): void {
    if (this.reveal < 1) {
      this.reveal = Math.min(1, this.reveal + dt * 3.2);
    }
  }

  private bindEvents(): void {
    const getLocal = (ev: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      const isTouch = ev.pointerType === 'touch';
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top - (isTouch ? 18 : 0);
      return { x, y, rawX: ev.clientX - rect.left, rawY: ev.clientY - rect.top };
    };

    this.canvas.addEventListener('pointerdown', (ev) => {
      if (!this.figure) return;
      const { x, y, rawX, rawY } = getLocal(ev);

      if (this.axisInteractive) {
        if (this.hitRect(rawX, rawY, this.xLabelRect)) {
          this.onAxisTap?.('x');
          return;
        }
        if (this.hitRect(rawX, rawY, this.yLabelRect)) {
          this.onAxisTap?.('y');
          return;
        }
      }

      this.updateCrosshair(x, y);
    });

    this.canvas.addEventListener('pointermove', (ev) => {
      if (!this.figure) return;
      const { x, y, rawX, rawY } = getLocal(ev);

      if (this.axisInteractive) {
        if (this.hitRect(rawX, rawY, this.xLabelRect)) {
          this.hoveredAxis = 'x';
        } else if (this.hitRect(rawX, rawY, this.yLabelRect)) {
          this.hoveredAxis = 'y';
        } else {
          this.hoveredAxis = null;
        }
      } else {
        this.hoveredAxis = null;
      }

      this.updateCrosshair(x, y);
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.crosshair.active = false;
      this.hoveredAxis = null;
    });
  }

  private hitRect(x: number, y: number, r: Rect): boolean {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  private updateCrosshair(px: number, py: number): void {
    const fig = this.figure;
    if (!fig) return;
    const p = this.plotRect;
    if (px >= p.x - 4 && px <= p.x + p.w + 4 && py >= p.y - 4 && py <= p.y + p.h + 4) {
      const clampedX = Math.max(p.x, Math.min(p.x + p.w, px));
      const clampedY = Math.max(p.y, Math.min(p.y + p.h, py));
      const normX = (clampedX - p.x) / p.w;
      const normY = 1 - (clampedY - p.y) / p.h;
      const dataX = fig.xMin + normX * (fig.xMax - fig.xMin);
      const dataY = fig.yMin + normY * (fig.yMax - fig.yMin);
      this.crosshair = {
        active: true,
        px: clampedX,
        py: clampedY,
        dataX,
        dataY,
      };
      this.onTraceMove?.(dataX, dataY);
    } else {
      this.crosshair.active = false;
    }
  }

  private interpolateSeriesY(series: GraphSeries, xVal: number): number | null {
    const pts = series.points;
    if (pts.length === 0) return null;
    if (xVal < pts[0].x || xVal > pts[pts.length - 1].x) return null;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (xVal >= a.x && xVal <= b.x) {
        const span = b.x - a.x;
        if (span === 0) return a.y;
        const t = (xVal - a.x) / span;
        return a.y + (b.y - a.y) * t;
      }
    }
    return pts[pts.length - 1].y;
  }

  public render(): void {
    const fig = this.figure;
    const { ctx, width: w, height: h } = this;
    ctx.clearRect(0, 0, w, h);
    if (!fig || w < 40 || h < 40) return;

    const compact = h < 175 || w < 340;
    const padLeft = compact ? 52 : 62;
    const padRight = 16;
    const padTop = compact ? 22 : 26;
    const padBottom = compact ? 36 : 42;

    const plotW = Math.max(40, w - padLeft - padRight);
    const plotH = Math.max(40, h - padTop - padBottom);
    this.plotRect = { x: padLeft, y: padTop, w: plotW, h: plotH };

    const toX = (val: number) => padLeft + ((val - fig.xMin) / (fig.xMax - fig.xMin)) * plotW;
    const toY = (val: number) => padTop + (1 - (val - fig.yMin) / (fig.yMax - fig.yMin)) * plotH;

    // Plot interior background
    ctx.fillStyle = 'rgba(7, 13, 24, 0.78)';
    ctx.fillRect(padLeft, padTop, plotW, plotH);

    // Subtle gridlines & ticks
    ctx.font = `${compact ? 10 : 11}px "Space Mono", monospace`;
    ctx.textBaseline = 'middle';

    // Vertical gridlines (X)
    const xCount = Math.round((fig.xMax - fig.xMin) / fig.xStep);
    for (let i = 0; i <= xCount; i++) {
      const val = fig.xMin + i * fig.xStep;
      const x = toX(val);
      ctx.strokeStyle = i === 0 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + plotH);
      ctx.stroke();

      ctx.fillStyle = '#8fa9c4';
      ctx.textAlign = 'center';
      const label = Number.isInteger(val) ? String(val) : val.toFixed(1);
      ctx.fillText(label, x, padTop + plotH + 11);
    }

    // Horizontal gridlines (Y)
    const yCount = Math.round((fig.yMax - fig.yMin) / fig.yStep);
    for (let i = 0; i <= yCount; i++) {
      const val = fig.yMin + i * fig.yStep;
      const y = toY(val);
      ctx.strokeStyle = i === 0 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      ctx.fillStyle = '#8fa9c4';
      ctx.textAlign = 'right';
      const label = Number.isInteger(val) ? String(val) : val.toFixed(1);
      ctx.fillText(label, padLeft - 7, y);
    }

    // Plot border
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(padLeft, padTop, plotW, plotH);

    // Legend along top of plot
    let legX = padLeft + 6;
    const legY = padTop - (compact ? 11 : 13);
    ctx.font = `700 ${compact ? 10 : 11}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const s of fig.series) {
      ctx.fillStyle = s.color;
      ctx.fillRect(legX, legY - 3, 12, 6);
      legX += 16;
      ctx.fillStyle = '#d7e8fa';
      ctx.fillText(s.label, legX, legY);
      legX += ctx.measureText(s.label).width + 14;
    }

    // Series curves (clipped to reveal progress)
    ctx.save();
    ctx.beginPath();
    ctx.rect(padLeft - 4, padTop - 4, plotW * this.reveal + 8, plotH + 8);
    ctx.clip();

    for (const s of fig.series) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      s.points.forEach((pt, idx) => {
        const sx = toX(pt.x);
        const sy = toY(pt.y);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();

      // Draw point markers
      for (const pt of s.points) {
        const sx = toX(pt.x);
        const sy = toY(pt.y);
        this.drawMarker(sx, sy, s.marker, s.color, 4);
      }
    }
    ctx.restore();

    // Axis Labels (interactive chips when variable-tag question targets this figure)
    const xText = `${fig.xLabel} (${fig.xUnit})`;
    const yText = `${fig.yLabel} (${fig.yUnit})`;

    ctx.font = `700 ${compact ? 10.5 : 11.5}px "Chakra Petch", sans-serif`;
    const xTextW = ctx.measureText(xText).width;
    this.xLabelRect = {
      x: padLeft + plotW * 0.5 - xTextW * 0.5 - 12,
      y: padTop + plotH + (compact ? 18 : 22),
      w: xTextW + 24,
      h: 18,
    };
    this.yLabelRect = {
      x: 2,
      y: padTop + plotH * 0.5 - 64,
      w: 22,
      h: 128,
    };

    // Draw X-axis label
    if (this.axisInteractive) {
      const hovered = this.hoveredAxis === 'x';
      ctx.fillStyle = hovered ? 'rgba(0, 229, 255, 0.28)' : 'rgba(167, 139, 250, 0.16)';
      ctx.strokeStyle = hovered ? '#00e5ff' : 'rgba(196, 181, 253, 0.72)';
      ctx.lineWidth = hovered ? 1.8 : 1.2;
      this.roundRect(this.xLabelRect.x, this.xLabelRect.y, this.xLabelRect.w, this.xLabelRect.h, 5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = this.axisInteractive ? '#e9d5ff' : '#bdd4ea';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(xText, padLeft + plotW * 0.5, this.xLabelRect.y + this.xLabelRect.h * 0.5);

    // Draw Y-axis label (rotated)
    ctx.save();
    if (this.axisInteractive) {
      const hovered = this.hoveredAxis === 'y';
      ctx.fillStyle = hovered ? 'rgba(0, 229, 255, 0.28)' : 'rgba(167, 139, 250, 0.16)';
      ctx.strokeStyle = hovered ? '#00e5ff' : 'rgba(196, 181, 253, 0.72)';
      ctx.lineWidth = hovered ? 1.8 : 1.2;
      this.roundRect(this.yLabelRect.x, this.yLabelRect.y, this.yLabelRect.w, this.yLabelRect.h, 5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.translate(13, padTop + plotH * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = this.axisInteractive ? '#e9d5ff' : '#bdd4ea';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(yText, 0, 0);
    ctx.restore();

    // Glowing Cyan Crosshair Trace Guides
    if (this.crosshair.active) {
      const { px, py, dataX, dataY } = this.crosshair;

      ctx.save();
      // Outer glow lines
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.32)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px, padTop);
      ctx.lineTo(px, padTop + plotH);
      ctx.moveTo(padLeft, py);
      ctx.lineTo(padLeft + plotW, py);
      ctx.stroke();

      // Crisp dashed core trace lines
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(px, padTop);
      ctx.lineTo(px, padTop + plotH);
      ctx.moveTo(padLeft, py);
      ctx.lineTo(padLeft + plotW, py);
      ctx.stroke();
      ctx.setLineDash([]);

      // Reticle at cursor
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.stroke();

      // Highlight interpolated intersections on every series at current X
      const seriesReadouts: Array<{ label: string; color: string; y: number }> = [];
      for (const s of fig.series) {
        const interpY = this.interpolateSeriesY(s, dataX);
        if (interpY !== null) {
          const sy = toY(interpY);
          ctx.fillStyle = '#071322';
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(px, sy, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          seriesReadouts.push({ label: s.label, color: s.color, y: interpY });
        }
      }

      // X-axis glowing readout pill
      const xDec = fig.xDecimals ?? 1;
      const yDec = fig.yDecimals ?? 1;
      const xReadout = `${dataX.toFixed(xDec)} ${fig.xUnit}`;
      const yReadout = `${dataY.toFixed(yDec)}`;

      ctx.font = '700 10.5px "Space Mono", monospace';
      const xPillW = Math.max(54, ctx.measureText(xReadout).width + 12);
      const xPillX = Math.max(padLeft, Math.min(padLeft + plotW - xPillW, px - xPillW * 0.5));
      const xPillY = padTop + plotH + 2;
      ctx.fillStyle = '#041d2e';
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 1.2;
      this.roundRect(xPillX, xPillY, xPillW, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#00e5ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(xReadout, xPillX + xPillW * 0.5, xPillY + 9);

      // Y-axis glowing readout pill
      const yPillW = Math.max(40, ctx.measureText(yReadout).width + 10);
      const yPillX = Math.max(2, padLeft - yPillW - 3);
      const yPillY = Math.max(padTop, Math.min(padTop + plotH - 18, py - 9));
      ctx.fillStyle = '#041d2e';
      ctx.strokeStyle = '#00e5ff';
      this.roundRect(yPillX, yPillY, yPillW, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#00e5ff';
      ctx.textAlign = 'center';
      ctx.fillText(yReadout, yPillX + yPillW * 0.5, yPillY + 9);

      // Compact floating curve readout card inside top-right or top-left of plot
      if (seriesReadouts.length > 0 && !compact) {
        const boxW = 148;
        const boxH = 14 + seriesReadouts.length * 14;
        const onLeft = px > padLeft + plotW * 0.55;
        const bx = onLeft ? padLeft + 8 : padLeft + plotW - boxW - 8;
        const by = padTop + 8;

        ctx.fillStyle = 'rgba(6, 16, 30, 0.88)';
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.45)';
        ctx.lineWidth = 1;
        this.roundRect(bx, by, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 10px "Space Mono", monospace';
        ctx.textAlign = 'left';
        seriesReadouts.forEach((sr, idx) => {
          const ry = by + 11 + idx * 14;
          ctx.fillStyle = sr.color;
          ctx.fillRect(bx + 7, ry - 3, 6, 6);
          ctx.fillStyle = '#e5f2ff';
          ctx.fillText(`${sr.label}: ${sr.y.toFixed(yDec)}`, bx + 17, ry);
        });
      }

      ctx.restore();
    }
  }

  private drawMarker(x: number, y: number, shape: GraphSeries['marker'], color: string, r: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#07111e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (shape === 'circle') {
      ctx.arc(x, y, r, 0, Math.PI * 2);
    } else if (shape === 'square') {
      ctx.rect(x - r, y - r, r * 2, r * 2);
    } else if (shape === 'triangle') {
      ctx.moveTo(x, y - r - 1);
      ctx.lineTo(x + r + 1, y + r);
      ctx.lineTo(x - r - 1, y + r);
      ctx.closePath();
    } else {
      ctx.moveTo(x, y - r - 1);
      ctx.lineTo(x + r + 1, y);
      ctx.lineTo(x, y + r + 1);
      ctx.lineTo(x - r - 1, y);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
  }

  private roundRect(x: number, y: number, w: number, h: number, r: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
