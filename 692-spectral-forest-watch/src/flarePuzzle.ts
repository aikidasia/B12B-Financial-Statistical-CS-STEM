import type { SolarWaveTarget } from './types';

export class FlarePuzzle {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private freqInput: HTMLInputElement;
  private ampInput: HTMLInputElement;
  private phaseInput: HTMLInputElement;
  private freqValEl: HTMLElement;
  private ampValEl: HTMLElement;
  private phaseValEl: HTMLElement;
  private lockPctEl: HTMLElement;
  private lockFillEl: HTMLElement;
  private lockBtn: HTMLButtonElement;

  private target: SolarWaveTarget = { freq: 3.0, amp: 0.75, phase: 1.6 };
  private current: SolarWaveTarget = { freq: 1.5, amp: 0.45, phase: 0.2 };
  private lockPct = 0;
  private holdLockTimer = 0;
  private solved = false;
  private onSolved: () => void;
  private onSliderMove: () => void;

  constructor(onSolved: () => void, onSliderMove: () => void) {
    this.onSolved = onSolved;
    this.onSliderMove = onSliderMove;

    this.canvas = document.getElementById('flare-canvas') as HTMLCanvasElement;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize flare canvas');
    this.ctx = ctx;

    this.freqInput = document.getElementById('slider-freq') as HTMLInputElement;
    this.ampInput = document.getElementById('slider-amp') as HTMLInputElement;
    this.phaseInput = document.getElementById('slider-phase') as HTMLInputElement;
    this.freqValEl = document.getElementById('val-freq') as HTMLElement;
    this.ampValEl = document.getElementById('val-amp') as HTMLElement;
    this.phaseValEl = document.getElementById('val-phase') as HTMLElement;
    this.lockPctEl = document.getElementById('flare-lock-pct') as HTMLElement;
    this.lockFillEl = document.getElementById('flare-lock-fill') as HTMLElement;
    this.lockBtn = document.getElementById('btn-flare-lock') as HTMLButtonElement;

    const handleInput = (): void => {
      this.current.freq = parseFloat(this.freqInput.value);
      this.current.amp = parseFloat(this.ampInput.value);
      this.current.phase = parseFloat(this.phaseInput.value);
      this.syncLabels();
      this.updateLockMetric();
      this.onSliderMove();
    };

    this.freqInput.addEventListener('input', handleInput);
    this.ampInput.addEventListener('input', handleInput);
    this.phaseInput.addEventListener('input', handleInput);
    this.lockBtn.addEventListener('click', () => {
      if (this.lockPct >= 90 && !this.solved) {
        this.completeSolve();
      }
    });
  }

  configure(target: SolarWaveTarget): void {
    this.target = { ...target };
    this.solved = false;
    this.holdLockTimer = 0;
    // Start visibly misaligned from target
    this.current = {
      freq: target.freq > 3.0 ? 1.6 : 4.2,
      amp: target.amp > 0.65 ? 0.4 : 0.9,
      phase: Number(((target.phase + 2.4) % 6.2).toFixed(1)),
    };
    this.freqInput.value = String(this.current.freq);
    this.ampInput.value = String(this.current.amp);
    this.phaseInput.value = String(this.current.phase);
    this.syncLabels();
    this.updateLockMetric();
  }

  solveImmediately(): void {
    this.current = { ...this.target };
    this.freqInput.value = String(this.current.freq);
    this.ampInput.value = String(this.current.amp);
    this.phaseInput.value = String(this.current.phase);
    this.syncLabels();
    this.updateLockMetric();
    this.completeSolve();
  }

  getLockPct(): number {
    return Math.round(this.lockPct);
  }

  private syncLabels(): void {
    this.freqValEl.textContent = this.current.freq.toFixed(1);
    this.ampValEl.textContent = this.current.amp.toFixed(2);
    this.phaseValEl.textContent = this.current.phase.toFixed(1);
  }

  private updateLockMetric(): void {
    const df = Math.abs(this.current.freq - this.target.freq) / 2.2;
    const da = Math.abs(this.current.amp - this.target.amp) / 0.55;
    let dPhase = Math.abs(this.current.phase - this.target.phase) % (Math.PI * 2);
    if (dPhase > Math.PI) dPhase = Math.PI * 2 - dPhase;
    const dp = dPhase / 2.4;

    const err = Math.sqrt(df * df * 0.45 + da * da * 0.25 + dp * dp * 0.30);
    this.lockPct = Math.max(0, Math.min(100, Math.round((1 - err) * 100)));

    this.lockPctEl.textContent = `${this.lockPct}%`;
    this.lockFillEl.style.width = `${this.lockPct}%`;
    this.lockPctEl.style.color =
      this.lockPct >= 90 ? '#34d399' : this.lockPct >= 70 ? '#22d3ee' : '#f59e0b';
    this.lockBtn.disabled = this.lockPct < 90;
  }

  private completeSolve(): void {
    if (this.solved) return;
    this.solved = true;
    this.lockPct = 100;
    this.lockPctEl.textContent = '100% LOCKED';
    this.lockFillEl.style.width = '100%';
    this.onSolved();
  }

  updateAndRender(dt: number, time: number): void {
    if (!this.solved && this.lockPct >= 95) {
      this.holdLockTimer += dt;
      if (this.holdLockTimer >= 0.35) {
        this.completeSolve();
      }
    } else {
      this.holdLockTimer = 0;
    }

    const w = this.canvas.width;
    const h = this.canvas.height;
    const midY = h / 2;
    const maxAmpPx = h * 0.37;
    const { ctx } = this;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#040b14';
    ctx.fillRect(0, 0, w, h);

    // Oscilloscope grid
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 10) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += h / 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Center axis
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const scroll = time * 2.2;

    // 1. Interference residual wave (amber/magenta)
    const residualScale = Math.max(0.03, (100 - this.lockPct) / 100);
    ctx.save();
    ctx.strokeStyle = `rgba(245, 158, 11, ${0.22 + residualScale * 0.45})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const nx = (x / w) * Math.PI * 2;
      const yT = Math.sin(nx * this.target.freq + this.target.phase + scroll) * this.target.amp;
      const yC = Math.sin(nx * this.current.freq + this.current.phase + scroll) * this.current.amp;
      const y = midY - (yT - yC) * maxAmpPx * 0.7;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // 2. Reference orbital carrier wave (emerald dashed)
    ctx.save();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const nx = (x / w) * Math.PI * 2;
      const y =
        midY -
        Math.sin(nx * this.target.freq + this.target.phase + scroll) * this.target.amp * maxAmpPx;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // 3. Player sensor wave (glowing cyan solid)
    ctx.save();
    ctx.strokeStyle = this.lockPct >= 90 ? '#6ee7b7' : '#22d3ee';
    ctx.lineWidth = 3;
    ctx.shadowColor = this.lockPct >= 90 ? '#34d399' : '#22d3ee';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const nx = (x / w) * Math.PI * 2;
      const y =
        midY -
        Math.sin(nx * this.current.freq + this.current.phase + scroll) * this.current.amp * maxAmpPx;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}
