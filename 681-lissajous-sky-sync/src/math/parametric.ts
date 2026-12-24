import {
  CheckpointResult,
  CollisionEvent,
  CrossingPoint,
  LevelConfig,
  ParametricParams,
  SamplePoint,
  SimulationAnalysis,
  WindGust,
} from '../types';

export const PI = Math.PI;
export const TWO_PI = Math.PI * 2;
export const GRID_LIMIT = 5.0;

export function evaluateWind(
  t: number,
  windGusts: WindGust[],
): { dx: number; dy: number; intensity: number; activeLabel: string | null } {
  let dx = 0;
  let dy = 0;
  let intensity = 0;
  let activeLabel: string | null = null;

  for (const gust of windGusts) {
    if (t >= gust.startT && t <= gust.endT && gust.endT > gust.startT) {
      const u = (t - gust.startT) / (gust.endT - gust.startT);
      const s = Math.sin(Math.PI * u);
      const bump = s * s;
      dx += gust.dx * bump;
      dy += gust.dy * bump;
      if (bump > intensity) {
        intensity = bump;
        activeLabel = gust.label;
      }
    }
  }

  return { dx, dy, intensity, activeLabel };
}

export function evaluateDrone(
  params: ParametricParams,
  t: number,
  windGusts: WindGust[],
): { x: number; y: number } {
  const wind = evaluateWind(t, windGusts);
  const x = params.cx + params.ax * Math.cos(params.wx * t + params.phix) + wind.dx;
  const y = params.cy + params.ay * Math.sin(params.wy * t + params.phiy) + wind.dy;
  return { x, y };
}

export function evaluateVelocity(
  params: ParametricParams,
  t: number,
  windGusts: WindGust[],
): { vx: number; vy: number } {
  const dt = 0.005;
  const p0 = evaluateDrone(params, Math.max(0, t - dt), windGusts);
  const p1 = evaluateDrone(params, t + dt, windGusts);
  const span = t + dt - Math.max(0, t - dt);
  return {
    vx: (p1.x - p0.x) / span,
    vy: (p1.y - p0.y) / span,
  };
}

function segmentIntersection(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  x4: number,
  y4: number,
): { u: number; v: number; x: number; y: number } | null {
  const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(denom) < 1e-8) return null;
  const u = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
  const v = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
  if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
    return {
      u,
      v,
      x: x1 + u * (x2 - x1),
      y: y1 + u * (y2 - y1),
    };
  }
  return null;
}

export function analyzeChoreography(
  level: LevelConfig,
  paramsA: ParametricParams,
  paramsB: ParametricParams,
): SimulationAnalysis {
  const N = 260;
  const T = level.duration;
  const samplesA: SamplePoint[] = new Array(N + 1);
  const samplesB: SamplePoint[] = new Array(N + 1);

  for (let i = 0; i <= N; i++) {
    const t = (i / N) * T;
    const pA = evaluateDrone(paramsA, t, level.windGusts);
    const pB = evaluateDrone(paramsB, t, level.windGusts);
    samplesA[i] = { t, x: pA.x, y: pA.y };
    samplesB[i] = { t, x: pB.x, y: pB.y };
  }

  // 1. Detect same-timestamp collisions
  const collisions: CollisionEvent[] = [];
  const colR = level.collisionRadius;
  let inCollision = false;
  let bestCol: CollisionEvent | null = null;

  for (let i = 0; i <= N; i++) {
    const a = samplesA[i];
    const b = samplesB[i];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    if (dist < colR) {
      if (!inCollision || !bestCol || dist < bestCol.dist) {
        bestCol = {
          t: a.t,
          x: (a.x + b.x) * 0.5,
          y: (a.y + b.y) * 0.5,
          dist,
        };
      }
      inCollision = true;
    } else if (inCollision && bestCol) {
      collisions.push(bestCol);
      bestCol = null;
      inCollision = false;
    }
  }
  if (inCollision && bestCol) {
    collisions.push(bestCol);
  }

  // Merge wrap-around collision if both t=0 and t=T are the same collision
  if (collisions.length > 1) {
    const first = collisions[0];
    const last = collisions[collisions.length - 1];
    if (first.t < 0.15 && T - last.t < 0.15 && Math.hypot(first.x - last.x, first.y - last.y) < colR) {
      collisions.pop();
    }
  }

  // 2. Detect geometric path crossings (where Drone A's curve intersects Drone B's curve)
  const rawCrossings: CrossingPoint[] = [];
  for (let i = 0; i < N; i++) {
    const a1 = samplesA[i];
    const a2 = samplesA[i + 1];
    const minAx = Math.min(a1.x, a2.x);
    const maxAx = Math.max(a1.x, a2.x);
    const minAy = Math.min(a1.y, a2.y);
    const maxAy = Math.max(a1.y, a2.y);

    for (let j = 0; j < N; j++) {
      const b1 = samplesB[j];
      const b2 = samplesB[j + 1];
      if (
        Math.max(b1.x, b2.x) < minAx ||
        Math.min(b1.x, b2.x) > maxAx ||
        Math.max(b1.y, b2.y) < minAy ||
        Math.min(b1.y, b2.y) > maxAy
      ) {
        continue;
      }

      const hit = segmentIntersection(a1.x, a1.y, a2.x, a2.y, b1.x, b1.y, b2.x, b2.y);
      if (hit) {
        const tA = a1.t + hit.u * (a2.t - a1.t);
        const tB = b1.t + hit.v * (b2.t - b1.t);
        const deltaT = Math.abs(tA - tB);
        // Check if actual drones collide near either timestamp
        const nearCol = collisions.some(
          (c) => Math.hypot(c.x - hit.x, c.y - hit.y) < colR * 1.15,
        );
        const isCollision = nearCol || deltaT < 0.3;

        // Deduplicate spatially close crossings with similar timestamps
        const duplicate = rawCrossings.find(
          (rc) =>
            Math.hypot(rc.x - hit.x, rc.y - hit.y) < 0.42 &&
            Math.abs(rc.tA - tA) < 0.45 &&
            Math.abs(rc.tB - tB) < 0.45,
        );
        if (!duplicate) {
          rawCrossings.push({
            id: `cross_${rawCrossings.length}`,
            x: hit.x,
            y: hit.y,
            tA,
            tB,
            deltaT,
            isCollision,
          });
        }
      }
    }
  }

  // Cap spatial duplicates even if loop revisits same crossing
  const crossings: CrossingPoint[] = [];
  for (const rc of rawCrossings) {
    const existing = crossings.find((c) => Math.hypot(c.x - rc.x, c.y - rc.y) < 0.45);
    if (!existing) {
      crossings.push(rc);
    } else if (rc.isCollision && !existing.isCollision) {
      existing.isCollision = true;
      existing.deltaT = Math.min(existing.deltaT, rc.deltaT);
    }
  }

  // 3. Evaluate checkpoints
  const checkpointHits: Record<string, CheckpointResult> = {};
  let checkpointsHitCount = 0;

  for (const cp of level.checkpoints) {
    let hit = false;
    let hitT: number | null = null;
    let hitBy: 'A' | 'B' | null = null;

    for (let i = 0; i <= N; i++) {
      const a = samplesA[i];
      const b = samplesB[i];
      if ((cp.targetDrone === 'A' || cp.targetDrone === 'ANY') && Math.hypot(a.x - cp.x, a.y - cp.y) <= cp.radius) {
        hit = true;
        hitT = a.t;
        hitBy = 'A';
        break;
      }
      if ((cp.targetDrone === 'B' || cp.targetDrone === 'ANY') && Math.hypot(b.x - cp.x, b.y - cp.y) <= cp.radius) {
        hit = true;
        hitT = b.t;
        hitBy = 'B';
        break;
      }
    }

    checkpointHits[cp.id] = { hit, hitT, hitBy };
    if (hit) checkpointsHitCount++;
  }

  // 4. Score & separation multiplier calculation
  const safeCrossings = crossings.filter((c) => !c.isCollision);
  const safeCrossingsCount = safeCrossings.length;
  const totalSeparationSec = safeCrossings.reduce((acc, c) => acc + Math.min(c.deltaT, 3.0), 0);
  // Bonus score multiplier for every clean second of separation
  const multiplier = Math.round((1 + totalSeparationSec * 0.25) * 100) / 100;
  const basePoints = checkpointsHitCount * 250 + safeCrossingsCount * 180;
  const projectedScore = collisions.length === 0 ? Math.round(basePoints * multiplier) : 0;

  const isReadyToPass =
    collisions.length === 0 &&
    checkpointsHitCount === level.checkpoints.length &&
    safeCrossingsCount >= level.minSafeCrossings;

  return {
    samplesA,
    samplesB,
    crossings,
    collisions,
    checkpointHits,
    checkpointsHitCount,
    checkpointsTotal: level.checkpoints.length,
    safeCrossingsCount,
    totalSeparationSec,
    multiplier,
    projectedScore,
    isReadyToPass,
  };
}

export function formatPi(rad: number): string {
  const ratio = Math.round((rad / Math.PI) * 4) / 4;
  if (Math.abs(ratio) < 0.01) return '0';
  if (Math.abs(ratio - 1) < 0.01) return 'π';
  if (Math.abs(ratio + 1) < 0.01) return '-π';
  if (Math.abs(ratio - 2) < 0.01) return '2π';
  if (Math.abs(ratio + 2) < 0.01) return '-2π';
  return `${ratio.toFixed(2).replace(/\.?0+$/, '')}π`;
}

export function formatEquation(
  axis: 'x' | 'y',
  params: ParametricParams,
  hasWind: boolean,
): string {
  const amp = axis === 'x' ? params.ax : params.ay;
  const freq = axis === 'x' ? params.wx : params.wy;
  const phi = axis === 'x' ? params.phix : params.phiy;
  const offset = axis === 'x' ? params.cx : params.cy;
  const fn = axis === 'x' ? 'cos' : 'sin';

  const ampStr = amp.toFixed(1).replace(/\.0$/, '');
  const freqStr = freq === 1 ? 't' : `${freq}t`;
  const phiRatio = Math.round((phi / Math.PI) * 4) / 4;
  let phaseStr = '';
  if (Math.abs(phiRatio) >= 0.01) {
    const sign = phiRatio > 0 ? ' + ' : ' - ';
    const absStr = formatPi(Math.abs(phi));
    phaseStr = `${sign}${absStr}`;
  }

  let offStr = '';
  if (Math.abs(offset) >= 0.05) {
    const sign = offset > 0 ? ' + ' : ' - ';
    offStr = `${sign}${Math.abs(offset).toFixed(1).replace(/\.0$/, '')}`;
  }

  const windStr = hasWind ? ` + w_${axis}(t)` : '';
  return `${axis}(t) = ${ampStr} ${fn}(${freqStr}${phaseStr})${offStr}${windStr}`;
}
