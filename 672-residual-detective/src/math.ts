import type { DataPoint, LineEval, OLSResult } from './types';

export function computeOLS(points: DataPoint[]): OLSResult {
  const n = points.length;
  if (n < 2) {
    return {
      slope: 0,
      intercept: n === 1 ? points[0].y : 0,
      r: 0,
      r2: 0,
      minSSR: 0,
      sst: 0,
      meanX: n === 1 ? points[0].x : 0,
      meanY: n === 1 ? points[0].y : 0,
    };
  }

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += points[i].x;
    sumY += points[i].y;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = points[i].x - meanX;
    const dy = points[i].y - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  const slope = sxx > 1e-12 ? sxy / sxx : 0;
  const intercept = meanY - slope * meanX;
  const denom = Math.sqrt(sxx * syy);
  const r = denom > 1e-12 ? Math.max(-1, Math.min(1, sxy / denom)) : 0;

  let minSSR = 0;
  for (let i = 0; i < n; i++) {
    const pred = slope * points[i].x + intercept;
    const err = points[i].y - pred;
    minSSR += err * err;
  }

  return {
    slope,
    intercept,
    r,
    r2: r * r,
    minSSR,
    sst: syy,
    meanX,
    meanY,
  };
}

export function lineFromEndpoints(
  xLeft: number,
  yLeft: number,
  xRight: number,
  yRight: number,
): { slope: number; intercept: number } {
  const dx = xRight - xLeft;
  const slope = Math.abs(dx) > 1e-9 ? (yRight - yLeft) / dx : 0;
  const intercept = yLeft - slope * xLeft;
  return { slope, intercept };
}

export function evaluateLine(
  points: DataPoint[],
  slope: number,
  intercept: number,
  ols: OLSResult,
): LineEval {
  let ssr = 0;
  const residuals = points.map((pt) => {
    const yHat = slope * pt.x + intercept;
    const r = pt.y - yHat;
    ssr += r * r;
    return { x: pt.x, y: pt.y, yHat, r, isOutlier: pt.isOutlier };
  });

  const excess = Math.max(0, ssr - ols.minSSR);
  const scale = Math.max(ols.sst * 0.65, ols.minSSR * 4, 1e-6);
  const fitPct = Math.max(0, Math.min(100, (100 / (1 + Math.pow(excess / scale, 0.72)))));

  // Tight but fair optimal tolerance for mouse & touch dragging
  const optimalThreshold = Math.max(ols.sst * 0.014, ols.minSSR * 0.085);
  const isOptimal = excess <= optimalThreshold;

  return {
    ssr,
    residuals,
    fitPct: isOptimal ? Math.max(fitPct, 98.0) : Math.min(97.4, fitPct),
    isOptimal,
  };
}

export function formatNumber(val: number, decimals = 2): string {
  if (!Number.isFinite(val)) return '0';
  if (Math.abs(val) >= 1000) {
    return val.toFixed(0);
  }
  if (Math.abs(val) >= 100) {
    return val.toFixed(Math.min(1, decimals));
  }
  return val.toFixed(decimals);
}

export function getRankForScore(score: number): string {
  if (score >= 12000) return 'CHIEF STATISTICIAN (S)';
  if (score >= 8500) return 'LEAD MODELER (A)';
  if (score >= 5500) return 'QUANT SPECIALIST (B)';
  if (score >= 2800) return 'DATA DETECTIVE (C)';
  return 'JUNIOR ANALYST';
}
