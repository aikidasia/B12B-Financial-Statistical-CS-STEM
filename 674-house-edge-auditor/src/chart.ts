import { computeTrueEv, formatMoney, getActiveOutcomes } from './cases';
import type { AuditCaseDef, CaseAuditState } from './types';

/**
 * Renders the live 1,000-Trial Monte Carlo Convergence Curve.
 * Plots running average profit per trial against the player's predicted EV
 * dashed horizontal line (and for the Rigged Spinner, shows the Trial 500
 * Hidden Weight Shift divider + Phase 2 post-shift convergence curve).
 */
export class ConvergenceChartRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 460;
  private height = 220;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D context for convergence chart');
    this.ctx = ctx;
    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width || 460));
    const h = Math.max(170, Math.floor(rect.height || 220));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public render(def: AuditCaseDef, audit: CaseAuditState): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    const padLeft = 56;
    const padRight = 16;
    const padTop = 26;
    const padBottom = 28;
    const plotW = Math.max(40, w - padLeft - padRight);
    const plotH = Math.max(40, h - padTop - padBottom);

    // Dark navy actuarial blueprint surface
    ctx.fillStyle = '#12182d';
    ctx.fillRect(0, 0, w, h);

    // Determine sensible Y bounds
    const trueEv1 = computeTrueEv(getActiveOutcomes(def, 1));
    const trueEv2 = def.shiftedOutcomes ? computeTrueEv(def.shiftedOutcomes) : trueEv1;

    let minY = Math.min(0, trueEv1, trueEv2);
    let maxY = Math.max(0, trueEv1, trueEv2);

    // Include default breathing room per case scale
    const baseSpan = Math.max(2.5, Math.abs(trueEv1) * 1.4, Math.abs(trueEv2) * 1.4);
    minY -= baseSpan * 0.65;
    maxY += baseSpan * 0.65;

    // Expand gently for observed curve points (clamped so early huge jackpot spikes don't crush the EV lines)
    const clampBound = Math.max(baseSpan * 3.5, Math.abs(trueEv1) * 4 + 8);
    for (let i = 0; i < audit.avgHistory.length; i++) {
      const v = Math.max(-clampBound, Math.min(clampBound, audit.avgHistory[i]));
      if (v < minY) minY = v;
      if (v > maxY) maxY = v;
    }
    for (let i = 0; i < audit.phase2AvgHistory.length; i++) {
      const v = Math.max(-clampBound, Math.min(clampBound, audit.phase2AvgHistory[i]));
      if (v < minY) minY = v;
      if (v > maxY) maxY = v;
    }

    const span = Math.max(1, maxY - minY);
    minY -= span * 0.08;
    maxY += span * 0.08;

    const xForTrial = (trial: number): number =>
      padLeft + (Math.min(audit.maxTrials, Math.max(0, trial)) / audit.maxTrials) * plotW;

    const yForVal = (val: number): number => {
      const clamped = Math.max(minY, Math.min(maxY, val));
      const norm = (clamped - minY) / (maxY - minY);
      return padTop + (1 - norm) * plotH;
    };

    // Grid lines (horizontal)
    const yTicks = 4;
    ctx.font = '700 10px "SpaceMono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= yTicks; i++) {
      const t = i / yTicks;
      const val = minY + (1 - t) * (maxY - minY);
      const y = padTop + t * plotH;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      ctx.fillStyle = 'rgba(253, 247, 234, 0.72)';
      ctx.fillText(formatMoney(val, false), padLeft - 6, y);
    }

    // Grid lines (vertical: 0, 250, 500, 750, 1000)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let tr = 0; tr <= audit.maxTrials; tr += 250) {
      const x = xForTrial(tr);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + plotH);
      ctx.stroke();

      ctx.fillStyle = 'rgba(253, 247, 234, 0.68)';
      ctx.fillText(`${tr}`, x, padTop + plotH + 6);
    }

    // $0.00 break-even reference line
    const zeroY = yForVal(0);
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 247, 234, 0.28)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padLeft, zeroY);
    ctx.lineTo(padLeft + plotW, zeroY);
    ctx.stroke();
    ctx.restore();

    // Trial 500 vertical marker for Rigged Spinner
    const shiftTrial = def.shiftAtTrial;
    if (shiftTrial && audit.weightShifted) {
      const sx = xForTrial(shiftTrial);
      ctx.save();
      ctx.strokeStyle = '#e63946';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, padTop);
      ctx.lineTo(sx, padTop + plotH);
      ctx.stroke();
      ctx.restore();

      const tag = 'WEIGHT SHIFT (T500)';
      ctx.font = '700 9px "SpaceMono", monospace';
      const tw = ctx.measureText(tag).width + 10;
      const bx = Math.min(padLeft + plotW - tw - 4, sx + 5);
      const by = padTop + 5;
      ctx.fillStyle = 'rgba(230, 57, 70, 0.92)';
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#fdf7ea';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, bx + 5, by + 8.5);
    }

    // Predicted EV dashed line(s)
    const pred1 = audit.predictedEvPhase1;
    if (pred1 !== null) {
      const y1 = yForVal(pred1);
      const endX = shiftTrial && audit.weightShifted ? xForTrial(shiftTrial) : padLeft + plotW;
      ctx.save();
      ctx.strokeStyle = '#ffb703';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(padLeft, y1);
      ctx.lineTo(endX, y1);
      ctx.stroke();
      ctx.restore();

      // Label
      ctx.fillStyle = '#ffb703';
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`PRED EV: ${formatMoney(pred1)}`, padLeft + 6, Math.max(padTop + 12, y1 - 4));
    }

    const pred2 = audit.predictedEvPhase2;
    if (shiftTrial && audit.weightShifted && pred2 !== null) {
      const y2 = yForVal(pred2);
      const startX = xForTrial(shiftTrial);
      ctx.save();
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(startX, y2);
      ctx.lineTo(padLeft + plotW, y2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#ff6b6b';
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`NEW EV: ${formatMoney(pred2)}`, padLeft + plotW - 6, Math.max(padTop + 12, y2 - 4));
    }

    // Plot cumulative running average curve
    if (audit.avgHistory.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#4cc9f0';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const totalPts = audit.avgHistory.length;
      const stride = Math.max(1, Math.floor(totalPts / 300));
      for (let i = 0; i < totalPts; i += stride) {
        const x = xForTrial(i + 1);
        const y = yForVal(audit.avgHistory[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      // Always include last point
      const lastX = xForTrial(totalPts);
      const lastY = yForVal(audit.avgHistory[totalPts - 1]);
      ctx.lineTo(lastX, lastY);
      ctx.stroke();

      // Glowing head dot
      ctx.beginPath();
      ctx.arc(lastX, lastY, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fdf7ea';
      ctx.strokeStyle = '#4cc9f0';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Plot Phase 2 post-shift running average curve (for Rigged Spinner after trial 500)
    if (shiftTrial && audit.phase2AvgHistory.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const pts = audit.phase2AvgHistory;
      const stride = Math.max(1, Math.floor(pts.length / 200));
      for (let i = 0; i < pts.length; i += stride) {
        const x = xForTrial(shiftTrial + i + 1);
        const y = yForVal(pts[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const lx = xForTrial(shiftTrial + pts.length);
      const ly = yForVal(pts[pts.length - 1]);
      ctx.lineTo(lx, ly);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(lx, ly, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fdf7ea';
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Plot border
    ctx.strokeStyle = 'rgba(253, 247, 234, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padLeft, padTop, plotW, plotH);

    // Top-left chart title & legend
    ctx.font = '700 10px "SpaceMono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#fdf7ea';
    ctx.fillText('LIVE CONVERGENCE CURVE (AVG PROFIT / TRIAL)', padLeft, 7);

    // Empty state prompt
    if (audit.avgHistory.length === 0) {
      ctx.fillStyle = 'rgba(253, 247, 234, 0.55)';
      ctx.font = '700 11px "SpaceMono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PRESS PLAY TO RUN 1,000-TRIAL MONTE CARLO SIM', padLeft + plotW / 2, padTop + plotH / 2);
    }
  }
}
