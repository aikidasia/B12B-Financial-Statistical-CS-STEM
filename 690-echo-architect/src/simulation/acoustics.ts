import type {
  AcousticAnalysis,
  HeatMapGrid,
  ImpulseSpike,
  PlacedPanel,
  RaySegment,
  Vec2,
  VenueConfig,
  WallSegment,
  ZoneMetrics,
} from '../types';
import { PANEL_SPECS } from './venues';

export const SPEED_OF_SOUND = 343; // m/s
const MAX_BOUNCES = 4;
const MIN_ENERGY = 0.045;
const NUM_PRIMARY_RAYS = 46;
const SLAP_BACK_DELAY_MS = 50;
const SLAP_BACK_ENERGY_THRESHOLD = 0.24;

interface SurfaceSegment {
  a: Vec2;
  b: Vec2;
  alpha: number;
  scatterCount: number;
  kind: 'wall' | 'fabric' | 'diffuser' | 'baffle' | 'basstrap';
  wallId?: string;
  panelId?: string;
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function panelEndpoints(panel: PlacedPanel): { a: Vec2; b: Vec2 } {
  const half = panel.lengthM * 0.5;
  const dx = Math.cos(panel.angleRad) * half;
  const dy = Math.sin(panel.angleRad) * half;
  return {
    a: { x: panel.x - dx, y: panel.y - dy },
    b: { x: panel.x + dx, y: panel.y + dy },
  };
}

export function pointToSegment(
  p: Vec2,
  a: Vec2,
  b: Vec2
): { dist: number; closest: Vec2; t: number } {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-8) return { dist: dist(p, a), closest: { ...a }, t: 0 };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq));
  const cx = a.x + abx * t;
  const cy = a.y + aby * t;
  return { dist: Math.hypot(p.x - cx, p.y - cy), closest: { x: cx, y: cy }, t };
}

export function pointInPolygon(p: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > p.y !== yj > p.y &&
      p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonArea(poly: Vec2[]): number {
  let area = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    area += poly[j].x * poly[i].y - poly[i].x * poly[j].y;
  }
  return Math.abs(area) * 0.5;
}

/**
 * Snap a wall-mounted panel to the nearest mountable wall segment if within snapDistM.
 * Returns updated position, angle, and wallId, or null if no mountable wall is nearby.
 */
export function snapPanelToWall(
  venue: VenueConfig,
  pos: Vec2,
  lengthM: number,
  maxSnapDistM = 3.2
): { x: number; y: number; angleRad: number; wallId: string } | null {
  let bestWall: WallSegment | null = null;
  let bestDist = maxSnapDistM;
  let bestClosest: Vec2 | null = null;

  for (const w of venue.walls) {
    if (!w.mountable) continue;
    const res = pointToSegment(pos, w.a, w.b);
    if (res.dist < bestDist) {
      bestDist = res.dist;
      bestWall = w;
      bestClosest = res.closest;
    }
  }
  if (!bestWall || !bestClosest) return null;

  const wx = bestWall.b.x - bestWall.a.x;
  const wy = bestWall.b.y - bestWall.a.y;
  const wallLen = Math.hypot(wx, wy);
  const ux = wx / wallLen;
  const uy = wy / wallLen;

  // Clamp along wall so panel doesn't overhang past corners
  const halfLen = Math.min(lengthM * 0.5, wallLen * 0.48);
  const proj = (bestClosest.x - bestWall.a.x) * ux + (bestClosest.y - bestWall.a.y) * uy;
  const clamped = Math.max(halfLen, Math.min(wallLen - halfLen, proj));

  // Offset slightly inward toward room center so ray intersects panel before raw wall
  let nx = -uy;
  let ny = ux;
  const cx = venue.widthM * 0.5;
  const cy = venue.heightM * 0.5;
  const px = bestWall.a.x + ux * clamped;
  const py = bestWall.a.y + uy * clamped;
  if (nx * (cx - px) + ny * (cy - py) < 0) {
    nx = -nx;
    ny = -ny;
  }

  return {
    x: px + nx * 0.14,
    y: py + ny * 0.14,
    angleRad: Math.atan2(uy, ux),
    wallId: bestWall.id,
  };
}

function intersectRaySegment(
  origin: Vec2,
  dir: Vec2,
  a: Vec2,
  b: Vec2
): { t: number; point: Vec2; normal: Vec2 } | null {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const denom = dir.x * vy - dir.y * vx;
  if (Math.abs(denom) < 1e-8) return null;

  const qpx = a.x - origin.x;
  const qpy = a.y - origin.y;
  const t = (qpx * vy - qpy * vx) / denom;
  const u = (qpx * dir.y - qpy * dir.x) / denom;

  if (t > 0.03 && u >= 0 && u <= 1) {
    const segLen = Math.hypot(vx, vy);
    let nx = -vy / segLen;
    let ny = vx / segLen;
    if (nx * dir.x + ny * dir.y > 0) {
      nx = -nx;
      ny = -ny;
    }
    return {
      t,
      point: { x: origin.x + dir.x * t, y: origin.y + dir.y * t },
      normal: { x: nx, y: ny },
    };
  }
  return null;
}

function buildSurfaces(venue: VenueConfig, panels: PlacedPanel[]): SurfaceSegment[] {
  const surfaces: SurfaceSegment[] = [];
  for (const w of venue.walls) {
    surfaces.push({
      a: w.a,
      b: w.b,
      alpha: w.alpha,
      scatterCount: 1,
      kind: 'wall',
      wallId: w.id,
    });
  }
  for (const p of panels) {
    const spec = PANEL_SPECS[p.type];
    const { a, b } = panelEndpoints(p);
    surfaces.push({
      a,
      b,
      alpha: spec.alpha,
      scatterCount: spec.scatterCount,
      kind: p.type,
      panelId: p.id,
    });
  }
  return surfaces;
}

function computeSabineRT60(venue: VenueConfig, panels: PlacedPanel[]): number {
  const area2D = polygonArea(venue.polygon);
  const volume = area2D * venue.depthExtrusionM;

  // Base surface absorption from raw architectural walls + side walls (extrusion ends)
  let totalAbsorption = 0;
  for (const w of venue.walls) {
    const len = dist(w.a, w.b);
    totalAbsorption += len * venue.depthExtrusionM * w.alpha;
  }
  // Side walls (2 × cross-section area, lightly plaster/concrete α = 0.08)
  totalAbsorption += 2 * area2D * 0.085;

  // Add delta absorption from placed panels (replacing raw wall α ≈ 0.05 with panel α)
  for (const p of panels) {
    const spec = PANEL_SPECS[p.type];
    const effectiveArea = p.lengthM * (venue.depthExtrusionM * 0.96);
    const deltaAlpha = spec.surfaceSnap ? Math.max(0.05, spec.alpha - 0.05) : spec.alpha * 1.25;
    totalAbsorption += effectiveArea * deltaAlpha;
  }

  // Sabine formula: RT60 = 0.161 * V / A
  const rt60 = (0.161 * volume) / Math.max(12, totalAbsorption);
  return Math.max(0.32, Math.min(3.4, rt60));
}

function computeRumbleDb(venue: VenueConfig, panels: PlacedPanel[]): number {
  if (venue.rumbleSources.length === 0) return 22;

  let totalPower = 0;
  for (const src of venue.rumbleSources) {
    // Check bass traps & fabric panels placed near/on this bleed wall
    let attenuationDb = 0;
    for (const p of panels) {
      const spec = PANEL_SPECS[p.type];
      const d = dist(p, src.pos);
      const onWall = p.wallId === src.wallId;
      if (onWall || d < 3.5) {
        const proximity = onWall ? 1.0 : Math.max(0.2, 1 - d / 3.5);
        attenuationDb += spec.lowAlpha * 17.5 * proximity;
      }
    }
    const effectiveDb = Math.max(20, src.strengthDb - attenuationDb);
    totalPower += Math.pow(10, effectiveDb / 10);
  }
  return Math.round(10 * Math.log10(Math.max(1, totalPower)));
}

export function analyzeAcoustics(
  venue: VenueConfig,
  panels: PlacedPanel[]
): AcousticAnalysis {
  const surfaces = buildSurfaces(venue, panels);
  const rays: RaySegment[] = [];

  // Trace fan of rays from stage source
  const minRad = (venue.emitAngleMinDeg * Math.PI) / 180;
  const maxRad = (venue.emitAngleMaxDeg * Math.PI) / 180;

  interface RayJob {
    origin: Vec2;
    dir: Vec2;
    startDistM: number;
    energy: number;
    bounce: number;
    diffused: boolean;
  }

  const queue: RayJob[] = [];
  for (let i = 0; i < NUM_PRIMARY_RAYS; i++) {
    const frac = i / (NUM_PRIMARY_RAYS - 1);
    const angle = minRad + (maxRad - minRad) * frac;
    queue.push({
      origin: { ...venue.stageSource },
      dir: { x: Math.cos(angle), y: Math.sin(angle) },
      startDistM: 0,
      energy: 1.0,
      bounce: 0,
      diffused: false,
    });
  }

  while (queue.length > 0) {
    const job = queue.shift()!;
    if (job.bounce > MAX_BOUNCES || job.energy < MIN_ENERGY) continue;

    let closestT = Infinity;
    let hitPoint: Vec2 | null = null;
    let hitNormal: Vec2 | null = null;
    let hitSurface: SurfaceSegment | null = null;

    for (const s of surfaces) {
      const hit = intersectRaySegment(job.origin, job.dir, s.a, s.b);
      if (hit && hit.t < closestT) {
        closestT = hit.t;
        hitPoint = hit.point;
        hitNormal = hit.normal;
        hitSurface = s;
      }
    }

    if (!hitPoint || !hitNormal || !hitSurface) continue;

    const endDistM = job.startDistM + closestT;
    rays.push({
      a: job.origin,
      b: hitPoint,
      startDistM: job.startDistM,
      endDistM,
      energy: job.energy,
      bounce: job.bounce,
      diffused: job.diffused,
      hitType: hitSurface.kind,
      slapBackFlag: false,
    });

    if (job.bounce >= MAX_BOUNCES) continue;

    const reflectedEnergy = job.energy * (1 - hitSurface.alpha);
    if (reflectedEnergy < MIN_ENERGY) continue;

    // Law of reflection: r = d - 2(d·n)n
    const dot = job.dir.x * hitNormal.x + job.dir.y * hitNormal.y;
    const rx = job.dir.x - 2 * dot * hitNormal.x;
    const ry = job.dir.y - 2 * dot * hitNormal.y;
    const baseAngle = Math.atan2(ry, rx);

    if (hitSurface.scatterCount > 1 && !job.diffused) {
      // Wood diffuser scatters into 3 softer beams
      const offsets = [-0.42, 0, 0.42]; // ±24 deg
      const childEnergy = (reflectedEnergy / offsets.length) * 1.15;
      for (const off of offsets) {
        const ang = baseAngle + off;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        // Ensure scattered ray stays on front side of normal
        if (dx * hitNormal.x + dy * hitNormal.y > 0.08) {
          queue.push({
            origin: {
              x: hitPoint.x + hitNormal.x * 0.04,
              y: hitPoint.y + hitNormal.y * 0.04,
            },
            dir: { x: dx, y: dy },
            startDistM: endDistM,
            energy: childEnergy,
            bounce: job.bounce + 1,
            diffused: true,
          });
        }
      }
    } else {
      queue.push({
        origin: {
          x: hitPoint.x + hitNormal.x * 0.04,
          y: hitPoint.y + hitNormal.y * 0.04,
        },
        dir: { x: rx, y: ry },
        startDistM: endDistM,
        energy: reflectedEnergy,
        bounce: job.bounce + 1,
        diffused: job.diffused,
      });
    }
  }

  // Evaluate RT60 & Low-End Rumble
  const rt60 = computeSabineRT60(venue, panels);
  const rumbleDb = computeRumbleDb(venue, panels);
  const rumbleNoisePenalty = Math.max(0, (rumbleDb - 32) * 0.045);

  // Evaluate Listener Zones & Impulse Response Spikes
  const impulses: ImpulseSpike[] = [];
  const zones: ZoneMetrics[] = [];

  for (const listener of venue.listeners) {
    const directDistM = dist(venue.stageSource, listener.pos);
    const directTimeMs = (directDistM / SPEED_OF_SOUND) * 1000;

    let earlyEnergy = 0;
    let lateEnergy = 0;
    let slapBackCount = 0;
    let maxSlapDelayMs = 0;

    for (const ray of rays) {
      const segHit = pointToSegment(listener.pos, ray.a, ray.b);
      if (segHit.dist <= listener.radiusM) {
        const hitDistM = ray.startDistM + dist(ray.a, segHit.closest);
        const arrivalMs = (hitDistM / SPEED_OF_SOUND) * 1000;
        const delayMs = Math.max(0, arrivalMs - directTimeMs);

        // Distance attenuation (inverse distance in 2D acoustic section)
        const distAtten = 1 / (1 + hitDistM * 0.045);
        const effectiveEnergy = ray.energy * distAtten;

        const isDirect = ray.bounce === 0 && delayMs < 6;
        const isSlapBack =
          !isDirect &&
          !ray.diffused &&
          delayMs > SLAP_BACK_DELAY_MS &&
          effectiveEnergy >= SLAP_BACK_ENERGY_THRESHOLD;

        if (isSlapBack) {
          slapBackCount++;
          maxSlapDelayMs = Math.max(maxSlapDelayMs, delayMs);
          ray.slapBackFlag = true;
          ray.arrivalDelayMs = Math.round(delayMs);
        }

        if (delayMs <= SLAP_BACK_DELAY_MS) {
          earlyEnergy += effectiveEnergy;
        } else {
          lateEnergy += effectiveEnergy * (isSlapBack ? 1.5 : 0.85);
        }

        impulses.push({
          delayMs,
          energy: Math.min(1, effectiveEnergy * 1.45),
          isDirect,
          isSlapBack,
          diffused: ray.diffused,
          zoneId: listener.id,
        });
      }
    }

    // Add reverberant tail contribution scaled by RT60
    const tailLate = Math.max(0.05, (rt60 - 0.45) * 0.32) + rumbleNoisePenalty;
    const totalEnergy = earlyEnergy + lateEnergy;

    // Sound Pressure Level in dB (calibrated ~58..86 dB)
    const db =
      totalEnergy > 0.01
        ? Math.min(92, Math.max(46, 62 + 12.5 * Math.log10(totalEnergy * 3.8 + 0.1)))
        : 48;

    // C50 speech clarity metric: 10 * log10(early / (late + tail))
    const c50Db = 10 * Math.log10((earlyEnergy + 0.08) / (lateEnergy + tailLate + 0.08));
    // Map C50 (-6 dB .. +10 dB) to intuitive Clarity % (25% .. 98%)
    const clarityPct = Math.round(
      Math.max(18, Math.min(99, 54 + c50Db * 4.6 - slapBackCount * 5.5))
    );

    const isDeadSpot = db < listener.minDb || earlyEnergy < 0.22;
    const status: ZoneMetrics['status'] =
      slapBackCount > 0 ? 'slapback' : isDeadSpot ? 'dead' : 'optimal';

    zones.push({
      zoneId: listener.id,
      name: listener.name,
      directDistM,
      directTimeMs,
      db: Math.round(db),
      earlyEnergy,
      lateEnergy,
      c50Db: Number(c50Db.toFixed(1)),
      clarityPct,
      slapBackCount,
      maxSlapDelayMs: Math.round(maxSlapDelayMs),
      isDeadSpot,
      status,
    });
  }

  // Aggregate metrics
  const avgClarityPct = Math.round(
    zones.reduce((acc, z) => acc + z.clarityPct, 0) / Math.max(1, zones.length)
  );
  const avgC50Db = Number(
    (zones.reduce((acc, z) => acc + z.c50Db, 0) / Math.max(1, zones.length)).toFixed(1)
  );
  const avgDb = Math.round(
    zones.reduce((acc, z) => acc + z.db, 0) / Math.max(1, zones.length)
  );
  const slapBackZones = zones.filter((z) => z.slapBackCount > 0).length;
  const deadSpotZones = zones.filter((z) => z.isDeadSpot).length;

  const t = venue.targets;
  const rt60Ok = rt60 >= t.rt60Min && rt60 <= t.rt60Max;
  const clarityOk = avgClarityPct >= t.clarityMin;
  const zonesOk = slapBackZones <= t.maxSlapBack && deadSpotZones <= t.maxDeadSpots;
  const rumbleOk = rumbleDb <= t.maxRumbleDb;
  const allTargetsMet = rt60Ok && clarityOk && zonesOk && rumbleOk;

  // Score 0..100 & Prestige Stars 0..3
  const rt60Mid = (t.rt60Min + t.rt60Max) * 0.5;
  const rt60Span = Math.max(0.2, (t.rt60Max - t.rt60Min) * 0.5);
  const rt60Score = Math.max(0, 1 - Math.abs(rt60 - rt60Mid) / (rt60Span * 2.4)) * 28;
  const clarityScore = Math.min(1, avgClarityPct / Math.max(60, t.clarityMin + 10)) * 32;
  const zoneScore =
    Math.max(0, 1 - (slapBackZones * 0.45 + deadSpotZones * 0.45)) * 25;
  const rumbleScore =
    rumbleDb <= t.maxRumbleDb
      ? 15
      : Math.max(0, 15 - (rumbleDb - t.maxRumbleDb) * 0.9);
  const overallScore = Math.round(
    Math.min(100, rt60Score + clarityScore + zoneScore + rumbleScore)
  );

  let starsEarned = 0;
  if (allTargetsMet) {
    starsEarned = 1;
    if (overallScore >= 82 || avgClarityPct >= t.clarityMin + 5) starsEarned = 2;
    if (
      (overallScore >= 88 && panels.length <= venue.parPanels + 1) ||
      (overallScore >= 92 && panels.length <= venue.budgetPanels)
    ) {
      starsEarned = 3;
    }
  }

  // Build real-time Decibel Heat Map Grid
  const heatMap = computeHeatMapGrid(venue, rays);

  return {
    rays,
    zones,
    impulses,
    rt60: Number(rt60.toFixed(2)),
    avgClarityPct,
    avgC50Db,
    avgDb,
    rumbleDb,
    slapBackZones,
    deadSpotZones,
    rt60Ok,
    clarityOk,
    zonesOk,
    rumbleOk,
    allTargetsMet,
    overallScore,
    starsEarned,
    heatMap,
  };
}

function computeHeatMapGrid(venue: VenueConfig, rays: RaySegment[]): HeatMapGrid {
  const cols = 42;
  const rows = 22;
  const total = cols * rows;
  const db = new Float32Array(total);
  const lateRatio = new Float32Array(total);
  const inside = new Uint8Array(total);

  const cellW = venue.widthM / cols;
  const cellH = venue.heightM / rows;
  const sampleRadius = Math.max(cellW, cellH) * 1.45;

  for (let r = 0; r < rows; r++) {
    const py = (r + 0.5) * cellH;
    for (let c = 0; c < cols; c++) {
      const px = (c + 0.5) * cellW;
      const idx = r * cols + c;
      const p: Vec2 = { x: px, y: py };

      const inPoly = pointInPolygon(p, venue.polygon);
      if (!inPoly) {
        inside[idx] = 0;
        continue;
      }
      if (venue.balconySlab && pointInPolygon(p, venue.balconySlab)) {
        inside[idx] = 0;
        continue;
      }
      inside[idx] = 1;

      const directDist = dist(venue.stageSource, p);
      const directMs = (directDist / SPEED_OF_SOUND) * 1000;

      let earlyE = 0;
      let lateE = 0;
      let slapBoost = 0;

      for (let i = 0; i < rays.length; i++) {
        const ray = rays[i];
        // Quick AABB reject
        const minX = Math.min(ray.a.x, ray.b.x) - sampleRadius;
        const maxX = Math.max(ray.a.x, ray.b.x) + sampleRadius;
        if (px < minX || px > maxX) continue;
        const minY = Math.min(ray.a.y, ray.b.y) - sampleRadius;
        const maxY = Math.max(ray.a.y, ray.b.y) + sampleRadius;
        if (py < minY || py > maxY) continue;

        const seg = pointToSegment(p, ray.a, ray.b);
        if (seg.dist <= sampleRadius) {
          const w = 1 - seg.dist / sampleRadius;
          const hitDist = ray.startDistM + dist(ray.a, seg.closest);
          const delayMs = Math.max(0, (hitDist / SPEED_OF_SOUND) * 1000 - directMs);
          const e = ray.energy * w * (1 / (1 + hitDist * 0.045));
          if (delayMs <= SLAP_BACK_DELAY_MS) {
            earlyE += e;
          } else {
            lateE += e;
            if (!ray.diffused && ray.energy > 0.35) {
              slapBoost += e * 1.3;
            }
          }
        }
      }

      const tot = earlyE + lateE;
      db[idx] = tot > 0.01 ? Math.min(90, Math.max(48, 60 + 13 * Math.log10(tot * 3.2 + 0.1))) : 50;
      lateRatio[idx] = tot > 0.02 ? Math.min(1, (lateE + slapBoost) / (tot + 0.15)) : 0;
    }
  }

  return { cols, rows, widthM: venue.widthM, heightM: venue.heightM, db, lateRatio, inside };
}
