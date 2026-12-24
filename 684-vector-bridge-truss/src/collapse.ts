import {
  CollapseNode,
  DebrisBeam,
  Member,
  Node2D,
  SparkParticle,
  SplashParticle,
  TruckState,
  TrussSolution,
} from './types';

interface ActiveCollapseLink {
  a: number;
  b: number;
  restLen: number;
  type: 'road' | 'strut';
  broken: boolean;
  stressRatio: number;
  isTension: boolean;
}

export interface CollapseEvents {
  beamSnapped: boolean;
  splashed: boolean;
}

export class CollapseSimulation {
  nodes: CollapseNode[] = [];
  nodeMap = new Map<number, CollapseNode>();
  links: ActiveCollapseLink[] = [];
  debris: DebrisBeam[] = [];
  sparks: SparkParticle[] = [];
  splashes: SplashParticle[] = [];

  elapsed = 0;
  timeScale = 0.24; // Dramatic slow-motion on initial snap!
  shakeIntensity = 0;
  focusX = 0;
  focusY = 0;
  failureReason = '';

  init(
    origNodes: Node2D[],
    origMembers: Member[],
    solution: TrussSolution | null,
    snappedMemberId: number | null,
    truck: TruckState,
    reason: string,
  ): void {
    this.elapsed = 0;
    this.timeScale = 0.24;
    this.shakeIntensity = 0.55;
    this.failureReason = reason;
    this.nodes = [];
    this.nodeMap.clear();
    this.links = [];
    this.debris = [];
    this.sparks = [];
    this.splashes = [];

    // Create dynamic nodes initialized from deformed positions
    for (const nd of origNodes) {
      const disp = solution?.displacements.get(nd.id);
      const scaleVis = 2.6;
      const cn: CollapseNode = {
        id: nd.id,
        x: nd.x + (disp ? disp.ux * scaleVis : 0),
        y: nd.y + (disp ? disp.uy * scaleVis : 0),
        vx: 0,
        vy: nd.anchor ? 0 : -0.6,
        anchor: nd.anchor,
        splashed: false,
      };
      this.nodes.push(cn);
      this.nodeMap.set(nd.id, cn);
    }

    this.focusX = truck.x;
    this.focusY = truck.y;

    for (const m of origMembers) {
      const na = this.nodeMap.get(m.a);
      const nb = this.nodeMap.get(m.b);
      if (!na || !nb) continue;

      const mf = solution?.memberForces.get(m.id);
      const stressRatio = mf?.stressRatio ?? 0;
      const isTension = (mf?.axialForce ?? 0) >= 0;

      if (m.id === snappedMemberId) {
        // Snap this member immediately into 2 tumbling halves + bright weld-spark burst!
        this.spawnSnappedBeamDebris(na, nb, m.type, stressRatio, isTension);
        const mx = (na.x + nb.x) * 0.5;
        const my = (na.y + nb.y) * 0.5;
        this.focusX = (mx + truck.x) * 0.5;
        this.focusY = (my + truck.y) * 0.5;
        this.spawnSparks(mx, my, 28, isTension ? '#4ce4ff' : '#ff6b52');
        // Kick endpoints apart
        if (!na.anchor) {
          na.vy -= 1.8;
          na.vx -= (nb.x - na.x) * 0.35;
        }
        if (!nb.anchor) {
          nb.vy -= 1.8;
          nb.vx += (nb.x - na.x) * 0.35;
        }
      } else {
        this.links.push({
          a: m.a,
          b: m.b,
          restLen: Math.hypot(nb.x - na.x, nb.y - na.y),
          type: m.type,
          broken: false,
          stressRatio: Math.min(1, stressRatio),
          isTension,
        });
      }
    }

    // Release truck into free tumbling motion
    truck.falling = true;
    truck.vy = -1.2;
    truck.omega = (Math.random() > 0.5 ? 1 : -1) * 0.75 - 0.35;
  }

  step(
    rawDt: number,
    truck: TruckState,
    waterY: number,
    spanMeters: number,
  ): CollapseEvents {
    const events: CollapseEvents = { beamSnapped: false, splashed: false };

    this.elapsed += rawDt;
    // Ease timeScale from 0.24x slow-mo up to 0.68x over 2.4 seconds
    const ramp = Math.min(1, this.elapsed / 2.4);
    this.timeScale = 0.24 + ramp * 0.44;
    this.shakeIntensity = Math.max(0, this.shakeIntensity - rawDt * 0.75);

    const dt = Math.min(0.033, rawDt * this.timeScale);
    const gravity = -13.5;

    // Integrate collapse nodes
    for (const nd of this.nodes) {
      if (nd.anchor) continue;
      nd.vy += gravity * dt;
      nd.x += nd.vx * dt;
      nd.y += nd.vy * dt;
      // Water drag if submerged
      if (nd.y < waterY) {
        nd.vx *= 0.92;
        nd.vy *= 0.88;
        if (!nd.splashed) {
          nd.splashed = true;
          this.spawnSplash(nd.x, waterY, 10);
          events.splashed = true;
        }
      }
    }

    // Constraint solver iterations for remaining unbroken beams + cascading secondary snaps
    const subIters = 5;
    for (let it = 0; it < subIters; it++) {
      for (const link of this.links) {
        if (link.broken) continue;
        const na = this.nodeMap.get(link.a);
        const nb = this.nodeMap.get(link.b);
        if (!na || !nb) continue;

        const dx = nb.x - na.x;
        const dy = nb.y - na.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 1e-5) continue;

        const diff = (dist - link.restLen) / dist;
        const strain = Math.abs(dist - link.restLen) / Math.max(0.5, link.restLen);

        // Cascading secondary snap if overloaded during collapse
        if (it === 0 && strain > 0.12 && this.elapsed > 0.14) {
          link.broken = true;
          this.spawnSnappedBeamDebris(na, nb, link.type, 1.1, dist > link.restLen);
          this.spawnSparks((na.x + nb.x) * 0.5, (na.y + nb.y) * 0.5, 14, '#ffbe3d');
          events.beamSnapped = true;
          this.shakeIntensity = Math.min(0.45, this.shakeIntensity + 0.18);
          continue;
        }

        const nx = dx * diff * 0.5;
        const ny = dy * diff * 0.5;
        if (!na.anchor && !nb.anchor) {
          na.x += nx;
          na.y += ny;
          nb.x -= nx;
          nb.y -= ny;
        } else if (!na.anchor) {
          na.x += nx * 2;
          na.y += ny * 2;
        } else if (!nb.anchor) {
          nb.x -= nx * 2;
          nb.y -= ny * 2;
        }
      }
    }

    // Truck tumbling physics
    truck.vy += gravity * dt;
    truck.x += truck.vx * dt;
    truck.y += truck.vy * dt;
    truck.angle += truck.omega * dt;

    // Keep truck from passing through left/right rock cliff walls below road level
    if (truck.y < -0.3) {
      if (truck.x < 1.2) {
        truck.x = 1.2;
        truck.vx = Math.abs(truck.vx) * 0.4;
        truck.omega -= 0.4;
      } else if (truck.x > spanMeters - 1.2) {
        truck.x = spanMeters - 1.2;
        truck.vx = -Math.abs(truck.vx) * 0.4;
        truck.omega += 0.4;
      }
    }

    if (truck.y < waterY + 0.4) {
      truck.vx *= 0.91;
      truck.vy *= 0.85;
      truck.omega *= 0.92;
      if (!truck.splashed) {
        truck.splashed = true;
        this.spawnSplash(truck.x, waterY, 26);
        events.splashed = true;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
      }
    }

    // Smooth camera focus follows truck
    this.focusX += (truck.x - this.focusX) * Math.min(1, rawDt * 4.5);
    this.focusY += (Math.max(waterY + 1.5, truck.y) - this.focusY) * Math.min(1, rawDt * 4.5);

    // Update tumbling beam debris
    for (const d of this.debris) {
      d.vy += gravity * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.angle += d.omega * dt;
      if (d.y < waterY) {
        d.vx *= 0.9;
        d.vy *= 0.86;
        d.omega *= 0.9;
        if (!d.splashed) {
          d.splashed = true;
          this.spawnSplash(d.x, waterY, 8);
          events.splashed = true;
        }
      }
    }

    // Update sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      p.vy += gravity * 0.55 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Update water splashes
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.splashes.splice(i, 1);
        continue;
      }
      s.vy += gravity * 0.75 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }

    return events;
  }

  private spawnSnappedBeamDebris(
    na: CollapseNode,
    nb: CollapseNode,
    type: 'road' | 'strut',
    stressRatio: number,
    isTension: boolean,
  ): void {
    const dx = nb.x - na.x;
    const dy = nb.y - na.y;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const halfLen = len * 0.48;

    const q1x = na.x + dx * 0.25;
    const q1y = na.y + dy * 0.25;
    const q2x = na.x + dx * 0.75;
    const q2y = na.y + dy * 0.75;

    this.debris.push(
      {
        x: q1x,
        y: q1y,
        vx: -dx * 0.45 + (Math.random() - 0.5) * 1.4,
        vy: 1.5 + Math.random() * 1.6,
        angle,
        omega: -2.8 - Math.random() * 2.5,
        length: halfLen,
        type,
        stressRatio,
        isTension,
        splashed: false,
      },
      {
        x: q2x,
        y: q2y,
        vx: dx * 0.45 + (Math.random() - 0.5) * 1.4,
        vy: 1.5 + Math.random() * 1.6,
        angle,
        omega: 2.8 + Math.random() * 2.5,
        length: halfLen,
        type,
        stressRatio,
        isTension,
        splashed: false,
      },
    );
  }

  spawnSparks(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 7.5;
      const maxLife = 0.35 + Math.random() * 0.55;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + 1.8,
        life: maxLife,
        maxLife,
        color: i % 3 === 0 ? '#ffffff' : color,
        size: 1.8 + Math.random() * 2.4,
      });
    }
  }

  spawnSplash(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 5.2;
      const up = 2.5 + Math.random() * 5.8;
      const maxLife = 0.55 + Math.random() * 0.65;
      this.splashes.push({
        x: x + (Math.random() - 0.5) * 0.9,
        y: y + 0.15,
        vx: spread,
        vy: up,
        life: maxLife,
        maxLife,
        radius: 2.2 + Math.random() * 4.0,
      });
    }
  }
}
