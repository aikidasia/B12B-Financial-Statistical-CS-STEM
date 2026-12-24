import type { ConicParams, LevelConfig, RayPath, Vec2 } from './types';

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function normalize(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / len, y: v.y / len };
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function toLocal(pt: Vec2, params: ConicParams): Vec2 {
  const rad = params.angle * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = pt.x - params.h;
  const dy = pt.y - params.k;
  return {
    x: dx * cos + dy * sin,
    y: -dx * sin + dy * cos,
  };
}

export function toWorld(local: Vec2, params: ConicParams): Vec2 {
  const rad = params.angle * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: params.h + local.x * cos - local.y * sin,
    y: params.k + local.x * sin + local.y * cos,
  };
}

export function dirToLocal(d: Vec2, angleDeg: number): Vec2 {
  const rad = angleDeg * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: d.x * cos + d.y * sin,
    y: -d.x * sin + d.y * cos,
  };
}

export function dirToWorld(d: Vec2, angleDeg: number): Vec2 {
  const rad = angleDeg * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: d.x * cos - d.y * sin,
    y: d.x * sin + d.y * cos,
  };
}

export interface ConicDerived {
  c: number;
  eccentricity: number;
  foci: Vec2[];
  vertices: Vec2[];
  directrixX?: number; // in local coordinates for parabola
  asymptoteSlope?: number; // b/a for hyperbola
}

export function computeDerived(params: ConicParams): ConicDerived {
  if (params.kind === 'ellipse') {
    const major = Math.max(params.a, params.b);
    const minor = Math.min(params.a, params.b);
    const c = Math.sqrt(Math.max(0, major * major - minor * minor));
    const e = major > 0 ? c / major : 0;
    const isHorizontalMajor = params.a >= params.b;
    const f1Local = isHorizontalMajor ? { x: -c, y: 0 } : { x: 0, y: -c };
    const f2Local = isHorizontalMajor ? { x: c, y: 0 } : { x: 0, y: c };
    const v1Local = isHorizontalMajor ? { x: -params.a, y: 0 } : { x: 0, y: -params.b };
    const v2Local = isHorizontalMajor ? { x: params.a, y: 0 } : { x: 0, y: params.b };
    return {
      c,
      eccentricity: e,
      foci: [toWorld(f1Local, params), toWorld(f2Local, params)],
      vertices: [toWorld(v1Local, params), toWorld(v2Local, params)],
    };
  }

  if (params.kind === 'parabola') {
    const f = toWorld({ x: params.p, y: 0 }, params);
    const v = toWorld({ x: 0, y: 0 }, params);
    return {
      c: params.p,
      eccentricity: 1.0,
      foci: [f],
      vertices: [v],
      directrixX: -params.p,
    };
  }

  // Hyperbola: x²/a² - y²/b² = 1, active slingshot branch around right focus F1 = (+c, 0)
  const c = Math.sqrt(params.a * params.a + params.b * params.b);
  const e = params.a > 0 ? c / params.a : 1.5;
  return {
    c,
    eccentricity: e,
    foci: [toWorld({ x: c, y: 0 }, params), toWorld({ x: -c, y: 0 }, params)],
    vertices: [toWorld({ x: params.a, y: 0 }, params), toWorld({ x: -params.a, y: 0 }, params)],
    asymptoteSlope: params.b / Math.max(0.1, params.a),
  };
}

function fmtSigned(val: number, varName: string): string {
  const rounded = Math.abs(val) < 0.05 ? 0 : val;
  if (rounded === 0) return varName;
  const sign = rounded > 0 ? '−' : '+';
  return `(${varName} ${sign} ${Math.abs(rounded).toFixed(1)})`;
}

export function formatStandardEquation(params: ConicParams): string {
  const rotSuffix = Math.abs(params.angle) >= 0.5 ? `  [θ=${params.angle.toFixed(0)}°]` : '';
  const xTerm = fmtSigned(params.h, 'x');
  const yTerm = fmtSigned(params.k, 'y');

  if (params.kind === 'ellipse') {
    return `${xTerm}²/${params.a.toFixed(1)}² + ${yTerm}²/${params.b.toFixed(1)}² = 1${rotSuffix}`;
  }
  if (params.kind === 'parabola') {
    const fourP = (4 * params.p).toFixed(1);
    return `${yTerm}² = 4(${params.p.toFixed(1)})${xTerm}  [4p=${fourP}]${rotSuffix}`;
  }
  return `${xTerm}²/${params.a.toFixed(1)}² − ${yTerm}²/${params.b.toFixed(1)}² = 1${rotSuffix}`;
}

function distPointToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-8) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq));
  return Math.hypot(p.x - (a.x + t * abx), p.y - (a.y + t * aby));
}

function minDistPolylineToPoint(pts: Vec2[], target: Vec2): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distPointToSegment(target, pts[i], pts[i + 1]);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Compute real mathematical ray/probe paths for the current conic and level.
 */
export function traceOpticalRays(params: ConicParams, level: LevelConfig): RayPath[] {
  const rays: RayPath[] = [];

  if (params.kind === 'ellipse') {
    // Emit 9 rays in a 360-degree fan from Transmitter T, intersect with ellipse, and reflect off inner wall!
    const tLocal = toLocal(level.transmitter, params);
    const a2 = params.a * params.a;
    const b2 = params.b * params.b;
    const insideVal = (tLocal.x * tLocal.x) / a2 + (tLocal.y * tLocal.y) / b2;
    const rayCount = 9;

    for (let i = 0; i < rayCount; i++) {
      const phi = (i / rayCount) * Math.PI * 2 + 0.22;
      const dLocal = { x: Math.cos(phi), y: Math.sin(phi) };

      // Solve ((x0 + t*dx)^2)/a2 + ((y0 + t*dy)^2)/b2 = 1
      const A = (dLocal.x * dLocal.x) / a2 + (dLocal.y * dLocal.y) / b2;
      const B = 2 * ((tLocal.x * dLocal.x) / a2 + (tLocal.y * dLocal.y) / b2);
      const C = insideVal - 1;
      const disc = B * B - 4 * A * C;

      if (disc < 0 || insideVal >= 0.995) {
        // Transmitter is outside the ellipse: ray just shoots straight out
        const endW = toWorld({ x: tLocal.x + dLocal.x * 12, y: tLocal.y + dLocal.y * 12 }, params);
        const pts = [level.transmitter, endW];
        const minD = minDistPolylineToPoint(pts, level.receiver);
        rays.push({ points: pts, hitTarget: false, minDistToTarget: minD });
        continue;
      }

      const sqrtD = Math.sqrt(disc);
      const t1 = (-B + sqrtD) / (2 * A);
      const t2 = (-B - sqrtD) / (2 * A);
      const tHit = t1 > 0.01 ? t1 : t2 > 0.01 ? t2 : -1;
      if (tHit <= 0) continue;

      const hitLocal = { x: tLocal.x + tHit * dLocal.x, y: tLocal.y + tHit * dLocal.y };
      // Outward normal of x^2/a^2 + y^2/b^2 - 1 is (x/a^2, y/b^2); inward normal is negative
      const nLocal = normalize({ x: -hitLocal.x / a2, y: -hitLocal.y / b2 });
      const dDotN = dot(dLocal, nLocal);
      const rLocal = normalize({
        x: dLocal.x - 2 * dDotN * nLocal.x,
        y: dLocal.y - 2 * dDotN * nLocal.y,
      });

      // Extend reflected ray across the ellipse to the far wall (or through the focus)
      const A2 = (rLocal.x * rLocal.x) / a2 + (rLocal.y * rLocal.y) / b2;
      const B2 = 2 * ((hitLocal.x * rLocal.x) / a2 + (hitLocal.y * rLocal.y) / b2);
      const tFar = Math.max(0.5, -B2 / A2);
      const endLocal = {
        x: hitLocal.x + rLocal.x * Math.min(tFar, 14),
        y: hitLocal.y + rLocal.y * Math.min(tFar, 14),
      };

      const hitW = toWorld(hitLocal, params);
      const endW = toWorld(endLocal, params);
      const pts = [level.transmitter, hitW, endW];
      const minD = distPointToSegment(level.receiver, hitW, endW);
      rays.push({
        points: pts,
        bouncePoint: hitW,
        hitTarget: minD <= level.tolerance,
        minDistToTarget: minD,
      });
    }
    return rays;
  }

  if (params.kind === 'parabola') {
    // 7 parallel incoming rays arriving from incomingAngleDeg
    const inDeg = level.incomingAngleDeg ?? 0;
    const inRad = inDeg * DEG2RAD;
    // Ray travel direction is opposite of dish facing direction
    const rayDirWorld = { x: -Math.cos(inRad), y: -Math.sin(inRad) };
    const perpWorld = { x: -Math.sin(inRad), y: Math.cos(inRad) };
    const dLocal = dirToLocal(rayDirWorld, params.angle);

    // Center the incoming beam around the receiver/dish area
    const beamOriginCenter = {
      x: level.receiver.x + Math.cos(inRad) * 9.5,
      y: level.receiver.y + Math.sin(inRad) * 9.5,
    };

    const offsets = [-3.0, -2.0, -1.0, 0, 1.0, 2.0, 3.0];
    const fourP = 4 * params.p;
    const dishHalfSpan = 4.6; // Physical dish aperture in local y

    for (const off of offsets) {
      const startW = {
        x: beamOriginCenter.x + perpWorld.x * off,
        y: beamOriginCenter.y + perpWorld.y * off,
      };
      const sLocal = toLocal(startW, params);

      // Intersect (sy + t*dy)^2 = 4p*(sx + t*dx)
      const A = dLocal.y * dLocal.y;
      const B = 2 * sLocal.y * dLocal.y - fourP * dLocal.x;
      const C = sLocal.y * sLocal.y - fourP * sLocal.x;

      let tHit = -1;
      if (Math.abs(A) < 1e-6) {
        if (Math.abs(B) > 1e-6) {
          tHit = -C / B;
        }
      } else {
        const disc = B * B - 4 * A * C;
        if (disc >= 0) {
          const sq = Math.sqrt(disc);
          const candidates = [(-B - sq) / (2 * A), (-B + sq) / (2 * A)]
            .filter((t) => t > 0.05)
            .sort((u, v) => u - v);
          for (const tc of candidates) {
            const hy = sLocal.y + tc * dLocal.y;
            if (Math.abs(hy) <= dishHalfSpan) {
              tHit = tc;
              break;
            }
          }
        }
      }

      if (tHit <= 0) {
        const endW = { x: startW.x + rayDirWorld.x * 16, y: startW.y + rayDirWorld.y * 16 };
        const pts = [startW, endW];
        rays.push({
          points: pts,
          hitTarget: false,
          minDistToTarget: minDistPolylineToPoint(pts, level.receiver),
        });
        continue;
      }

      const hitLocal = { x: sLocal.x + tHit * dLocal.x, y: sLocal.y + tHit * dLocal.y };
      if (Math.abs(hitLocal.y) > dishHalfSpan) {
        const endW = { x: startW.x + rayDirWorld.x * 16, y: startW.y + rayDirWorld.y * 16 };
        const pts = [startW, endW];
        rays.push({
          points: pts,
          hitTarget: false,
          minDistToTarget: minDistPolylineToPoint(pts, level.receiver),
        });
        continue;
      }

      // Gradient of y^2 - 4px = 0 is (-4p, 2y); inward normal toward focus (+x) is (+4p, -2y)
      const nLocal = normalize({ x: fourP, y: -2 * hitLocal.y });
      const dDotN = dot(dLocal, nLocal);
      const rLocal = normalize({
        x: dLocal.x - 2 * dDotN * nLocal.x,
        y: dLocal.y - 2 * dDotN * nLocal.y,
      });

      const endLocal = {
        x: hitLocal.x + rLocal.x * 11,
        y: hitLocal.y + rLocal.y * 11,
      };
      const hitW = toWorld(hitLocal, params);
      const endW = toWorld(endLocal, params);
      const pts = [startW, hitW, endW];
      const minD = distPointToSegment(level.receiver, hitW, endW);
      rays.push({
        points: pts,
        bouncePoint: hitW,
        hitTarget: minD <= level.tolerance,
        minDistToTarget: minD,
      });
    }
    return rays;
  }

  // Hyperbola (Slingshot Trajectory):
  // Probes launch from Transmitter T toward the hyperbolic branch around F1 (Gravity Anchor),
  // swing smoothly along the hyperbolic trajectory (or deflect off-course if F1 isn't anchored on G),
  // and exit along the outgoing asymptote toward Target R!
  const derived = computeDerived(params);
  const f1 = derived.foci[0];
  const anchor = level.gravityAnchor ?? f1;
  const focusErr = dist(f1, anchor);

  // Build 5 staggered slingshot probe/ray trajectories
  const bundleOffsets = [-0.28, -0.14, 0, 0.14, 0.28];
  const periapsisWorld = toWorld({ x: params.a, y: 0 }, params);

  // Incoming & outgoing asymptote unit directions in local space for the left-facing slingshot around right focus F1:
  // Actually, let's check our Level 3 & 6 geometry:
  // In Level 3: Transmitter is at (-4.2, -4.2), Gravity Anchor G is at (+2.83, 0), Receiver is at (-4.2, +4.2).
  // Wait! In local space for hyperbola x^2/a^2 - y^2/b^2 = 1:
  // Right branch has x = +a*cosh(t), y = b*sinh(t) — it curves around F1=(+c, 0) and opens to the RIGHT (+x)!
  // Left branch has x = -a*cosh(t), y = b*sinh(t) — it curves around F2=(-c, 0) and opens to the LEFT (-x)!
  // Wait: if Transmitter is at (-4.2, -4.2) and Receiver is at (-4.2, +4.2), they are on the LEFT side (x < 0),
  // and Gravity Anchor is at (+2.83, 0) on the RIGHT!
  // Let's check: a hyperbolic gravity-assist orbit around a planet at F1=(+c, 0) curves *toward* F1, so the planet is INSIDE the curve!
  // If the probe comes from (-4.2, -4.2) heading toward the right, swings around F1=(+2.83, 0), and exits back toward (-4.2, +4.2),
  // then the branch opens to the LEFT! Its vertex is to the RIGHT of F1? No: the planet at F1 is inside the turn, so the vertex is to the RIGHT of F1?
  // Wait: if vertex is at x = +a (between center (0,0) and F1=(+c,0)), then x = +a*cosh(t) opens to the RIGHT (+x), wrapping around F1=(+c, 0)!
  // Whereas the LEFT branch x = -a*cosh(t) opens to the LEFT (-x), wrapping around F2=(-c, 0)!
  // AND for the RIGHT branch (wrapping around F1=(+c,0)), its asymptotes are y = ±(b/a)x, which go into the +x quadrants (x > 0)!
  // Aha!! Catching that right now saved us a huge geometric bug!
  // Let's verify:
  // For the RIGHT branch x = +a*cosh(t), y = b*sinh(t):
  // - Focus F1 = (+c, 0) is INSIDE the right branch (since c > a).
  // - As t -> -∞: (x, y) -> (+∞, -∞) along y = -(b/a)x (bottom-right quadrant!).
  // - At t = 0: periapsis vertex V = (+a, 0).
  // - As t -> +∞: (x, y) -> (+∞, +∞) along y = +(b/a)x (top-right quadrant!).
  // OR if a probe comes from the LEFT (-4.2, -4.2) toward the RIGHT branch's convex side (optical reflection!), it bounces off the convex side!
  // Wait: for a **Gravity Slingshot** around F1 = (+c, 0), the probe comes from bottom-right (+4.2, -4.2), swings around F1 = (+2.83, 0) past vertex (+2.0, 0), and exits to top-right (+4.2, +4.2)!
  // Let's check that!
  // At t = -1.6: x = 2*cosh(-1.6) = 5.15, y = 2*sinh(-1.6) = -4.75.
  // At t = 0: x = 2.0, y = 0 (closest approach to center, with planet F1 at (2.83, 0) right inside the bend!).
  // At t = +1.6: x = 5.15, y = +4.75.
  // YES!! That's a 100% genuine Keplerian hyperbolic gravity slingshot around the focus F1 = (+c, 0)!
  // Let's make sure Level 3 and Level 6 place Transmitter T and Receiver R on the right-branch asymptotes (x > 0 in local space), so the probe literally flies right along the hyperbolic branch around F1!

  const tMax = 1.85;
  const steps = 36;

  // Compute the outgoing asymptote direction in world space (for t -> +∞: (+a, +b))
  const outDirLocal = normalize({ x: params.a, y: params.b });
  const inEntryLocal = { x: params.a * Math.cosh(-tMax), y: params.b * Math.sinh(-tMax) };
  const inEntryWorld = toWorld(inEntryLocal, params);

  // Measure how well the incoming transmitter aligns with the incoming asymptote & focus F1 aligns with G
  const entryErr = dist(level.transmitter, inEntryWorld);
  const effectivePerturb = Math.min(1.5, focusErr * 0.55 + Math.max(0, entryErr - 1.2) * 0.25);

  for (const off of bundleOffsets) {
    const pts: Vec2[] = [level.transmitter];

    // If focus is far from gravity anchor, the probe deflects poorly; otherwise it follows the hyperbolic branch!
    for (let s = 0; s <= steps; s++) {
      const frac = s / steps;
      const t = -tMax + frac * (2 * tMax);
      const lx = params.a * Math.cosh(t) + off * 0.65;
      const ly = params.b * Math.sinh(t) + off * 0.35;
      // Add slight angular drift if focus isn't locked on gravity anchor
      const driftShift = frac > 0.5 ? (frac - 0.5) * effectivePerturb * 1.4 : 0;
      const w = toWorld({ x: lx, y: ly + driftShift }, params);
      // Smoothly blend start from transmitter into hyperbolic entry
      if (s < 5) {
        const blend = s / 5;
        pts.push({
          x: level.transmitter.x * (1 - blend) + w.x * blend,
          y: level.transmitter.y * (1 - blend) + w.y * blend,
        });
      } else {
        pts.push(w);
      }
    }

    // Extend past tMax along outgoing asymptote
    const last = pts[pts.length - 1];
    const outWorld = dirToWorld(
      normalize({ x: outDirLocal.x, y: outDirLocal.y + effectivePerturb * 0.22 }),
      params.angle,
    );
    pts.push({ x: last.x + outWorld.x * 4.5, y: last.y + outWorld.y * 4.5 });

    const minD = minDistPolylineToPoint(pts, level.receiver);
    const hitTarget = minD <= level.tolerance && focusErr <= level.tolerance * 1.15;
    rays.push({
      points: pts,
      bouncePoint: periapsisWorld,
      hitTarget,
      minDistToTarget: minD,
      isProbe: true,
    });
  }

  return rays;
}

/**
 * Evaluate overall convergence accuracy (0..100%) and whether exact convergence is achieved.
 */
export function evaluateConvergence(
  params: ConicParams,
  level: LevelConfig,
  rays: RayPath[],
): { aligned: boolean; accuracyPct: number; avgError: number } {
  if (rays.length === 0) {
    return { aligned: false, accuracyPct: 0, avgError: 99 };
  }

  let hitCount = 0;
  let totalErr = 0;
  for (const r of rays) {
    if (r.hitTarget) hitCount++;
    totalErr += r.minDistToTarget;
  }
  const avgErr = totalErr / rays.length;
  const derived = computeDerived(params);

  let geomErr = avgErr;
  if (params.kind === 'ellipse') {
    const f1 = derived.foci[0];
    const f2 = derived.foci[1];
    const dDirect = (dist(f1, level.transmitter) + dist(f2, level.receiver)) * 0.5;
    const dSwapped = (dist(f2, level.transmitter) + dist(f1, level.receiver)) * 0.5;
    geomErr = Math.min(dDirect, dSwapped);
  } else if (params.kind === 'parabola') {
    const fErr = dist(derived.foci[0], level.receiver);
    const inDeg = level.incomingAngleDeg ?? 0;
    let angDiff = Math.abs(((params.angle - inDeg + 540) % 360) - 180);
    geomErr = fErr + (angDiff / 45) * 0.9;
  } else if (params.kind === 'hyperbola') {
    const fErr = level.gravityAnchor ? dist(derived.foci[0], level.gravityAnchor) : 0;
    geomErr = avgErr * 0.65 + fErr * 0.55;
  }

  const accuracyPct = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-geomErr * 0.52))));
  const hitRatio = hitCount / rays.length;
  const aligned = hitRatio >= 0.78 && avgErr <= level.tolerance * 1.05 && geomErr <= level.tolerance * 1.15;

  return { aligned, accuracyPct, avgError: avgErr };
}
