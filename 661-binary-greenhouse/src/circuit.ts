import type {
  GateType,
  LevelDef,
  PinRef,
  PlacedGate,
  TruthRowResult,
  Wire,
  WireValidationResult,
} from './types';

export function gateInputCount(type: GateType): number {
  return type === 'NOT' ? 1 : 2;
}

export function isOutputPin(pin: PinRef): boolean {
  return pin.kind === 'board_in' || pin.kind === 'gate_out';
}

export function isInputPin(pin: PinRef): boolean {
  return pin.kind === 'gate_in' || pin.kind === 'board_out';
}

export function pinKey(pin: PinRef): string {
  return `${pin.kind}:${pin.nodeId}:${pin.pinIndex}`;
}

export function pinsEqual(a: PinRef, b: PinRef): boolean {
  return a.kind === b.kind && a.nodeId === b.nodeId && a.pinIndex === b.pinIndex;
}

export function evaluateGate(type: GateType, inputs: number[]): number {
  const a = inputs[0] ? 1 : 0;
  const b = inputs[1] ? 1 : 0;
  switch (type) {
    case 'AND':
      return a && b ? 1 : 0;
    case 'OR':
      return a || b ? 1 : 0;
    case 'NOT':
      return a ? 0 : 1;
    case 'XOR':
      return a !== b ? 1 : 0;
    case 'NAND':
      return a && b ? 0 : 1;
  }
}

/**
 * Checks whether adding a directed wire from -> to would introduce a cycle
 * in the gate dependency graph.
 */
function createsCycle(fromNodeId: string, toNodeId: string, wires: Wire[]): boolean {
  if (fromNodeId === toNodeId) return true;
  // Build adjacency: source gate -> target gates
  const adj = new Map<string, string[]>();
  for (const w of wires) {
    if (w.from.kind === 'gate_out' && w.to.kind === 'gate_in') {
      const list = adj.get(w.from.nodeId) ?? [];
      list.push(w.to.nodeId);
      adj.set(w.from.nodeId, list);
    }
  }
  // Check if fromNodeId is reachable starting from toNodeId
  const visited = new Set<string>();
  const stack = [toNodeId];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === fromNodeId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    const nexts = adj.get(curr);
    if (nexts) {
      for (const n of nexts) stack.push(n);
    }
  }
  return false;
}

export function validateWireConnection(
  a: PinRef,
  b: PinRef,
  wires: Wire[],
): WireValidationResult {
  if (pinsEqual(a, b)) {
    return { ok: false, reason: 'self_loop', message: 'SAME PIN' };
  }
  const aOut = isOutputPin(a);
  const bOut = isOutputPin(b);

  if (aOut && bOut) {
    return {
      ok: false,
      reason: 'short_circuit',
      message: 'SHORT CIRCUIT: OUT → OUT',
    };
  }
  if (!aOut && !bOut) {
    return {
      ok: false,
      reason: 'input_to_input',
      message: 'NO DRIVER: IN → IN',
    };
  }

  const from = aOut ? a : b;
  const to = aOut ? b : a;

  if (from.kind === 'gate_out' && to.kind === 'gate_in') {
    if (from.nodeId === to.nodeId) {
      return {
        ok: false,
        reason: 'self_loop',
        message: 'SHORT CIRCUIT: SELF LOOP',
      };
    }
    if (createsCycle(from.nodeId, to.nodeId, wires)) {
      return {
        ok: false,
        reason: 'feedback_loop',
        message: 'SHORT CIRCUIT: FEEDBACK LOOP',
      };
    }
  }

  // Duplicate exact wire check
  if (wires.some((w) => pinsEqual(w.from, from) && pinsEqual(w.to, to))) {
    return {
      ok: false,
      reason: 'duplicate',
      message: 'ALREADY CONNECTED',
    };
  }

  return {
    ok: true,
    normalizedFrom: from,
    normalizedTo: to,
  };
}

export interface CircuitSnapshot {
  /** Signal value (0 or 1) for every driven pinKey */
  pinValues: Map<string, number>;
  /** Whether a pin has an active driving connection */
  drivenPins: Set<string>;
  /** Signal value (0 or 1) per wire.id */
  wireValues: Map<string, number>;
  /** Output node values (0 or 1) indexed by level.outputs order */
  outputValues: number[];
  /** Whether each output node is actually wired */
  outputDriven: boolean[];
}

export function evaluateCircuit(
  level: LevelDef,
  inputBits: number[],
  gates: PlacedGate[],
  wires: Wire[],
): CircuitSnapshot {
  const pinValues = new Map<string, number>();
  const drivenPins = new Set<string>();
  const wireValues = new Map<string, number>();

  // Seed board inputs
  for (let i = 0; i < level.inputs.length; i++) {
    const val = inputBits[i] ? 1 : 0;
    const key = pinKey({ kind: 'board_in', nodeId: String(i), pinIndex: 0 });
    pinValues.set(key, val);
    drivenPins.add(key);
  }

  // Map incoming wire per input pin
  const incomingWire = new Map<string, Wire>();
  for (const w of wires) {
    incomingWire.set(pinKey(w.to), w);
  }

  // Topological / iterative relaxation (DAG is acyclic, at most gates.length + 2 passes)
  const maxPasses = Math.max(2, gates.length + 2);
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;

    // Propagate along wires
    for (const w of wires) {
      const fromKey = pinKey(w.from);
      const toKey = pinKey(w.to);
      if (drivenPins.has(fromKey)) {
        const val = pinValues.get(fromKey) ?? 0;
        if (pinValues.get(toKey) !== val || !drivenPins.has(toKey)) {
          pinValues.set(toKey, val);
          drivenPins.add(toKey);
          changed = true;
        }
        wireValues.set(w.id, val);
      } else {
        wireValues.set(w.id, 0);
      }
    }

    // Evaluate gates
    for (const g of gates) {
      const count = gateInputCount(g.type);
      const inVals: number[] = [];
      let anyDriven = false;
      for (let i = 0; i < count; i++) {
        const k = pinKey({ kind: 'gate_in', nodeId: g.id, pinIndex: i });
        if (drivenPins.has(k)) {
          anyDriven = true;
          inVals.push(pinValues.get(k) ?? 0);
        } else {
          inVals.push(0);
        }
      }
      const outKey = pinKey({ kind: 'gate_out', nodeId: g.id, pinIndex: 0 });
      const outVal = evaluateGate(g.type, inVals);
      // Gate output is always logically driven when placed (with floating inputs treated as 0)
      if (pinValues.get(outKey) !== outVal || !drivenPins.has(outKey)) {
        pinValues.set(outKey, outVal);
        drivenPins.add(outKey);
        changed = true;
      }
      void anyDriven;
    }

    if (!changed) break;
  }

  const outputValues: number[] = [];
  const outputDriven: boolean[] = [];
  for (let i = 0; i < level.outputs.length; i++) {
    const key = pinKey({ kind: 'board_out', nodeId: String(i), pinIndex: 0 });
    const isWired = incomingWire.has(key) && drivenPins.has(key);
    outputDriven.push(isWired);
    outputValues.push(isWired ? (pinValues.get(key) ?? 0) : 0);
  }

  return { pinValues, drivenPins, wireValues, outputValues, outputDriven };
}

export function generateInputCombinations(numInputs: number): number[][] {
  const total = 1 << numInputs;
  const rows: number[][] = [];
  for (let mask = 0; mask < total; mask++) {
    const bits: number[] = [];
    for (let i = 0; i < numInputs; i++) {
      bits.push((mask >> (numInputs - 1 - i)) & 1);
    }
    rows.push(bits);
  }
  return rows;
}

export function evaluateTruthTable(
  level: LevelDef,
  gates: PlacedGate[],
  wires: Wire[],
): TruthRowResult[] {
  const combos = generateInputCombinations(level.inputs.length);
  return combos.map((inputs) => {
    const expected = level.evaluateExpected(inputs);
    const snap = evaluateCircuit(level, inputs, gates, wires);
    const allDriven = snap.outputDriven.every(Boolean);
    const passed =
      allDriven &&
      expected.length === snap.outputValues.length &&
      expected.every((v, idx) => v === snap.outputValues[idx]);
    return {
      inputs,
      expected,
      actual: snap.outputValues,
      passed,
    };
  });
}

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Computes a clean orthogonal PCB trace with 45-degree chamfered corners
 * between two pin coordinates, with a slight lane offset per wire index to reduce overlap.
 */
export function computePcbTrace(
  start: Point2D,
  end: Point2D,
  laneOffset = 0,
): Point2D[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  // Almost straight horizontal line
  if (Math.abs(dy) < 4 && dx > 0) {
    return [start, end];
  }

  const stub = 18;
  const chamfer = Math.min(12, Math.abs(dy) * 0.35);

  if (dx >= stub * 2 + 8) {
    // Forward Manhattan route with 45-deg chamfers
    const midX = start.x + dx * 0.5 + laneOffset;
    const clampedMidX = Math.max(start.x + stub, Math.min(end.x - stub, midX));
    const dirY = dy >= 0 ? 1 : -1;
    const c = Math.min(chamfer, Math.abs(clampedMidX - start.x) * 0.4, Math.abs(end.x - clampedMidX) * 0.4);
    if (c < 3) {
      return [
        start,
        { x: clampedMidX, y: start.y },
        { x: clampedMidX, y: end.y },
        end,
      ];
    }
    return [
      start,
      { x: clampedMidX - c, y: start.y },
      { x: clampedMidX, y: start.y + dirY * c },
      { x: clampedMidX, y: end.y - dirY * c },
      { x: clampedMidX + c, y: end.y },
      end,
    ];
  } else {
    // Wrap-around route when target is to the left or very close horizontally
    const routeY =
      Math.abs(dy) > 36
        ? (start.y + end.y) * 0.5 + laneOffset
        : start.y + (dy >= 0 ? 44 : -44) + laneOffset;
    const x1 = start.x + stub;
    const x2 = end.x - stub;
    return [
      start,
      { x: x1, y: start.y },
      { x: x1, y: routeY },
      { x: x2, y: routeY },
      { x: x2, y: end.y },
      end,
    ];
  }
}

export function tracePixelLength(pts: Point2D[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

export function distanceToPolyline(p: Point2D, pts: Point2D[]): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const l2 = vx * vx + vy * vy;
    let t = 0;
    if (l2 > 0) {
      t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2));
    }
    const px = a.x + t * vx;
    const py = a.y + t * vy;
    const d = Math.hypot(p.x - px, p.y - py);
    if (d < best) best = d;
  }
  return best;
}
