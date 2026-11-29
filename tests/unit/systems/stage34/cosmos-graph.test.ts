import { describe, expect, it } from "vitest";
import { REGION_COUNT, REGION_MAX_EDGES, REGION_MIN_EDGES } from "../../../../src/engine/constants";
import { createInitialState, createPrestige } from "../../../../src/engine/state";
import { generateEdges, segmentsCross } from "../../../../src/engine/systems/cosmos-graph";

const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);

describe("cosmos graph over 50 seeds", () => {
  it("is deterministic per seed", () => {
    const a = createInitialState(3, createPrestige()).cosmos;
    const b = createInitialState(3, createPrestige()).cosmos;
    expect(a).toEqual(b);
    expect(createInitialState(4, createPrestige()).cosmos.regions).not.toEqual(a.regions);
  });

  it("has 40 regions and 2 to 5 edges per node", () => {
    for (const seed of SEEDS) {
      const { regions, edges } = createInitialState(seed, createPrestige()).cosmos;
      expect(regions).toHaveLength(REGION_COUNT);
      const degree = regions.map(() => 0);
      for (const e of edges) {
        degree[e.a] = (degree[e.a] ?? 0) + 1;
        degree[e.b] = (degree[e.b] ?? 0) + 1;
      }
      for (const d of degree) {
        expect(d).toBeGreaterThanOrEqual(REGION_MIN_EDGES);
        expect(d).toBeLessThanOrEqual(REGION_MAX_EDGES);
      }
    }
  });

  it("is connected", () => {
    for (const seed of SEEDS) {
      const { regions, edges } = createInitialState(seed, createPrestige()).cosmos;
      const seen = new Set<number>([0]);
      const queue = [0];
      for (let head = 0; head < queue.length; head++) {
        const cur = queue[head];
        for (const { a, b } of edges) {
          const other = a === cur ? b : b === cur ? a : undefined;
          if (other !== undefined && !seen.has(other)) {
            seen.add(other);
            queue.push(other);
          }
        }
      }
      expect(seen.size, `seed ${seed}`).toBe(regions.length);
    }
  });

  it("has no crossing edges, no duplicates, and true lengths", () => {
    for (const seed of SEEDS) {
      const { regions, edges } = createInitialState(seed, createPrestige()).cosmos;
      const keys = new Set(edges.map((e) => `${e.a}:${e.b}`));
      expect(keys.size).toBe(edges.length);
      for (const e of edges) {
        const p = regions[e.a];
        const q = regions[e.b];
        expect(p).toBeDefined();
        expect(q).toBeDefined();
        if (p && q) expect(e.length).toBeCloseTo(Math.hypot(p.x - q.x, p.y - q.y), 12);
      }
      for (let i = 0; i < edges.length; i++) {
        for (let j = i + 1; j < edges.length; j++) {
          const e = edges[i];
          const f = edges[j];
          if (!e || !f) continue;
          const [p, q, r, s] = [regions[e.a], regions[e.b], regions[f.a], regions[f.b]];
          if (p && q && r && s) expect(segmentsCross(p, q, r, s), `seed ${seed}: ${i} x ${j}`).toBe(false);
        }
      }
    }
  });
});

describe("segmentsCross", () => {
  it("detects an X, ignores shared endpoints and parallel lines", () => {
    expect(segmentsCross({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 0 })).toBe(true);
    expect(segmentsCross({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 0 })).toBe(false);
    expect(segmentsCross({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 })).toBe(false);
  });
});

describe("generateEdges on odd inputs", () => {
  it("handles tiny and collinear sets without throwing", () => {
    expect(generateEdges([])).toEqual([]);
    const line = [0, 1, 2, 3].map((i) => ({ id: i, x: i * 0.2, y: 0.5 }));
    expect(generateEdges(line).length).toBeGreaterThan(0);
    const dup = [
      { id: 0, x: 0.1, y: 0.1 },
      { id: 1, x: 0.1, y: 0.1 },
    ];
    expect(generateEdges(dup)).toHaveLength(1);
  });
});
