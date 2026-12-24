import type { CaseDefinition, HighlightGroup, TreeValues } from './types';

export type CohortType = 'tp' | 'fn' | 'fp' | 'tn' | 'pending';

interface PersonSlot {
  index: number;
  col: number;
  row: number;
  cohort: CohortType;
  confirmCleared: boolean;
}

export interface GridInspectInfo {
  cohort: CohortType;
  label: string;
  detail: string;
  count: number;
}

const COLS = 40;
const ROWS = 25;
const TOTAL = COLS * ROWS; // 1,000 people

const COLORS = {
  bg: '#f7fbfc',
  gridDotBg: '#e2edf0',
  pending: '#b8cdd4',
  tpFill: '#e11d48',
  tpRing: '#f59e0b',
  fnFill: '#fb7185',
  fpFill: '#0d9488',
  fpRing: '#f59e0b',
  tnFill: '#94a3b8',
  clearedFill: '#cbd5e1',
  scanTeal: '#0d9488',
  outbreakPulse: '#f43f5e',
};

export class CohortGridCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private slots: PersonSlot[] = [];
  private width = 640;
  private height = 420;
  private dpr = 1;

  private activeCase: CaseDefinition | null = null;
  private revealedCounts: Partial<TreeValues> = {};
  private treeComplete = false;
  private highlight: HighlightGroup = 'all';
  private hoveredCohort: CohortType | null = null;

  // Animation states
  private elapsed = 0;
  private titleDemoMode = true;
  private outbreakUrgency = 0; // 0 = normal, 0..1 = outbreak active/urgent
  private scanLinePos = -1;    // 0..1 during scan sweep
  private zoomProgress = 0;    // 0 = full 1,000 grid, 1 = zoomed positive cohort
  private zoomTarget = 0;
  private confirmPhase: 'none' | 'zooming' | 'scanning' | 'done' = 'none';
  private confirmTimer = 0;
  private confirmCallback: (() => void) | null = null;
  private pulseRing = 0;

  private onInspect?: (info: GridInspectInfo | null) => void;
  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, onInspect?: (info: GridInspectInfo | null) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;
    this.onInspect = onInspect;

    for (let i = 0; i < TOTAL; i++) {
      this.slots.push({
        index: i,
        col: i % COLS,
        row: Math.floor(i / COLS),
        cohort: 'pending',
        confirmCleared: false,
      });
    }

    this.bindPointerEvents();
    this.setupResize();
  }

  private setupResize(): void {
    const updateSize = () => {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const w = Math.max(260, Math.floor(rect.width));
      const h = Math.max(190, Math.floor(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = w;
      this.height = h;
      this.canvas.width = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      this.render();
    };

    updateSize();
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => updateSize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
    window.addEventListener('resize', updateSize);
  }

  private bindPointerEvents(): void {
    const pickAt = (clientX: number, clientY: number): CohortType | null => {
      if (this.zoomProgress > 0.5 || this.titleDemoMode) return null;
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const layout = this.getGridLayout();
      const col = Math.floor((x - layout.offsetX) / layout.cellW);
      const row = Math.floor((y - layout.offsetY) / layout.cellH);
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
      const idx = row * COLS + col;
      return this.slots[idx]?.cohort ?? null;
    };

    const emitInspect = (cohort: CohortType | null) => {
      this.hoveredCohort = cohort;
      if (!this.onInspect) return;
      if (!cohort || cohort === 'pending' || !this.activeCase) {
        this.onInspect(null);
        return;
      }
      const exp = this.activeCase.expected;
      const map: Record<Exclude<CohortType, 'pending'>, GridInspectInfo> = {
        tp: {
          cohort: 'tp',
          label: 'True Positive (Sick & Test +)',
          detail: `${exp.tp} of ${exp.sick} sick people correctly flagged positive`,
          count: exp.tp,
        },
        fn: {
          cohort: 'fn',
          label: 'False Negative (Sick & Test −)',
          detail: `${exp.fn} of ${exp.sick} sick people missed by the screen`,
          count: exp.fn,
        },
        fp: {
          cohort: 'fp',
          label: 'False Positive (Healthy & Test +)',
          detail: `${exp.fp} of ${exp.healthy} healthy people falsely flagged positive`,
          count: exp.fp,
        },
        tn: {
          cohort: 'tn',
          label: 'True Negative (Healthy & Test −)',
          detail: `${exp.tn} of ${exp.healthy} healthy people correctly cleared`,
          count: exp.tn,
        },
      };
      this.onInspect(map[cohort]);
    };

    this.canvas.addEventListener('pointermove', (e) => {
      emitInspect(pickAt(e.clientX, e.clientY));
    });

    this.canvas.addEventListener('pointerleave', () => {
      emitInspect(null);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      const c = pickAt(e.clientX, e.clientY);
      emitInspect(c);
    });
  }

  public setTitleDemo(active: boolean): void {
    this.titleDemoMode = active;
    if (active) {
      this.zoomProgress = 0;
      this.zoomTarget = 0;
      this.confirmPhase = 'none';
      this.applyDemoDistribution();
    }
  }

  private applyDemoDistribution(): void {
    // Classic 1-in-500 showcase on the live title backdrop (2 TP, 10 FP, 988 TN)
    for (let i = 0; i < TOTAL; i++) {
      let cohort: CohortType = 'tn';
      if (i < 2) cohort = 'tp';
      else if (i < 12) cohort = 'fp';
      this.slots[i].cohort = cohort;
      this.slots[i].confirmCleared = false;
    }
  }

  public setCase(c: CaseDefinition): void {
    this.activeCase = c;
    this.titleDemoMode = false;
    this.treeComplete = false;
    this.revealedCounts = {};
    this.highlight = 'all';
    this.zoomProgress = 0;
    this.zoomTarget = 0;
    this.confirmPhase = 'none';
    this.confirmTimer = 0;
    this.confirmCallback = null;
    this.scanLinePos = -1;
    this.outbreakUrgency = c.outbreakSeconds ? 0.45 : 0;
    this.rebuildSlots();
  }

  public setPreviewValues(vals: Partial<TreeValues>, complete: boolean): void {
    this.revealedCounts = { ...vals };
    this.treeComplete = complete;
    this.rebuildSlots();
  }

  public setHighlight(group: HighlightGroup): void {
    this.highlight = group;
  }

  public setOutbreakUrgency(level: number): void {
    this.outbreakUrgency = Math.max(0, Math.min(1, level));
  }

  public triggerScanWave(): void {
    this.scanLinePos = 0;
  }

  public startConfirmatoryAnimation(onComplete: () => void): void {
    this.confirmPhase = 'zooming';
    this.confirmTimer = 0;
    this.zoomTarget = 1;
    this.scanLinePos = 0;
    this.confirmCallback = onComplete;

    // Mark which false positives will be cleared by the 2nd confirmatory test
    if (this.activeCase) {
      const fpSlots = this.slots.filter((s) => s.cohort === 'fp');
      const spec = this.activeCase.confirmSpecificityPct / 100;
      const remainingFp = Math.max(0, Math.round(fpSlots.length * (1 - spec)));
      fpSlots.forEach((slot, idx) => {
        slot.confirmCleared = idx >= remainingFp;
      });
    }
  }

  private rebuildSlots(): void {
    if (!this.activeCase) return;

    const tp = Math.max(0, Math.min(TOTAL, Math.round(this.revealedCounts.tp ?? 0)));
    const fn = Math.max(0, Math.min(TOTAL - tp, Math.round(this.revealedCounts.fn ?? 0)));
    const fp = Math.max(0, Math.min(TOTAL - tp - fn, Math.round(this.revealedCounts.fp ?? 0)));
    const tn = Math.max(0, Math.min(TOTAL - tp - fn - fp, Math.round(this.revealedCounts.tn ?? 0)));

    // If leaf counts aren't filled yet, still preview Sick vs Healthy if entered
    const hasLeaf = tp + fn + fp + tn > 0;
    const sickOnly = !hasLeaf ? Math.max(0, Math.min(TOTAL, Math.round(this.revealedCounts.sick ?? 0))) : 0;
    const healthyOnly = !hasLeaf ? Math.max(0, Math.min(TOTAL - sickOnly, Math.round(this.revealedCounts.healthy ?? 0))) : 0;

    for (let i = 0; i < TOTAL; i++) {
      let cohort: CohortType = 'pending';
      if (hasLeaf) {
        // Place TP and FP right next to each other in top rows for instant visual ratio comparison!
        if (i < tp) cohort = 'tp';
        else if (i < tp + fp) cohort = 'fp';
        else if (i < tp + fp + fn) cohort = 'fn';
        else if (i < tp + fp + fn + tn) cohort = 'tn';
        else cohort = 'pending';
      } else if (sickOnly > 0 || healthyOnly > 0) {
        if (i < sickOnly) cohort = 'fn'; // Coral sick preview
        else if (i < sickOnly + healthyOnly) cohort = 'tn'; // Slate healthy preview
        else cohort = 'pending';
      }
      this.slots[i].cohort = cohort;
      this.slots[i].confirmCleared = false;
    }
  }

  public step(dt: number): void {
    this.elapsed += dt;

    if (this.scanLinePos >= 0) {
      this.scanLinePos += dt * 1.45;
      if (this.scanLinePos > 1.15) {
        this.scanLinePos = -1;
      }
    }

    if (this.outbreakUrgency > 0) {
      const speed = 0.7 + this.outbreakUrgency * 0.9;
      this.pulseRing = (this.pulseRing + dt * speed) % 1;
    }

    if (this.confirmPhase === 'zooming') {
      this.confirmTimer += dt;
      this.zoomProgress = Math.min(1, this.zoomProgress + dt * 2.1);
      if (this.zoomProgress >= 1) {
        this.confirmPhase = 'scanning';
        this.confirmTimer = 0;
        this.scanLinePos = 0;
      }
    } else if (this.confirmPhase === 'scanning') {
      this.confirmTimer += dt;
      if (this.confirmTimer >= 0.85) {
        this.confirmPhase = 'done';
        const cb = this.confirmCallback;
        this.confirmCallback = null;
        if (cb) cb();
      }
    } else {
      this.zoomProgress += (this.zoomTarget - this.zoomProgress) * Math.min(1, dt * 8);
    }
  }

  private getGridLayout() {
    const padX = 14;
    const padY = 14;
    const availW = Math.max(100, this.width - padX * 2);
    const availH = Math.max(100, this.height - padY * 2);
    const cellW = availW / COLS;
    const cellH = availH / ROWS;
    return {
      offsetX: padX,
      offsetY: padY,
      cellW,
      cellH,
    };
  }

  private isCohortHighlighted(cohort: CohortType): boolean {
    if (this.hoveredCohort && this.hoveredCohort !== 'pending') {
      return cohort === this.hoveredCohort;
    }
    switch (this.highlight) {
      case 'all':
        return true;
      case 'sick':
        return cohort === 'tp' || cohort === 'fn';
      case 'healthy':
        return cohort === 'fp' || cohort === 'tn';
      case 'positives':
        return cohort === 'tp' || cohort === 'fp';
      default:
        return cohort === this.highlight;
    }
  }

  public render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Clean clinical background
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle diagnostic coordinate grid lines
    ctx.strokeStyle = 'rgba(15, 41, 55, 0.045)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let x = step; x < this.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = step; y < this.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Emergency Outbreak soft radar warning pulse
    if (this.outbreakUrgency > 0 && !this.titleDemoMode) {
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const maxR = Math.hypot(cx, cy);
      const r = this.pulseRing * maxR;
      const alpha = (1 - this.pulseRing) * (0.14 + this.outbreakUrgency * 0.14);
      const grad = ctx.createRadialGradient(cx, cy, Math.max(1, r - 34), cx, cy, r + 6);
      grad.addColorStop(0, 'rgba(244, 63, 94, 0)');
      grad.addColorStop(0.7, `rgba(244, 63, 94, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    if (this.zoomProgress < 0.99) {
      ctx.save();
      if (this.zoomProgress > 0.01) {
        ctx.globalAlpha = Math.max(0, 1 - this.zoomProgress * 1.4);
      }
      this.renderFullMatrix(ctx);
      ctx.restore();
    }

    if (this.zoomProgress > 0.05) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.zoomProgress * 1.25);
      this.renderPositiveCohortZoom(ctx);
      ctx.restore();
    }

    // Diagnostic scanline sweep
    if (this.scanLinePos >= 0 && this.scanLinePos <= 1.05) {
      const sy = this.scanLinePos * this.height;
      const grad = ctx.createLinearGradient(0, sy - 24, 0, sy + 6);
      grad.addColorStop(0, 'rgba(13, 148, 136, 0)');
      grad.addColorStop(0.8, 'rgba(13, 148, 136, 0.28)');
      grad.addColorStop(1, 'rgba(13, 148, 136, 0.75)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, sy - 24, this.width, 30);
    }

    ctx.restore();
  }

  private renderFullMatrix(ctx: CanvasRenderingContext2D): void {
    const { offsetX, offsetY, cellW, cellH } = this.getGridLayout();
    const iconSize = Math.min(cellW, cellH) * 0.76;

    for (let i = 0; i < TOTAL; i++) {
      const slot = this.slots[i];
      const cx = offsetX + (slot.col + 0.5) * cellW;
      const cy = offsetY + (slot.row + 0.5) * cellH;

      let alpha = 1;
      let scale = 1;

      if (this.titleDemoMode) {
        const wave = Math.sin(this.elapsed * 2.2 - slot.col * 0.16 - slot.row * 0.14);
        scale = 0.92 + wave * 0.08;
        if (slot.cohort === 'tp' || slot.cohort === 'fp') {
          scale = 1.15 + Math.sin(this.elapsed * 4.0) * 0.08;
        }
      } else {
        const active = this.isCohortHighlighted(slot.cohort);
        alpha = active ? 1 : 0.16;
        if (active && (this.highlight !== 'all' || this.hoveredCohort)) {
          scale = 1.14;
        }
      }

      this.drawPersonIcon(ctx, cx, cy, iconSize * scale, slot.cohort, alpha, false);
    }
  }

  private renderPositiveCohortZoom(ctx: CanvasRenderingContext2D): void {
    if (!this.activeCase) return;
    const positives = this.slots.filter((s) => s.cohort === 'tp' || s.cohort === 'fp');
    const count = positives.length;
    if (count === 0) return;

    // Header badge inside canvas for zoomed confirmatory cohort
    const topBand = 38;
    ctx.fillStyle = 'rgba(15, 41, 55, 0.9)';
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.textAlign = 'left';
    const tpCount = positives.filter((p) => p.cohort === 'tp').length;
    const fpCount = positives.length - tpCount;
    const label = this.confirmPhase === 'done'
      ? `CONFIRMATORY RESULT: ${tpCount} True Positives locked in • False Positives cleared`
      : `ZOOMED POSITIVE COHORT (${count} people: ${tpCount} Sick + ${fpCount} Healthy False Positives)`;
    ctx.fillText(label, 16, 24);

    const padX = 20;
    const padY = topBand + 8;
    const availW = Math.max(120, this.width - padX * 2);
    const availH = Math.max(100, this.height - padY - 16);

    // Choose tidy grid dimensions for the positive cohort
    const aspect = availW / availH;
    let cols = Math.max(2, Math.ceil(Math.sqrt(count * aspect)));
    let rows = Math.max(1, Math.ceil(count / cols));
    while ((cols - 1) * rows >= count && cols > 2) cols--;

    const cellW = availW / cols;
    const cellH = availH / rows;
    const iconSize = Math.min(cellW, cellH, 54) * 0.72;

    positives.forEach((slot, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const cx = padX + (c + 0.5) * cellW;
      const cy = padY + (r + 0.5) * cellH;

      const cleared = this.confirmPhase === 'done' && slot.confirmCleared;
      const scanningCleared =
        this.confirmPhase === 'scanning' &&
        slot.confirmCleared &&
        this.scanLinePos * this.height > cy;

      const isCleared = cleared || scanningCleared;
      const alpha = isCleared ? 0.28 : 1;
      const pop = !isCleared && this.confirmPhase === 'done' && slot.cohort === 'tp'
        ? 1.12 + Math.sin(this.elapsed * 5) * 0.04
        : 1;

      this.drawPersonIcon(ctx, cx, cy, iconSize * pop, slot.cohort, alpha, isCleared);

      // Draw crisp checkmark/cleared ring on eliminated false positives
      if (isCleared && iconSize >= 14) {
        ctx.save();
        ctx.strokeStyle = '#0d9488';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - iconSize * 0.25, cy);
        ctx.lineTo(cx - iconSize * 0.05, cy + iconSize * 0.22);
        ctx.lineTo(cx + iconSize * 0.28, cy - iconSize * 0.22);
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  private drawPersonIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    cohort: CohortType,
    alpha: number,
    cleared: boolean,
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;

    const hasPositiveRing = !cleared && (cohort === 'tp' || cohort === 'fp');
    let fill = COLORS.pending;
    if (cleared) {
      fill = COLORS.clearedFill;
    } else if (cohort === 'tp') {
      fill = COLORS.tpFill;
    } else if (cohort === 'fn') {
      fill = COLORS.fnFill;
    } else if (cohort === 'fp') {
      fill = COLORS.fpFill;
    } else if (cohort === 'tn') {
      fill = COLORS.tnFill;
    }

    // Positive test amber halo/ring
    if (hasPositiveRing) {
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.58, 0, Math.PI * 2);
      ctx.fillStyle = cohort === 'tp' ? 'rgba(245, 158, 11, 0.22)' : 'rgba(245, 158, 11, 0.16)';
      ctx.fill();
      ctx.strokeStyle = COLORS.tpRing;
      ctx.lineWidth = Math.max(1.2, size * 0.13);
      ctx.stroke();
    }

    // Crisp minimalist person silhouette (head + shoulders)
    const headR = Math.max(1.4, size * 0.2);
    const headY = cy - size * 0.2;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx, headY, headR, 0, Math.PI * 2);
    ctx.fill();

    // Rounded shoulders / torso capsule
    const bodyW = Math.max(2.6, size * 0.46);
    const bodyH = Math.max(2.6, size * 0.36);
    const bodyTop = cy + size * 0.03;
    ctx.beginPath();
    ctx.roundRect(cx - bodyW * 0.5, bodyTop, bodyW, bodyH, [bodyW * 0.45, bodyW * 0.45, 2, 2]);
    ctx.fill();

    // Subtle dashed ring on False Negatives when highlighted or large
    if (!cleared && cohort === 'fn' && size >= 8) {
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.54, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  public dispose(): void {
    this.resizeObserver?.disconnect();
  }
}
