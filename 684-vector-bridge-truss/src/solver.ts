import {
  JointEquilibriumInfo,
  JointForceComponent,
  Member,
  MemberForceResult,
  Node2D,
  TrussSolution,
} from './types';
import { MATERIAL_SPEC } from './levels';

export interface ExternalLoad {
  nodeId: number;
  fx: number; // kN (+ right)
  fy: number; // kN (+ up, so gravity is negative)
}

/**
 * Solves a 2D pin-jointed truss using the Direct Stiffness Method (DSM).
 * Every member contributes its exact 4x4 stiffness matrix using cos(theta) and sin(theta).
 * At every free joint, the solution enforces static equilibrium:
 *   sum(F_i * cos(theta_i)) + F_ext_x = 0
 *   sum(F_i * sin(theta_i)) + F_ext_y = 0
 */
export function solveTruss(
  nodes: Node2D[],
  members: Member[],
  externalLoads: ExternalLoad[] = [],
  includeDeadLoad = true,
): TrussSolution {
  const n = nodes.length;
  const dof = n * 2;
  const nodeIndex = new Map<number, number>();
  nodes.forEach((nd, i) => nodeIndex.set(nd.id, i));

  // Build global stiffness matrix K (flattened dof x dof) and load vector F
  const K = new Float64Array(dof * dof);
  const F = new Float64Array(dof);

  // Add external nodal loads (e.g., moving truck axle loads)
  for (const load of externalLoads) {
    const idx = nodeIndex.get(load.nodeId);
    if (idx === undefined) continue;
    F[idx * 2] += load.fx;
    F[idx * 2 + 1] += load.fy;
  }

  // Track active members & assemble stiffness + dead loads
  const activeMembers = members.filter((m) => !m.broken);

  for (const m of activeMembers) {
    const ia = nodeIndex.get(m.a);
    const ib = nodeIndex.get(m.b);
    if (ia === undefined || ib === undefined) continue;

    const na = nodes[ia];
    const nb = nodes[ib];
    const dx = nb.x - na.x;
    const dy = nb.y - na.y;
    const L = Math.hypot(dx, dy);
    if (L < 1e-5) continue;

    const c = dx / L; // cos(theta)
    const s = dy / L; // sin(theta)
    const spec = MATERIAL_SPEC[m.type];
    const k = spec.EA / L;

    const cc = c * c * k;
    const cs = c * s * k;
    const ss = s * s * k;

    const d = [ia * 2, ia * 2 + 1, ib * 2, ib * 2 + 1];
    const ke = [
      cc, cs, -cc, -cs,
      cs, ss, -cs, -ss,
      -cc, -cs, cc, cs,
      -cs, -ss, cs, ss,
    ];

    for (let r = 0; r < 4; r++) {
      const rowOff = d[r] * dof;
      for (let col = 0; col < 4; col++) {
        K[rowOff + d[col]] += ke[r * 4 + col];
      }
    }

    // Dead weight (self-weight of beam distributed equally to both endpoints)
    if (includeDeadLoad) {
      const halfWeight = 0.5 * spec.weightPerMeter * L;
      F[ia * 2 + 1] -= halfWeight;
      F[ib * 2 + 1] -= halfWeight;
    }
  }

  // Keep a copy of unrestrained K*u for reaction calculation, and apply tiny regularization
  // to free DOFs so kinematic mechanisms (unbraced squares/cantilevers) deflect heavily
  // and snap naturally instead of producing singular matrix NaNs.
  const Korig = new Float64Array(K);
  const Forig = new Float64Array(F);

  const freeDofs: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!nodes[i].anchor) {
      freeDofs.push(i * 2, i * 2 + 1);
      // Small soft-spring regularization (equivalent to 1.5 kN/m)
      K[i * 2 * dof + i * 2] += 1.5;
      K[(i * 2 + 1) * dof + (i * 2 + 1)] += 1.5;
    }
  }

  // Solve reduced linear system K_ff * u_f = F_f via Gaussian elimination with partial pivoting
  const u = new Float64Array(dof);
  const nf = freeDofs.length;

  if (nf > 0) {
    const A = new Float64Array(nf * nf);
    const b = new Float64Array(nf);

    for (let r = 0; r < nf; r++) {
      const gr = freeDofs[r];
      b[r] = F[gr];
      const grOff = gr * dof;
      const rOff = r * nf;
      for (let c = 0; c < nf; c++) {
        A[rOff + c] = K[grOff + freeDofs[c]];
      }
    }

    const x = solveLinearSystem(A, b, nf);
    for (let r = 0; r < nf; r++) {
      const val = x[r];
      u[freeDofs[r]] = Number.isFinite(val) ? Math.max(-5, Math.min(5, val)) : 0;
    }
  }

  // Compute displacements map
  const displacements = new Map<number, { ux: number; uy: number }>();
  for (let i = 0; i < n; i++) {
    displacements.set(nodes[i].id, {
      ux: u[i * 2],
      uy: u[i * 2 + 1],
    });
  }

  // Compute anchor reactions R = Korig * u - Forig
  const reactions = new Map<number, { rx: number; ry: number }>();
  for (let i = 0; i < n; i++) {
    if (!nodes[i].anchor) continue;
    let rx = -Forig[i * 2];
    let ry = -Forig[i * 2 + 1];
    const r0 = i * 2 * dof;
    const r1 = (i * 2 + 1) * dof;
    for (let c = 0; c < dof; c++) {
      rx += Korig[r0 + c] * u[c];
      ry += Korig[r1 + c] * u[c];
    }
    reactions.set(nodes[i].id, { rx, ry });
  }

  // Compute axial force and stress ratio for each member
  const memberForces = new Map<number, MemberForceResult>();
  let maxStressRatio = 0;
  let mostStressedMemberId: number | null = null;

  for (const m of activeMembers) {
    const ia = nodeIndex.get(m.a);
    const ib = nodeIndex.get(m.b);
    if (ia === undefined || ib === undefined) continue;

    const na = nodes[ia];
    const nb = nodes[ib];
    const dx = nb.x - na.x;
    const dy = nb.y - na.y;
    const L = Math.hypot(dx, dy);
    if (L < 1e-5) continue;

    const c = dx / L;
    const s = dy / L;
    const spec = MATERIAL_SPEC[m.type];

    // Elongation = (u_xb - u_xa)*cos(theta) + (u_yb - u_ya)*sin(theta)
    const dux = u[ib * 2] - u[ia * 2];
    const duy = u[ib * 2 + 1] - u[ia * 2 + 1];
    const elongation = dux * c + duy * s;
    const axialForce = (spec.EA / L) * elongation; // + Tension, - Compression

    // Euler buckling penalty for long slender members in compression
    const slendernessFactor = Math.max(0.45, Math.min(1.0, 4.2 / Math.max(2.5, L)));
    const capacity =
      axialForce >= 0
        ? spec.tensionCapacity
        : spec.compressionCapacity * slendernessFactor;

    // Also penalize excessive nodal sag (mechanism collapse)
    const maxDefl = Math.max(
      Math.hypot(u[ia * 2], u[ia * 2 + 1]),
      Math.hypot(u[ib * 2], u[ib * 2 + 1]),
    );
    const mechanismPenalty = maxDefl > 0.45 ? (maxDefl - 0.45) * 2.2 : 0;

    const stressRatio = Math.abs(axialForce) / capacity + mechanismPenalty;

    memberForces.set(m.id, {
      memberId: m.id,
      axialForce,
      stressRatio,
      capacity,
      angleRad: Math.atan2(dy, dx),
      length: L,
    });

    if (stressRatio > maxStressRatio) {
      maxStressRatio = stressRatio;
      mostStressedMemberId = m.id;
    }
  }

  // Build per-joint equilibrium breakdown (for live sin(theta)/cos(theta) CAD inspector)
  const jointInfo = new Map<number, JointEquilibriumInfo>();
  for (let i = 0; i < n; i++) {
    const nd = nodes[i];
    const components: JointForceComponent[] = [];
    let sumFx = Forig[i * 2];
    let sumFy = Forig[i * 2 + 1];
    const react = reactions.get(nd.id) ?? { rx: 0, ry: 0 };
    sumFx += react.rx;
    sumFy += react.ry;

    for (const m of activeMembers) {
      if (m.a !== nd.id && m.b !== nd.id) continue;
      const mf = memberForces.get(m.id);
      if (!mf) continue;
      const otherId = m.a === nd.id ? m.b : m.a;
      const otherIdx = nodeIndex.get(otherId);
      if (otherIdx === undefined) continue;
      const other = nodes[otherIdx];

      const dx = other.x - nd.x;
      const dy = other.y - nd.y;
      const L = Math.hypot(dx, dy);
      if (L < 1e-5) continue;

      const cosTheta = dx / L;
      const sinTheta = dy / L;
      let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (angleDeg < 0) angleDeg += 360;

      // Positive axial force (Tension) pulls the joint toward the other node;
      // Negative axial force (Compression) pushes the joint away from the other node.
      const fx = mf.axialForce * cosTheta;
      const fy = mf.axialForce * sinTheta;
      sumFx += fx;
      sumFy += fy;

      components.push({
        memberId: m.id,
        otherNodeId: otherId,
        angleDeg,
        cosTheta,
        sinTheta,
        axialForce: mf.axialForce,
        fx,
        fy,
        stressRatio: mf.stressRatio,
      });
    }

    jointInfo.set(nd.id, {
      nodeId: nd.id,
      isAnchor: nd.anchor,
      components,
      extFx: Forig[i * 2],
      extFy: Forig[i * 2 + 1],
      reactFx: react.rx,
      reactFy: react.ry,
      sumFx,
      sumFy,
    });
  }

  return {
    displacements,
    memberForces,
    jointInfo,
    maxStressRatio,
    mostStressedMemberId,
    reactions,
  };
}

function solveLinearSystem(A: Float64Array, b: Float64Array, n: number): Float64Array {
  const x = new Float64Array(n);

  for (let col = 0; col < n; col++) {
    // Partial pivoting
    let pivotRow = col;
    let maxVal = Math.abs(A[col * n + col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(A[r * n + col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }

    if (maxVal < 1e-12) continue;

    if (pivotRow !== col) {
      for (let k = col; k < n; k++) {
        const tmp = A[col * n + k];
        A[col * n + k] = A[pivotRow * n + k];
        A[pivotRow * n + k] = tmp;
      }
      const tb = b[col];
      b[col] = b[pivotRow];
      b[pivotRow] = tb;
    }

    const pivot = A[col * n + col];
    for (let r = col + 1; r < n; r++) {
      const factor = A[r * n + col] / pivot;
      if (Math.abs(factor) < 1e-15) continue;
      A[r * n + col] = 0;
      const rOff = r * n;
      const cOff = col * n;
      for (let k = col + 1; k < n; k++) {
        A[rOff + k] -= factor * A[cOff + k];
      }
      b[r] -= factor * b[col];
    }
  }

  // Back substitution
  for (let r = n - 1; r >= 0; r--) {
    let sum = b[r];
    const rOff = r * n;
    for (let k = r + 1; k < n; k++) {
      sum -= A[rOff + k] * x[k];
    }
    const diag = A[rOff + r];
    x[r] = Math.abs(diag) > 1e-12 ? sum / diag : 0;
  }

  return x;
}

export function computeBridgeCost(nodes: Node2D[], members: Member[]): number {
  const nodeMap = new Map<number, Node2D>();
  nodes.forEach((n) => nodeMap.set(n.id, n));
  let total = 0;
  for (const m of members) {
    const a = nodeMap.get(m.a);
    const b = nodeMap.get(m.b);
    if (!a || !b) continue;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    total += len * MATERIAL_SPEC[m.type].costPerMeter;
  }
  return Math.round(total);
}
