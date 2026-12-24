import type {
  CaseDefinition,
  CasePhase,
  DataPoint,
  FloatingCallout,
  LineEval,
  OLSResult,
  PulseWave,
} from './types';
import { formatNumber } from './math';

export interface PlotRect {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

export interface MainRenderParams {
  time: number;
  caseDef: CaseDefinition;
  activePoints: DataPoint[];
  outlierPoint: DataPoint | null;
  outlierActive: boolean;
  outlierQuarantined: boolean;
  phase: CasePhase;
  yLeft: number;
  yRight: number;
  slope: number;
  intercept: number;
  ols: OLSResult;
  evalRes: LineEval;
  showSquares: boolean;
  hoverHandle: 'left' | 'right' | 'line' | 'outlier' | null;
  dragTarget: 'left' | 'right' | 'line' | 'outlier' | null;
  optimalHoldProgress: number; // 0..1
  pulseWave: PulseWave;
  callouts: FloatingCallout[];
  droughtHoverY: number | null;
  droughtEstimateY: number | null;
  droughtRevealed: boolean;
  isTitleDemo: boolean;
}

export function getMainPlotRect(width: number, height: number): PlotRect {
  const padLeft = width < 520 ? 48 : 62;
  const padRight = width < 520 ? 22 : 30;
  const padTop = width < 520 ? 22 : 28;
  const padBottom = width < 520 ? 38 : 48;
  const w = Math.max(80, width - padLeft - padRight);
  const h = Math.max(80, height - padTop - padBottom);
  return {
    left: padLeft,
    top: padTop,
    width: w,
    height: h,
    right: padLeft + w,
    bottom: padTop + h,
  };
}

export function dataToPixel(
  x: number,
  y: number,
  xRange: [number, number],
  yRange: [number, number],
  rect: PlotRect,
): { px: number; py: number } {
  const tx = (x - xRange[0]) / (xRange[1] - xRange[0]);
  const ty = (y - yRange[0]) / (yRange[1] - yRange[0]);
  return {
    px: rect.left + tx * rect.width,
    py: rect.bottom - ty * rect.height,
  };
}

export function pixelToData(
  px: number,
  py: number,
  xRange: [number, number],
  yRange: [number, number],
  rect: PlotRect,
): { x: number; y: number } {
  const tx = (px - rect.left) / rect.width;
  const ty = (rect.bottom - py) / rect.height;
  return {
    x: xRange[0] + tx * (xRange[1] - xRange[0]),
    y: yRange[0] + ty * (yRange[1] - yRange[0]),
  };
}

function niceTicks(min: number, max: number, count: number): number[] {
  const span = max - min;
  if (span <= 0) return [min];
  const rawStep = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  let step = mag;
  if (norm > 5) step = 10 * mag;
  else if (norm > 2) step = 5 * mag;
  else if (norm > 1) step = 2 * mag;

  const first = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = first; v <= max + step * 0.001; v += step) {
    ticks.push(Math.round(v * 1e6) / 1e6);
  }
  return ticks;
}

export function renderMainScatterplot(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  p: MainRenderParams,
): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Console backdrop gradient
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    20,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78,
  );
  bgGrad.addColorStop(0, '#0f1d33');
  bgGrad.addColorStop(1, '#070e1a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const rect = getMainPlotRect(width, height);
  const [xMin, xMax] = p.caseDef.xRange;
  const [yMin, yMax] = p.caseDef.yRange;

  // Inner plot background
  ctx.fillStyle = 'rgba(7, 15, 28, 0.72)';
  ctx.fillRect(rect.left, rect.top, rect.width, rect.height);

  // Subtle radar sweep band
  const sweepX = rect.left + ((p.time * 0.14) % 1) * rect.width;
  const sweepGrad = ctx.createLinearGradient(sweepX - 70, 0, sweepX + 12, 0);
  sweepGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
  sweepGrad.addColorStop(0.85, 'rgba(34, 211, 238, 0.045)');
  sweepGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = sweepGrad;
  ctx.fillRect(rect.left, rect.top, rect.width, rect.height);

  // Gridlines & ticks
  const xTicks = niceTicks(xMin, xMax, width < 520 ? 4 : 6);
  const yTicks = niceTicks(yMin, yMax, height < 320 ? 4 : 5);

  const pulseBoost = p.pulseWave.active
    ? Math.sin(p.pulseWave.progress * Math.PI) * 0.45
    : 0;

  ctx.lineWidth = 1;
  ctx.font = `11px "Space Mono", monospace`;

  for (const xt of xTicks) {
    const { px } = dataToPixel(xt, yMin, p.caseDef.xRange, p.caseDef.yRange, rect);
    ctx.strokeStyle =
      pulseBoost > 0
        ? `rgba(16, 185, 129, ${0.18 + pulseBoost * 0.4})`
        : 'rgba(56, 189, 248, 0.12)';
    ctx.beginPath();
    ctx.moveTo(px, rect.top);
    ctx.lineTo(px, rect.bottom);
    ctx.stroke();

    ctx.fillStyle = '#7ea3c4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(formatNumber(xt, xt % 1 === 0 ? 0 : 1), px, rect.bottom + 6);
  }

  for (const yt of yTicks) {
    const { py } = dataToPixel(xMin, yt, p.caseDef.xRange, p.caseDef.yRange, rect);
    ctx.strokeStyle =
      pulseBoost > 0
        ? `rgba(16, 185, 129, ${0.18 + pulseBoost * 0.4})`
        : 'rgba(56, 189, 248, 0.12)';
    ctx.beginPath();
    ctx.moveTo(rect.left, py);
    ctx.lineTo(rect.right, py);
    ctx.stroke();

    ctx.fillStyle = '#7ea3c4';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatNumber(yt, yt % 1 === 0 ? 0 : 1), rect.left - 8, py);
  }

  // Extrapolation hazard strip on right edge when in extrapolation_check
  if (p.phase === 'extrapolation_check' && p.caseDef.extrapolation) {
    const hazardW = Math.min(rect.width * 0.24, 140);
    const hx = rect.right - hazardW;
    ctx.save();
    ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
    ctx.fillRect(hx, rect.top, hazardW, rect.height);
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hx, rect.top);
    ctx.lineTo(hx, rect.bottom);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#fda4af';
    ctx.font = `700 11px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('EXTRAPOLATION', hx + hazardW / 2, rect.top + 10);
    ctx.fillText('HAZARD ZONE', hx + hazardW / 2, rect.top + 24);
    ctx.font = `11px "Space Mono", monospace`;
    ctx.fillStyle = '#fb7185';
    ctx.fillText(`x = ${p.caseDef.extrapolation.queryX} >>`, hx + hazardW / 2, rect.top + 44);
    ctx.restore();
  }

  // Plot border frame
  ctx.strokeStyle =
    pulseBoost > 0
      ? `rgba(52, 211, 153, ${0.6 + pulseBoost * 0.4})`
      : 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(rect.left, rect.top, rect.width, rect.height);

  // Axis labels
  ctx.fillStyle = '#a8c7e0';
  ctx.font = `700 12px "Chakra Petch", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    `${p.caseDef.xLabel.toUpperCase()} (${p.caseDef.xUnit})`,
    rect.left + rect.width / 2,
    height - 4,
  );

  ctx.save();
  ctx.translate(14, rect.top + rect.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(`${p.caseDef.yLabel.toUpperCase()} (${p.caseDef.yUnit})`, 0, 0);
  ctx.restore();

  // Clip interior for squares, lines, pulse, and points
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.left + 1, rect.top + 1, rect.width - 2, rect.height - 2);
  ctx.clip();

  // Energetic Green Graph Pulse Wave!
  if (p.pulseWave.active) {
    const cx = rect.left + p.pulseWave.originXNorm * rect.width;
    const cy = rect.top + p.pulseWave.originYNorm * rect.height;
    const maxR = Math.hypot(rect.width, rect.height);
    const radius = p.pulseWave.progress * maxR;
    const alpha = Math.max(0, 1 - p.pulseWave.progress);

    const waveGrad = ctx.createRadialGradient(
      cx,
      cy,
      Math.max(0, radius - 65),
      cx,
      cy,
      Math.max(1, radius),
    );
    waveGrad.addColorStop(0, 'rgba(16, 185, 129, 0)');
    waveGrad.addColorStop(0.75, `rgba(16, 185, 129, ${alpha * 0.34})`);
    waveGrad.addColorStop(1, `rgba(110, 231, 183, ${alpha * 0.72})`);

    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(110, 231, 183, ${alpha * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Glowing Squared-Residual Boxes
  if (p.showSquares) {
    const isOpt = p.evalRes.isOptimal;
    const fitNorm = p.evalRes.fitPct / 100;

    for (let i = 0; i < p.evalRes.residuals.length; i++) {
      const res = p.evalRes.residuals[i];
      const ptPx = dataToPixel(res.x, res.y, p.caseDef.xRange, p.caseDef.yRange, rect);
      const predPx = dataToPixel(res.x, res.yHat, p.caseDef.xRange, p.caseDef.yRange, rect);
      const dyPx = ptPx.py - predPx.py;
      const side = Math.abs(dyPx);
      if (side < 1.5) continue;

      // Orient box to the right unless near right edge, so boxes stay inside plot
      const drawLeft = ptPx.px + side > rect.right - 6;
      const boxX = drawLeft ? ptPx.px - side : ptPx.px;
      const boxY = Math.min(ptPx.py, predPx.py);

      // Color shifts from amber (large error) -> cyan (close) -> emerald (optimal)
      let fillStyle: string;
      let strokeStyle: string;
      if (res.isOutlier) {
        fillStyle = 'rgba(244, 63, 94, 0.22)';
        strokeStyle = 'rgba(251, 113, 133, 0.85)';
      } else if (isOpt || p.pulseWave.active) {
        fillStyle = 'rgba(16, 185, 129, 0.20)';
        strokeStyle = 'rgba(52, 211, 153, 0.85)';
      } else if (fitNorm > 0.82) {
        fillStyle = 'rgba(34, 211, 238, 0.16)';
        strokeStyle = 'rgba(56, 189, 248, 0.72)';
      } else {
        fillStyle = 'rgba(245, 158, 11, 0.16)';
        strokeStyle = 'rgba(251, 191, 36, 0.72)';
      }

      ctx.fillStyle = fillStyle;
      ctx.fillRect(boxX, boxY, side, side);

      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(boxX, boxY, side, side);

      // Crisp vertical residual stem
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(ptPx.px, ptPx.py);
      ctx.lineTo(predPx.px, predPx.py);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // In Outlier Lab, show ghost OLS line reacting live to the outlier!
  if (p.phase === 'outlier_lab') {
    const olsLeft = dataToPixel(
      xMin,
      p.ols.slope * xMin + p.ols.intercept,
      p.caseDef.xRange,
      p.caseDef.yRange,
      rect,
    );
    const olsRight = dataToPixel(
      xMax,
      p.ols.slope * xMax + p.ols.intercept,
      p.caseDef.xRange,
      p.caseDef.yRange,
      rect,
    );
    ctx.save();
    ctx.strokeStyle = p.outlierActive
      ? 'rgba(244, 63, 94, 0.85)'
      : 'rgba(16, 185, 129, 0.9)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(olsLeft.px, olsLeft.py);
    ctx.lineTo(olsRight.px, olsRight.py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Data Drought vertical target scanline & interactive crosshair
  if (p.phase === 'data_drought' && p.caseDef.dataDrought) {
    const dx = p.caseDef.dataDrought.x;
    const { px: droughtPx } = dataToPixel(
      dx,
      yMin,
      p.caseDef.xRange,
      p.caseDef.yRange,
      rect,
    );

    const pulse = 0.65 + 0.35 * Math.sin(p.time * 6);
    ctx.save();
    ctx.fillStyle = `rgba(245, 158, 11, ${0.08 + pulse * 0.06})`;
    ctx.fillRect(droughtPx - 16, rect.top, 32, rect.height);

    ctx.strokeStyle = `rgba(251, 191, 36, ${0.7 + pulse * 0.3})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(droughtPx, rect.top);
    ctx.lineTo(droughtPx, rect.bottom);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top badge
    ctx.fillStyle = '#fef3c7';
    ctx.font = `700 11px "Space Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`DROPOUT x=${formatNumber(dx, 2)}`, droughtPx, rect.top + 8);

    // Live hover preview
    if (p.droughtHoverY !== null && !p.droughtRevealed) {
      const hp = dataToPixel(
        dx,
        p.droughtHoverY,
        p.caseDef.xRange,
        p.caseDef.yRange,
        rect,
      );
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rect.left, hp.py);
      ctx.lineTo(rect.right, hp.py);
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(droughtPx, hp.py, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(droughtPx, hp.py, 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Revealed estimate vs true point
    if (p.droughtRevealed && p.droughtEstimateY !== null) {
      const estPx = dataToPixel(
        dx,
        p.droughtEstimateY,
        p.caseDef.xRange,
        p.caseDef.yRange,
        rect,
      );
      const truePx = dataToPixel(
        dx,
        p.caseDef.dataDrought.trueY,
        p.caseDef.xRange,
        p.caseDef.yRange,
        rect,
      );

      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(estPx.px, estPx.py);
      ctx.lineTo(truePx.px, truePx.py);
      ctx.stroke();

      // Player estimate marker
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(estPx.px, estPx.py, 6, 0, Math.PI * 2);
      ctx.fill();

      // True recovered point
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(truePx.px, truePx.py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d1fae5';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Player Trend Line (drawn in all phases except outlier_lab where ghost OLS leads)
  if (p.phase !== 'outlier_lab') {
    const pLeft = dataToPixel(xMin, p.yLeft, p.caseDef.xRange, p.caseDef.yRange, rect);
    const pRight = dataToPixel(xMax, p.yRight, p.caseDef.xRange, p.caseDef.yRange, rect);

    const lineColor =
      p.evalRes.isOptimal || p.phase !== 'fit_line' ? '#10b981' : '#22d3ee';
    const glowColor =
      p.evalRes.isOptimal || p.phase !== 'fit_line'
        ? 'rgba(16, 185, 129, 0.55)'
        : 'rgba(34, 211, 238, 0.45)';

    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = p.evalRes.isOptimal ? 18 : 12;
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = p.dragTarget === 'line' || p.hoverHandle === 'line' ? 4 : 3;
    ctx.beginPath();
    ctx.moveTo(pLeft.px, pLeft.py);
    ctx.lineTo(pRight.px, pRight.py);
    ctx.stroke();
    ctx.restore();
  }

  // Data Points
  for (const pt of p.activePoints) {
    const { px, py } = dataToPixel(pt.x, pt.y, p.caseDef.xRange, p.caseDef.yRange, rect);
    const isOutlier = Boolean(pt.isOutlier);

    if (isOutlier) {
      const pulse = 1 + 0.25 * Math.sin(p.time * 5.5);
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 14 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f43f5e';
      ctx.shadowColor = 'rgba(244, 63, 94, 0.85)';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffe4e6';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fda4af';
      ctx.font = `700 10px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('DRAG OUTLIER', px - 12, py - 10);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = p.pulseWave.active ? '#6ee7b7' : '#e0f2fe';
      ctx.shadowColor = p.pulseWave.active
        ? 'rgba(16, 185, 129, 0.9)'
        : 'rgba(56, 189, 248, 0.75)';
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(px, py, 5.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = p.pulseWave.active ? '#059669' : '#0284c7';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Quarantined or toggled-off outlier ghost marker
  if (p.outlierPoint && !p.outlierActive) {
    const { px, py } = dataToPixel(
      p.outlierPoint.x,
      p.outlierPoint.y,
      p.caseDef.xRange,
      p.caseDef.yRange,
      rect,
    );
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // X cross
    ctx.beginPath();
    ctx.moveTo(px - 5, py - 5);
    ctx.lineTo(px + 5, py + 5);
    ctx.moveTo(px + 5, py - 5);
    ctx.lineTo(px - 5, py + 5);
    ctx.stroke();

    ctx.fillStyle = 'rgba(253, 164, 175, 0.7)';
    ctx.font = `700 10px "Space Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      p.outlierQuarantined ? 'QUARANTINED' : 'EXCLUDED',
      px - 12,
      py - 6,
    );
    ctx.restore();
  }

  ctx.restore(); // End clip

  // Interactive Drag Handles (drawn outside clip so they never get cut off at edges!)
  if (p.phase === 'fit_line' && !p.isTitleDemo) {
    const pLeft = dataToPixel(xMin, p.yLeft, p.caseDef.xRange, p.caseDef.yRange, rect);
    const pRight = dataToPixel(xMax, p.yRight, p.caseDef.xRange, p.caseDef.yRange, rect);

    drawHandle(
      ctx,
      pLeft.px,
      pLeft.py,
      'A',
      p.dragTarget === 'left',
      p.hoverHandle === 'left',
      p.evalRes.isOptimal,
      p.optimalHoldProgress,
    );
    drawHandle(
      ctx,
      pRight.px,
      pRight.py,
      'B',
      p.dragTarget === 'right',
      p.hoverHandle === 'right',
      p.evalRes.isOptimal,
      p.optimalHoldProgress,
    );
  }

  // Floating Callouts
  for (const c of p.callouts) {
    const t = c.age / c.duration;
    const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.5) / 0.5);
    const cx = rect.left + c.xNorm * rect.width;
    const cy = rect.top + c.yNorm * rect.height - t * 34;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 16px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, cx, cy);
    if (c.subtext) {
      ctx.font = `700 11px "Space Mono", monospace`;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(c.subtext, cx, cy + 18);
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawHandle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  dragging: boolean,
  hovered: boolean,
  optimal: boolean,
  holdProgress: number,
): void {
  const r = dragging ? 15 : hovered ? 14 : 12;
  const stroke = optimal ? '#34d399' : '#38bdf8';
  const fill = dragging ? (optimal ? '#10b981' : '#0ea5e9') : '#0c1b30';

  ctx.save();
  // Outer halo
  ctx.beginPath();
  ctx.arc(x, y, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = optimal
    ? 'rgba(16, 185, 129, 0.22)'
    : 'rgba(56, 189, 248, 0.18)';
  ctx.fill();

  // Optimal lock ring progress
  if (optimal && holdProgress > 0) {
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      x,
      y,
      r + 6,
      -Math.PI / 2,
      -Math.PI / 2 + holdProgress * Math.PI * 2,
    );
    ctx.stroke();
  }

  // Handle body
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  // Handle label
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 11px "Space Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 0.5);
  ctx.restore();
}

export function renderResidualPlot(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  caseDef: CaseDefinition,
  evalRes: LineEval,
  highlightPhase: boolean,
): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = '#070f1c';
  ctx.fillRect(0, 0, width, height);

  const padL = 34;
  const padR = 14;
  const padT = 16;
  const padB = 20;
  const w = Math.max(40, width - padL - padR);
  const h = Math.max(40, height - padT - padB);
  const midY = padT + h / 2;

  // Compute dynamic symmetric scale for residuals
  let maxAbs = 0;
  for (const res of evalRes.residuals) {
    maxAbs = Math.max(maxAbs, Math.abs(res.r));
  }
  const ySpan = Math.max(maxAbs * 1.28, (caseDef.yRange[1] - caseDef.yRange[0]) * 0.08);

  // Subtle horizontal guide lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT + h * 0.25);
  ctx.lineTo(padL + w, padT + h * 0.25);
  ctx.moveTo(padL, padT + h * 0.75);
  ctx.lineTo(padL + w, padT + h * 0.75);
  ctx.stroke();

  // Zero line (e = 0)
  ctx.strokeStyle = highlightPhase ? '#34d399' : 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(padL, midY);
  ctx.lineTo(padL + w, midY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Y labels
  ctx.fillStyle = '#64748b';
  ctx.font = `10px "Space Mono", monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('0', padL - 6, midY);
  ctx.fillText(`+${formatNumber(ySpan, 1)}`, padL - 6, padT + 4);
  ctx.fillText(`-${formatNumber(ySpan, 1)}`, padL - 6, padT + h - 4);

  // Plot residual stems & dots
  const [xMin, xMax] = caseDef.xRange;
  for (const res of evalRes.residuals) {
    const tx = (res.x - xMin) / (xMax - xMin);
    const px = padL + tx * w;
    const py = midY - (res.r / ySpan) * (h / 2);

    const color = res.isOutlier
      ? '#f43f5e'
      : res.r >= 0
        ? '#38bdf8'
        : '#f59e0b';

    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, midY);
    ctx.lineTo(px, py);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, res.isOutlier ? 5 : 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Border
  ctx.strokeStyle = highlightPhase
    ? 'rgba(52, 211, 153, 0.65)'
    : 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(padL, padT, w, h);

  // Bottom caption
  ctx.fillStyle = '#7ea3c4';
  ctx.font = `10px "Space Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`x vs. residual (y − ŷ)`, padL + w / 2, height - 3);

  ctx.restore();
}
