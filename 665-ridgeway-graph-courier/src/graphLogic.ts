import type { EdgeDef, EulerAnalysis, FrontierEntry, FrontierState, LevelDef } from './types';

export function getEdgeOtherNode(edge: EdgeDef, nodeId: string): string | null {
  if (edge.from === nodeId) return edge.to;
  if (edge.to === nodeId) return edge.from;
  return null;
}

export function isEdgeBlocked(edge: EdgeDef, clearedEdgeIds: Set<string>): boolean {
  return Boolean(edge.crosswindCost && edge.crosswindCost > 0 && !clearedEdgeIds.has(edge.id));
}

/**
 * Computes the current Dijkstra frontier from the set of settled nodes and their finalized distances.
 */
export function computeFrontier(
  level: LevelDef,
  settledDistances: Map<string, number>,
  clearedEdgeIds: Set<string>
): FrontierState {
  const entries = new Map<string, FrontierEntry>();

  for (const edge of level.edges) {
    if (isEdgeBlocked(edge, clearedEdgeIds)) continue;

    const fromSettled = settledDistances.has(edge.from);
    const toSettled = settledDistances.has(edge.to);

    if (fromSettled && !toSettled) {
      const candDist = (settledDistances.get(edge.from) ?? Infinity) + edge.weight;
      const existing = entries.get(edge.to);
      if (!existing || candDist < existing.distance) {
        entries.set(edge.to, {
          nodeId: edge.to,
          distance: candDist,
          parentNodeId: edge.from,
          parentEdgeId: edge.id,
        });
      }
    } else if (toSettled && !fromSettled) {
      const candDist = (settledDistances.get(edge.to) ?? Infinity) + edge.weight;
      const existing = entries.get(edge.from);
      if (!existing || candDist < existing.distance) {
        entries.set(edge.from, {
          nodeId: edge.from,
          distance: candDist,
          parentNodeId: edge.to,
          parentEdgeId: edge.id,
        });
      }
    }
  }

  let minDistance = Infinity;
  for (const entry of entries.values()) {
    if (entry.distance < minDistance) {
      minDistance = entry.distance;
    }
  }

  const optimalFrontierIds = new Set<string>();
  if (minDistance < Infinity) {
    for (const entry of entries.values()) {
      if (entry.distance === minDistance) {
        optimalFrontierIds.add(entry.nodeId);
      }
    }
  }

  return { entries, minDistance, optimalFrontierIds };
}

/**
 * Reconstructs the shortest path from startId to targetId using parent pointers.
 */
export function reconstructShortestPath(
  parentNodeMap: Map<string, string>,
  startId: string,
  targetId: string
): string[] {
  const path: string[] = [];
  let cur: string | undefined = targetId;
  const guard = new Set<string>();
  while (cur && !guard.has(cur)) {
    guard.add(cur);
    path.push(cur);
    if (cur === startId) break;
    cur = parentNodeMap.get(cur);
  }
  path.reverse();
  return path;
}

/**
 * Computes exact vertex degrees and Euler feasibility for the full island bridge network.
 */
export function analyzeEuler(level: LevelDef): EulerAnalysis {
  const degrees = new Map<string, number>();
  for (const n of level.nodes) {
    degrees.set(n.id, 0);
  }
  for (const e of level.edges) {
    degrees.set(e.from, (degrees.get(e.from) ?? 0) + 1);
    degrees.set(e.to, (degrees.get(e.to) ?? 0) + 1);
  }

  const oddNodeIds: string[] = [];
  for (const n of level.nodes) {
    if ((degrees.get(n.id) ?? 0) % 2 === 1) {
      oddNodeIds.push(n.id);
    }
  }

  return {
    degrees,
    oddNodeIds,
    isPossible: oddNodeIds.length === 0 || oddNodeIds.length === 2,
    isCircuit: oddNodeIds.length === 0,
  };
}

/**
 * Returns all uncrossed edges incident to nodeId during Phase 2B Euler inspection.
 */
export function getIncidentUncrossedEdges(
  level: LevelDef,
  nodeId: string,
  crossedEdgeIds: Set<string>
): EdgeDef[] {
  return level.edges.filter(
    (e) => !crossedEdgeIds.has(e.id) && (e.from === nodeId || e.to === nodeId)
  );
}
