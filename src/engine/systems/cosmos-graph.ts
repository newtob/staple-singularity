// owned by T09
import { REGION_MAX_EDGES, REGION_MIN_EDGES } from "../constants";
import type { Edge, Region } from "../state";

type Point = { readonly x: number; readonly y: number };

const EPS = 1e-9;
/** A vertex this close to a candidate edge makes the edge ambiguous to draw, so it is rejected. */
const VERTEX_CLEARANCE = 1e-3;

function orient(a: Point, b: Point, c: Point): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/** True when segments ab and cd cross at an interior point. Shared endpoints do not count. */
export function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const d1 = orient(a, b, c);
  const d2 = orient(a, b, d);
  const d3 = orient(c, d, a);
  const d4 = orient(c, d, b);
  return ((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS));
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const u = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  return Math.hypot(p.x - (a.x + u * dx), p.y - (a.y + u * dy));
}

function labelComponents(n: number, edges: readonly Edge[]): number[] {
  const label: number[] = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => {
    let root = i;
    while ((label[root] ?? root) !== root) root = label[root] ?? root;
    return root;
  };
  for (const { a, b } of edges) label[find(a)] = find(b);
  return label.map((_, i) => find(i));
}

/**
 * Greedy planar graph: candidate pairs are tried shortest first (a Delaunay-like nearest-neighbour set) and kept when
 * they cross no kept edge and neither end is full. Planarity holds by construction. A repair pass then joins any
 * components and lifts every node to the minimum degree, again without crossings.
 */
export function generateEdges(regions: readonly Region[]): Edge[] {
  const n = regions.length;
  const degree: number[] = new Array<number>(n).fill(0);
  const edges: Edge[] = [];
  const kept = new Set<string>();
  const key = (a: number, b: number): string => (a < b ? `${a}:${b}` : `${b}:${a}`);

  const pairs: { a: number; b: number; d: number }[] = [];
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      const p = regions[a];
      const q = regions[b];
      if (p !== undefined && q !== undefined) pairs.push({ a, b, d: Math.hypot(p.x - q.x, p.y - q.y) });
    }
  }
  pairs.sort((u, v) => u.d - v.d || u.a - v.a || u.b - v.b);

  const isFree = (a: number, b: number): boolean => {
    const p = regions[a];
    const q = regions[b];
    if (p === undefined || q === undefined || kept.has(key(a, b))) return false;
    for (const e of edges) {
      const c = regions[e.a];
      const d = regions[e.b];
      if (c === undefined || d === undefined) continue;
      if (e.a !== a && e.a !== b && e.b !== a && e.b !== b && segmentsCross(p, q, c, d)) return false;
    }
    return regions.every((r) => r.id === a || r.id === b || distanceToSegment(r, p, q) > VERTEX_CLEARANCE);
  };
  const add = (a: number, b: number, d: number): void => {
    kept.add(key(a, b));
    edges.push({ a, b, length: d });
    degree[a] = (degree[a] ?? 0) + 1;
    degree[b] = (degree[b] ?? 0) + 1;
  };

  for (const { a, b, d } of pairs) {
    if ((degree[a] ?? 0) >= REGION_MAX_EDGES || (degree[b] ?? 0) >= REGION_MAX_EDGES) continue;
    if (isFree(a, b)) add(a, b, d);
  }

  // Repair: connect components, then lift low-degree nodes. Both respect the crossing rule and the degree cap.
  for (let pass = 0; pass < n; pass++) {
    const component = labelComponents(n, edges);
    const isConnected = component.every((c) => c === component[0]);
    const hasLow = degree.some((deg) => deg < REGION_MIN_EDGES);
    if (isConnected && !hasLow) break;
    const wantsEdge = (a: number, b: number): boolean =>
      (degree[a] ?? 0) < REGION_MAX_EDGES &&
      (degree[b] ?? 0) < REGION_MAX_EDGES &&
      ((!isConnected && component[a] !== component[b]) ||
        (degree[a] ?? 0) < REGION_MIN_EDGES ||
        (degree[b] ?? 0) < REGION_MIN_EDGES);
    const next = pairs.find(({ a, b }) => wantsEdge(a, b) && isFree(a, b));
    if (next === undefined) break;
    add(next.a, next.b, next.d);
  }
  return edges;
}
