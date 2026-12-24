import {
  computePcbTrace,
  distanceToPolyline,
  gateInputCount,
  pinKey,
  pinsEqual,
  tracePixelLength,
  type CircuitSnapshot,
  type Point2D,
} from './circuit';
import type {
  FloatingToast,
  GateType,
  LevelDef,
  PinRef,
  PlacedGate,
  SparkParticle,
  ToolMode,
  Wire,
} from './types';

export interface BoardLayout {
  width: number;
  height: number;
  gridX: number;
  gridY: number;
  gridW: number;
  gridH: number;
  cellW: number;
  cellH: number;
  chipW: number;
  chipH: number;
  leftRailX: number;
  rightRailX: number;
  railW: number;
  pinRadius: number;
  pinHitRadius: number;
}

export interface RenderState {
  level: LevelDef;
  gates: PlacedGate[];
  wires: Wire[];
  inputBits: number[];
  snapshot: CircuitSnapshot;
  timeSec: number;
  toolMode: ToolMode;
  selectedGateId: string | null;
  hoveredGateId: string | null;
  hoveredWireId: string | null;
  hoveredPin: PinRef | null;
  hoveredCell: { col: number; row: number } | null;
  activeWireStart: PinRef | null;
  pointerPos: Point2D | null;
  wirePreviewValid: boolean | null;
  draggingGate: {
    gateId: string | null;
    type: GateType;
    x: number;
    y: number;
    snapCell: { col: number; row: number } | null;
    canDrop: boolean;
  } | null;
  sparks: SparkParticle[];
  toasts: FloatingToast[];
  verifyPulseProgress: number; // 0..1 when verifying
  verifying: boolean;
  titleDemoMode: boolean;
}

export class BoardRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private pcbPattern: CanvasPattern | null = null;
  private pcbImage: HTMLImageElement | null = null;
  private layout: BoardLayout;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.layout = this.computeLayout(800, 500, 6, 4);
    this.loadPcbTexture();
  }

  private loadPcbTexture(): void {
    const img = new Image();
    img.src = 'assets/pcb_bg.png';
    img.onload = () => {
      this.pcbImage = img;
      // Create a scaled-down offscreen tile so the PCB micro-traces look crisp and fine
      const tile = document.createElement('canvas');
      tile.width = 256;
      tile.height = 256;
      const tctx = tile.getContext('2d');
      if (tctx) {
        tctx.drawImage(img, 0, 0, 256, 256);
        this.pcbPattern = this.ctx.createPattern(tile, 'repeat');
      }
    };
  }

  resize(cssWidth: number, cssHeight: number, level: LevelDef): BoardLayout {
    const w = Math.max(300, Math.floor(cssWidth));
    const h = Math.max(200, Math.floor(cssHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.layout = this.computeLayout(w, h, level.gridCols, level.gridRows);
    return this.layout;
  }

  getLayout(): BoardLayout {
    return this.layout;
  }

  private computeLayout(
    width: number,
    height: number,
    cols: number,
    rows: number,
  ): BoardLayout {
    const compact = width < 640 || height < 360;
    const padX = compact ? 10 : 20;
    const padY = compact ? 14 : 22;
    const railW = compact ? Math.max(76, Math.min(96, width * 0.17)) : Math.max(106, Math.min(132, width * 0.16));
    const railGap = compact ? 14 : 26;

    const availW = Math.max(180, width - padX * 2 - railW * 2 - railGap * 2);
    const availH = Math.max(160, height - padY * 2);

    const cellW = availW / cols;
    const cellH = availH / rows;

    const gridW = cellW * cols;
    const gridH = cellH * rows;
    const gridX = padX + railW + railGap;
    const gridY = (height - gridH) * 0.5;

    const chipW = Math.max(52, Math.min(cellW * 0.72, 92));
    const chipH = Math.max(42, Math.min(cellH * 0.72, 68));

    return {
      width,
      height,
      gridX,
      gridY,
      gridW,
      gridH,
      cellW,
      cellH,
      chipW,
      chipH,
      leftRailX: padX,
      rightRailX: gridX + gridW + railGap,
      railW,
      pinRadius: compact ? 5.5 : 6.5,
      pinHitRadius: compact ? 20 : 18,
    };
  }

  getCellCenter(col: number, row: number): Point2D {
    const l = this.layout;
    return {
      x: l.gridX + (col + 0.5) * l.cellW,
      y: l.gridY + (row + 0.5) * l.cellH,
    };
  }

  pointToCell(p: Point2D, level: LevelDef): { col: number; row: number } | null {
    const l = this.layout;
    const col = Math.floor((p.x - l.gridX) / l.cellW);
    const row = Math.floor((p.y - l.gridY) / l.cellH);
    if (col < 0 || col >= level.gridCols || row < 0 || row >= level.gridRows) {
      return null;
    }
    return { col, row };
  }

  getBoardInputRect(index: number, total: number): { x: number; y: number; w: number; h: number } {
    const l = this.layout;
    const h = Math.min(64, Math.max(44, (l.gridH / Math.max(total, 1)) * 0.62));
    const spacing = l.gridH / (total + 1);
    const cy = l.gridY + spacing * (index + 1);
    return {
      x: l.leftRailX,
      y: cy - h * 0.5,
      w: l.railW - 8,
      h,
    };
  }

  getBoardOutputRect(index: number, total: number): { x: number; y: number; w: number; h: number } {
    const l = this.layout;
    const h = Math.min(72, Math.max(48, (l.gridH / Math.max(total, 1)) * 0.66));
    const spacing = l.gridH / (total + 1);
    const cy = l.gridY + spacing * (index + 1);
    return {
      x: l.rightRailX + 8,
      y: cy - h * 0.5,
      w: l.railW - 8,
      h,
    };
  }

  getPinPosition(pin: PinRef, level: LevelDef, gates: PlacedGate[]): Point2D | null {
    const l = this.layout;
    if (pin.kind === 'board_in') {
      const idx = Number(pin.nodeId);
      if (idx < 0 || idx >= level.inputs.length) return null;
      const r = this.getBoardInputRect(idx, level.inputs.length);
      return { x: r.x + r.w + 7, y: r.y + r.h * 0.5 };
    }
    if (pin.kind === 'board_out') {
      const idx = Number(pin.nodeId);
      if (idx < 0 || idx >= level.outputs.length) return null;
      const r = this.getBoardOutputRect(idx, level.outputs.length);
      return { x: r.x - 7, y: r.y + r.h * 0.5 };
    }
    const gate = gates.find((g) => g.id === pin.nodeId);
    if (!gate) return null;
    const c = this.getCellCenter(gate.col, gate.row);
    const halfW = l.chipW * 0.5;
    const halfH = l.chipH * 0.5;
    if (pin.kind === 'gate_out') {
      return { x: c.x + halfW + 8, y: c.y };
    }
    const count = gateInputCount(gate.type);
    if (count === 1) {
      return { x: c.x - halfW - 8, y: c.y };
    }
    const offset = pin.pinIndex === 0 ? -halfH * 0.44 : halfH * 0.44;
    return { x: c.x - halfW - 8, y: c.y + offset };
  }

  getAllPins(level: LevelDef, gates: PlacedGate[]): Array<{ pin: PinRef; pos: Point2D }> {
    const list: Array<{ pin: PinRef; pos: Point2D }> = [];
    for (let i = 0; i < level.inputs.length; i++) {
      const pin: PinRef = { kind: 'board_in', nodeId: String(i), pinIndex: 0 };
      const pos = this.getPinPosition(pin, level, gates);
      if (pos) list.push({ pin, pos });
    }
    for (let i = 0; i < level.outputs.length; i++) {
      const pin: PinRef = { kind: 'board_out', nodeId: String(i), pinIndex: 0 };
      const pos = this.getPinPosition(pin, level, gates);
      if (pos) list.push({ pin, pos });
    }
    for (const g of gates) {
      const outPin: PinRef = { kind: 'gate_out', nodeId: g.id, pinIndex: 0 };
      const outPos = this.getPinPosition(outPin, level, gates);
      if (outPos) list.push({ pin: outPin, pos: outPos });
      const count = gateInputCount(g.type);
      for (let idx = 0; idx < count; idx++) {
        const inPin: PinRef = { kind: 'gate_in', nodeId: g.id, pinIndex: idx };
        const inPos = this.getPinPosition(inPin, level, gates);
        if (inPos) list.push({ pin: inPin, pos: inPos });
      }
    }
    return list;
  }

  hitTestPin(p: Point2D, level: LevelDef, gates: PlacedGate[]): PinRef | null {
    const all = this.getAllPins(level, gates);
    let bestPin: PinRef | null = null;
    let bestDist = this.layout.pinHitRadius;
    for (const item of all) {
      const d = Math.hypot(p.x - item.pos.x, p.y - item.pos.y);
      if (d <= bestDist) {
        bestDist = d;
        bestPin = item.pin;
      }
    }
    return bestPin;
  }

  hitTestInputSwitch(p: Point2D, level: LevelDef): number {
    for (let i = 0; i < level.inputs.length; i++) {
      const r = this.getBoardInputRect(i, level.inputs.length);
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        return i;
      }
    }
    return -1;
  }

  hitTestGate(p: Point2D, gates: PlacedGate[]): PlacedGate | null {
    const l = this.layout;
    for (let i = gates.length - 1; i >= 0; i--) {
      const g = gates[i];
      const c = this.getCellCenter(g.col, g.row);
      if (
        Math.abs(p.x - c.x) <= l.chipW * 0.5 + 2 &&
        Math.abs(p.y - c.y) <= l.chipH * 0.5 + 2
      ) {
        return g;
      }
    }
    return null;
  }

  getWireTrace(wire: Wire, wireIdx: number, level: LevelDef, gates: PlacedGate[]): Point2D[] {
    const start = this.getPinPosition(wire.from, level, gates);
    const end = this.getPinPosition(wire.to, level, gates);
    if (!start || !end) return [];
    const lane = ((wireIdx % 5) - 2) * 7;
    return computePcbTrace(start, end, lane);
  }

  hitTestWire(p: Point2D, level: LevelDef, gates: PlacedGate[], wires: Wire[]): Wire | null {
    let best: Wire | null = null;
    let bestDist = 11;
    for (let i = 0; i < wires.length; i++) {
      const pts = this.getWireTrace(wires[i], i, level, gates);
      if (pts.length < 2) continue;
      const d = distanceToPolyline(p, pts);
      if (d < bestDist) {
        bestDist = d;
        best = wires[i];
      }
    }
    return best;
  }

  computeTotalWireUnits(level: LevelDef, gates: PlacedGate[], wires: Wire[]): number {
    const unitPx = Math.max(24, (this.layout.cellW + this.layout.cellH) * 0.5);
    let total = 0;
    for (let i = 0; i < wires.length; i++) {
      const pts = this.getWireTrace(wires[i], i, level, gates);
      total += tracePixelLength(pts) / unitPx;
    }
    return Math.round(total * 10) / 10;
  }

  render(state: RenderState): void {
    const ctx = this.ctx;
    const l = this.layout;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Dark PCB substrate background
    this.drawBackground(ctx, l);

    // 2. Breadboard grid & solder pads
    this.drawGrid(ctx, l, state);

    // 3. Wires (behind chips & pins so traces tuck cleanly into pads)
    this.drawWires(ctx, state);

    // 4. Live wire drag preview
    this.drawWirePreview(ctx, state);

    // 5. Left rail Input Switches & Right rail Output Actuators
    this.drawInputSwitches(ctx, state);
    this.drawOutputActuators(ctx, state);

    // 6. Placed Logic Gate Chips
    for (const g of state.gates) {
      if (state.draggingGate && state.draggingGate.gateId === g.id) continue;
      this.drawGateChip(ctx, g, state);
    }

    // 7. Dragging gate ghost & snapped preview
    if (state.draggingGate) {
      this.drawDraggingGate(ctx, state);
    }

    // 8. Short-circuit spark particles & floating micro-toasts
    this.drawSparksAndToasts(ctx, state);

    ctx.restore();
  }

  private drawBackground(ctx: CanvasRenderingContext2D, l: BoardLayout): void {
    ctx.fillStyle = '#081017';
    ctx.fillRect(0, 0, l.width, l.height);

    if (this.pcbPattern) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = this.pcbPattern;
      ctx.fillRect(0, 0, l.width, l.height);
      ctx.restore();
    } else if (this.pcbImage) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.drawImage(this.pcbImage, 0, 0, l.width, l.height);
      ctx.restore();
    }

    // Subtle radial vignette focusing eye on the active breadboard
    const grad = ctx.createRadialGradient(
      l.width * 0.5,
      l.height * 0.5,
      Math.min(l.width, l.height) * 0.15,
      l.width * 0.5,
      l.height * 0.5,
      Math.max(l.width, l.height) * 0.72,
    );
    grad.addColorStop(0, 'rgba(0, 180, 210, 0.04)');
    grad.addColorStop(1, 'rgba(3, 8, 13, 0.58)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, l.width, l.height);
  }

  private drawGrid(ctx: CanvasRenderingContext2D, l: BoardLayout, state: RenderState): void {
    const { level, hoveredCell, toolMode, draggingGate } = state;

    // Outer breadboard frame
    ctx.save();
    ctx.fillStyle = 'rgba(10, 20, 29, 0.62)';
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.18)';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, l.gridX - 6, l.gridY - 6, l.gridW + 12, l.gridH + 12, 10);
    ctx.fill();
    ctx.stroke();

    // Subtle internal grid lines
    ctx.strokeStyle = 'rgba(56, 128, 158, 0.14)';
    ctx.lineWidth = 1;
    for (let c = 1; c < level.gridCols; c++) {
      const x = l.gridX + c * l.cellW;
      ctx.beginPath();
      ctx.moveTo(x, l.gridY);
      ctx.lineTo(x, l.gridY + l.gridH);
      ctx.stroke();
    }
    for (let r = 1; r < level.gridRows; r++) {
      const y = l.gridY + r * l.cellH;
      ctx.beginPath();
      ctx.moveTo(l.gridX, y);
      ctx.lineTo(l.gridX + l.gridW, y);
      ctx.stroke();
    }

    // Gold/teal solder via dots at cell centers
    for (let r = 0; r < level.gridRows; r++) {
      for (let c = 0; c < level.gridCols; c++) {
        const pt = this.getCellCenter(c, r);
        ctx.fillStyle = 'rgba(212, 168, 86, 0.22)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Highlight hovered cell when placing a gate
    const isPlacingGate =
      toolMode !== 'select' && toolMode !== 'erase' && !draggingGate && hoveredCell;
    if (isPlacingGate && hoveredCell) {
      const occupied = state.gates.some(
        (g) => g.col === hoveredCell.col && g.row === hoveredCell.row,
      );
      const cx = l.gridX + hoveredCell.col * l.cellW;
      const cy = l.gridY + hoveredCell.row * l.cellH;
      ctx.fillStyle = occupied ? 'rgba(255, 90, 90, 0.14)' : 'rgba(0, 240, 255, 0.12)';
      ctx.strokeStyle = occupied ? 'rgba(255, 90, 90, 0.6)' : 'rgba(0, 240, 255, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      this.roundRect(ctx, cx + 4, cy + 4, l.cellW - 8, l.cellH - 8, 8);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  private drawWires(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { level, gates, wires, snapshot, hoveredWireId, toolMode, timeSec } = state;

    for (let i = 0; i < wires.length; i++) {
      const wire = wires[i];
      const pts = this.getWireTrace(wire, i, level, gates);
      if (pts.length < 2) continue;

      const val = snapshot.wireValues.get(wire.id) ?? 0;
      const isHigh = val === 1;
      const isHovered = hoveredWireId === wire.id;
      const eraseHover = isHovered && toolMode === 'erase';

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Outer glow
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);

      if (eraseHover) {
        ctx.strokeStyle = 'rgba(255, 82, 82, 0.45)';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.strokeStyle = '#ff6b6b';
        ctx.lineWidth = 3.2;
        ctx.stroke();
      } else if (isHigh) {
        ctx.strokeStyle = isHovered ? 'rgba(0, 240, 255, 0.45)' : 'rgba(0, 240, 255, 0.26)';
        ctx.lineWidth = isHovered ? 11 : 9;
        ctx.stroke();

        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 3.1;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(210, 252, 255, 0.85)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else {
        ctx.strokeStyle = isHovered ? 'rgba(255, 165, 60, 0.35)' : 'rgba(255, 158, 44, 0.14)';
        ctx.lineWidth = isHovered ? 9 : 7;
        ctx.stroke();

        ctx.strokeStyle = isHovered ? '#ffb357' : '#b86b24';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }

      // Traveling binary signal pulse beads along trace
      const totalLen = tracePixelLength(pts);
      if (totalLen > 12) {
        const speed = isHigh ? 92 : 34; // px/sec — HIGH pulses noticeably faster than LOW
        const spacing = isHigh ? 54 : 78;
        const count = Math.max(1, Math.floor(totalLen / spacing));
        const baseOffset = (timeSec * speed) % spacing;

        for (let b = 0; b < count; b++) {
          const dist = baseOffset + b * spacing;
          if (dist > totalLen) continue;
          const pos = this.samplePolyline(pts, dist);
          ctx.beginPath();
          if (isHigh) {
            ctx.fillStyle = 'rgba(215, 254, 255, 0.95)';
            ctx.shadowColor = '#00f0ff';
            ctx.shadowBlur = 10;
            ctx.arc(pos.x, pos.y, 3.3, 0, Math.PI * 2);
          } else {
            ctx.fillStyle = 'rgba(255, 178, 86, 0.7)';
            ctx.shadowColor = '#ff9e2c';
            ctx.shadowBlur = 5;
            ctx.arc(pos.x, pos.y, 2.2, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  private drawWirePreview(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { activeWireStart, pointerPos, hoveredPin, wirePreviewValid, level, gates } = state;
    if (!activeWireStart || !pointerPos) return;

    const start = this.getPinPosition(activeWireStart, level, gates);
    if (!start) return;
    let end = pointerPos;
    if (hoveredPin && !pinsEqual(hoveredPin, activeWireStart)) {
      const snapped = this.getPinPosition(hoveredPin, level, gates);
      if (snapped) end = snapped;
    }

    const pts = computePcbTrace(start, end, 0);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);

    if (wirePreviewValid === false) {
      ctx.strokeStyle = 'rgba(255, 92, 72, 0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
    } else if (wirePreviewValid === true) {
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.95)';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([8, 4]);
    } else {
      ctx.strokeStyle = 'rgba(130, 232, 255, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawInputSwitches(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { level, inputBits, hoveredPin, activeWireStart } = state;
    const total = level.inputs.length;
    const l = this.layout;

    for (let i = 0; i < total; i++) {
      const spec = level.inputs[i];
      const val = inputBits[i] ? 1 : 0;
      const isHigh = val === 1;
      const r = this.getBoardInputRect(i, total);

      ctx.save();
      // Module housing
      const bgGrad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      bgGrad.addColorStop(0, isHigh ? '#0d2b36' : '#161b22');
      bgGrad.addColorStop(1, isHigh ? '#081e28' : '#0f141a');
      ctx.fillStyle = bgGrad;
      ctx.strokeStyle = isHigh ? '#00f0ff' : '#8a5822';
      ctx.lineWidth = isHigh ? 2 : 1.4;
      if (isHigh) {
        ctx.shadowColor = 'rgba(0, 240, 255, 0.35)';
        ctx.shadowBlur = 12;
      }
      this.roundRect(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Label
      ctx.fillStyle = isHigh ? '#d6fcff' : '#d6b48a';
      ctx.font = `700 ${r.w < 84 ? 11 : 12}px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(spec.shortLabel, r.x + 8, r.y + 7);

      // Toggle pill + 0/1 indicator
      const pillW = Math.min(44, r.w * 0.48);
      const pillH = 20;
      const pillX = r.x + 8;
      const pillY = r.y + r.h - pillH - 8;

      ctx.fillStyle = isHigh ? 'rgba(0, 240, 255, 0.22)' : 'rgba(255, 158, 44, 0.14)';
      ctx.strokeStyle = isHigh ? '#00f0ff' : '#a86927';
      ctx.lineWidth = 1.2;
      this.roundRect(ctx, pillX, pillY, pillW, pillH, 10);
      ctx.fill();
      ctx.stroke();

      // Knob inside toggle
      const knobR = 7;
      const knobX = isHigh ? pillX + pillW - knobR - 3 : pillX + knobR + 3;
      ctx.fillStyle = isHigh ? '#00f0ff' : '#ff9e2c';
      ctx.beginPath();
      ctx.arc(knobX, pillY + pillH * 0.5, knobR, 0, Math.PI * 2);
      ctx.fill();

      // Large binary 0/1 readout
      ctx.fillStyle = isHigh ? '#00f0ff' : '#ff9e2c';
      ctx.font = `700 ${r.w < 84 ? 16 : 19}px "Space Mono", monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(val), r.x + r.w - 8, r.y + r.h * 0.58);

      // Pin lead + solder pad
      const pin: PinRef = { kind: 'board_in', nodeId: String(i), pinIndex: 0 };
      const pinPos = this.getPinPosition(pin, level, state.gates)!;
      ctx.strokeStyle = isHigh ? '#00f0ff' : '#9c6629';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(r.x + r.w, pinPos.y);
      ctx.lineTo(pinPos.x, pinPos.y);
      ctx.stroke();

      this.drawPinPad(
        ctx,
        pinPos,
        l.pinRadius,
        val,
        true,
        hoveredPin !== null && pinsEqual(hoveredPin, pin),
        activeWireStart !== null && pinsEqual(activeWireStart, pin),
      );
      ctx.restore();
    }
  }

  private drawOutputActuators(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { level, snapshot, hoveredPin, activeWireStart } = state;
    const total = level.outputs.length;
    const l = this.layout;

    for (let i = 0; i < total; i++) {
      const spec = level.outputs[i];
      const driven = snapshot.outputDriven[i] ?? false;
      const val = snapshot.outputValues[i] ?? 0;
      const isHigh = driven && val === 1;
      const r = this.getBoardOutputRect(i, total);

      ctx.save();
      const bgGrad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      bgGrad.addColorStop(0, isHigh ? '#0a333c' : '#141a22');
      bgGrad.addColorStop(1, isHigh ? '#062129' : '#0d1218');
      ctx.fillStyle = bgGrad;
      ctx.strokeStyle = isHigh ? '#00f0ff' : driven ? '#b57128' : '#2d4454';
      ctx.lineWidth = isHigh ? 2.2 : 1.5;
      if (isHigh) {
        ctx.shadowColor = 'rgba(0, 240, 255, 0.45)';
        ctx.shadowBlur = 16;
      }
      this.roundRect(ctx, r.x, r.y, r.w, r.h, 9);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Label
      ctx.fillStyle = isHigh ? '#d8fdff' : '#9ab4c2';
      ctx.font = `700 ${r.w < 84 ? 10 : 11}px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(spec.shortLabel, r.x + r.w * 0.5, r.y + 7);

      // Glowing beacon circle + value
      const cy = r.y + r.h * 0.62;
      const cx = r.x + r.w * 0.5;
      const beaconR = Math.min(17, r.h * 0.27);

      ctx.fillStyle = isHigh
        ? 'rgba(0, 240, 255, 0.25)'
        : driven
          ? 'rgba(255, 158, 44, 0.14)'
          : 'rgba(40, 62, 78, 0.25)';
      ctx.strokeStyle = isHigh ? '#00f0ff' : driven ? '#ff9e2c' : '#3d586b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, beaconR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isHigh ? '#ffffff' : driven ? '#ffb45c' : '#648094';
      ctx.font = `700 ${r.w < 84 ? 13 : 15}px "Space Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(driven ? String(val) : '--', cx, cy + 1);

      // Pin lead + solder pad
      const pin: PinRef = { kind: 'board_out', nodeId: String(i), pinIndex: 0 };
      const pinPos = this.getPinPosition(pin, level, state.gates)!;
      ctx.strokeStyle = isHigh ? '#00f0ff' : driven ? '#a66927' : '#3c5566';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(r.x, pinPos.y);
      ctx.lineTo(pinPos.x, pinPos.y);
      ctx.stroke();

      this.drawPinPad(
        ctx,
        pinPos,
        l.pinRadius,
        val,
        driven,
        hoveredPin !== null && pinsEqual(hoveredPin, pin),
        activeWireStart !== null && pinsEqual(activeWireStart, pin),
      );
      ctx.restore();
    }
  }

  private drawGateChip(ctx: CanvasRenderingContext2D, gate: PlacedGate, state: RenderState): void {
    const l = this.layout;
    const c = this.getCellCenter(gate.col, gate.row);
    const outKey = pinKey({ kind: 'gate_out', nodeId: gate.id, pinIndex: 0 });
    const outVal = state.snapshot.pinValues.get(outKey) ?? 0;
    const isHigh = outVal === 1;
    const isSelected = state.selectedGateId === gate.id;
    const isHovered = state.hoveredGateId === gate.id;
    const eraseHover = isHovered && state.toolMode === 'erase';

    this.drawChipBody(ctx, c.x, c.y, l.chipW, l.chipH, gate.type, isHigh, isSelected, isHovered, eraseHover, 1);

    // Draw pins & leads
    const count = gateInputCount(gate.type);
    const xLeft = c.x - l.chipW * 0.5;
    const xRight = c.x + l.chipW * 0.5;

    for (let idx = 0; idx < count; idx++) {
      const pin: PinRef = { kind: 'gate_in', nodeId: gate.id, pinIndex: idx };
      const pos = this.getPinPosition(pin, state.level, state.gates)!;
      const k = pinKey(pin);
      const driven = state.snapshot.drivenPins.has(k);
      const val = state.snapshot.pinValues.get(k) ?? 0;

      ctx.strokeStyle = driven ? (val ? '#00f0ff' : '#b86e25') : '#4a687c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(xLeft, pos.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();

      this.drawPinPad(
        ctx,
        pos,
        l.pinRadius,
        val,
        driven,
        state.hoveredPin !== null && pinsEqual(state.hoveredPin, pin),
        state.activeWireStart !== null && pinsEqual(state.activeWireStart, pin),
      );
    }

    const outPin: PinRef = { kind: 'gate_out', nodeId: gate.id, pinIndex: 0 };
    const outPos = this.getPinPosition(outPin, state.level, state.gates)!;
    ctx.strokeStyle = isHigh ? '#00f0ff' : '#b86e25';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(xRight, outPos.y);
    ctx.lineTo(outPos.x, outPos.y);
    ctx.stroke();

    this.drawPinPad(
      ctx,
      outPos,
      l.pinRadius,
      outVal,
      true,
      state.hoveredPin !== null && pinsEqual(state.hoveredPin, outPin),
      state.activeWireStart !== null && pinsEqual(state.activeWireStart, outPin),
    );
  }

  private drawChipBody(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
    type: GateType,
    isHigh: boolean,
    isSelected: boolean,
    isHovered: boolean,
    eraseHover: boolean,
    alpha: number,
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    const x = cx - w * 0.5;
    const y = cy - h * 0.5;

    // IC package shadow & gradient
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, '#162430');
    grad.addColorStop(1, '#0c151e');
    ctx.fillStyle = grad;

    if (eraseHover) {
      ctx.strokeStyle = '#ff5e5e';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = 'rgba(255, 82, 82, 0.4)';
      ctx.shadowBlur = 10;
    } else if (isSelected) {
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = 'rgba(0, 240, 255, 0.45)';
      ctx.shadowBlur = 12;
    } else if (isHovered) {
      ctx.strokeStyle = '#57d8eb';
      ctx.lineWidth = 1.8;
    } else {
      ctx.strokeStyle = isHigh ? 'rgba(0, 240, 255, 0.65)' : 'rgba(122, 165, 190, 0.42)';
      ctx.lineWidth = 1.5;
    }

    this.chamferRect(ctx, x, y, w, h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Top-right LED status dot
    ctx.fillStyle = isHigh ? '#00f0ff' : '#c97826';
    ctx.beginPath();
    ctx.arc(x + w - 9, y + 9, 3, 0, Math.PI * 2);
    ctx.fill();

    // Draw standard IEEE logic gate symbol centered in upper-mid body
    const symW = Math.min(34, w * 0.46);
    const symH = Math.min(22, h * 0.38);
    this.drawGateSymbol(ctx, cx - 2, cy - 6, symW, symH, type, isHigh ? '#7df8ff' : '#d2e2ec');

    // Crisp gate label at bottom of IC package
    ctx.fillStyle = isHigh ? '#00f0ff' : '#9fc0d4';
    ctx.font = `700 ${w < 64 ? 10 : 11}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(type, cx, y + h - 4);

    ctx.restore();
  }

  private drawGateSymbol(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
    type: GateType,
    strokeColor: string,
  ): void {
    const hw = w * 0.5;
    const hh = h * 0.5;
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (type === 'AND' || type === 'NAND') {
      const bodyW = type === 'NAND' ? w - 6 : w;
      const x0 = cx - hw;
      const arcX = x0 + bodyW - hh;
      ctx.beginPath();
      ctx.moveTo(x0, cy - hh);
      ctx.lineTo(arcX, cy - hh);
      ctx.arc(arcX, cy, hh, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.lineTo(x0, cy + hh);
      ctx.closePath();
      ctx.stroke();
      if (type === 'NAND') {
        ctx.beginPath();
        ctx.arc(x0 + bodyW + 3.2, cy, 3.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (type === 'OR' || type === 'XOR') {
      const shift = type === 'XOR' ? 3 : 0;
      const x0 = cx - hw + shift;
      const x1 = cx + hw;
      ctx.beginPath();
      ctx.moveTo(x0, cy - hh);
      ctx.quadraticCurveTo(x0 + w * 0.55, cy - hh, x1, cy);
      ctx.quadraticCurveTo(x0 + w * 0.55, cy + hh, x0, cy + hh);
      ctx.quadraticCurveTo(x0 + w * 0.24, cy, x0, cy - hh);
      ctx.closePath();
      ctx.stroke();
      if (type === 'XOR') {
        ctx.beginPath();
        ctx.moveTo(x0 - 4.5, cy - hh);
        ctx.quadraticCurveTo(x0 - 4.5 + w * 0.24, cy, x0 - 4.5, cy + hh);
        ctx.stroke();
      }
    } else if (type === 'NOT') {
      const x0 = cx - hw + 2;
      const tipX = cx + hw - 6;
      ctx.beginPath();
      ctx.moveTo(x0, cy - hh);
      ctx.lineTo(tipX, cy);
      ctx.lineTo(x0, cy + hh);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tipX + 3.5, cy, 3.3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawDraggingGate(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const drag = state.draggingGate;
    if (!drag) return;
    const l = this.layout;

    // Snap cell indicator
    if (drag.snapCell) {
      const sx = l.gridX + drag.snapCell.col * l.cellW;
      const sy = l.gridY + drag.snapCell.row * l.cellH;
      ctx.save();
      ctx.fillStyle = drag.canDrop ? 'rgba(0, 240, 255, 0.14)' : 'rgba(255, 85, 85, 0.16)';
      ctx.strokeStyle = drag.canDrop ? '#00f0ff' : '#ff5e5e';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      this.roundRect(ctx, sx + 4, sy + 4, l.cellW - 8, l.cellH - 8, 8);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    this.drawChipBody(
      ctx,
      drag.x,
      drag.y,
      l.chipW,
      l.chipH,
      drag.type,
      false,
      true,
      false,
      !drag.canDrop && drag.snapCell !== null,
      0.86,
    );
  }

  private drawPinPad(
    ctx: CanvasRenderingContext2D,
    pos: Point2D,
    radius: number,
    val: number,
    driven: boolean,
    hovered: boolean,
    activeStart: boolean,
  ): void {
    ctx.save();
    if (hovered || activeStart) {
      ctx.strokeStyle = activeStart ? '#ffffff' : '#00f0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius + 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#0a141d';
    ctx.strokeStyle = driven ? (val ? '#00f0ff' : '#ff9e2c') : '#d4a656';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (driven) {
      ctx.fillStyle = val ? '#00f0ff' : '#ff9e2c';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSparksAndToasts(ctx: CanvasRenderingContext2D, state: RenderState): void {
    // Sparks
    for (const s of state.sparks) {
      const t = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = t;
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating warning/status micro-toasts
    for (const toast of state.toasts) {
      const t = Math.max(0, toast.life / toast.maxLife);
      const alpha = Math.min(1, t * 2.2);
      const y = toast.y - (1 - t) * 26;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      const w = ctx.measureText(toast.text).width + 18;
      const x = Math.max(w * 0.5 + 8, Math.min(this.layout.width - w * 0.5 - 8, toast.x));
      ctx.fillStyle = 'rgba(16, 12, 16, 0.9)';
      ctx.strokeStyle = toast.color;
      ctx.lineWidth = 1.4;
      this.roundRect(ctx, x - w * 0.5, y - 13, w, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = toast.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(toast.text, x, y + 0.5);
      ctx.restore();
    }
  }

  private samplePolyline(pts: Point2D[], dist: number): Point2D {
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (acc + seg >= dist && seg > 0) {
        const f = (dist - acc) / seg;
        return {
          x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f,
          y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f,
        };
      }
      acc += seg;
    }
    return pts[pts.length - 1];
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  private chamferRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    c: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  }
}
