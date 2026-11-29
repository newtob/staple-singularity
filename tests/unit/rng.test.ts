import { describe, expect, it } from "vitest";
import { createRng, STREAM_NAMES, seedStreams } from "../../src/engine/rng";

function draws(seed: number, stream: (typeof STREAM_NAMES)[number], n: number): number[] {
  const rng = createRng(seedStreams(seed));
  return Array.from({ length: n }, () => rng.next(stream));
}

describe("rng", () => {
  it("gives the same sequence for the same seed", () => {
    expect(draws(42, "orders", 20)).toEqual(draws(42, "orders", 20));
    expect(draws(42, "orders", 5)).not.toEqual(draws(43, "orders", 5));
  });

  it("keeps values in [0, 1)", () => {
    for (const v of draws(7, "market", 2000)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("keeps streams independent", () => {
    const a = createRng(seedStreams(5));
    const b = createRng(seedStreams(5));
    const baseline = Array.from({ length: 10 }, () => a.next("market"));
    for (let i = 0; i < 100; i++) b.next("orders");
    const afterOtherStream = Array.from({ length: 10 }, () => b.next("market"));
    expect(afterOtherStream).toEqual(baseline);
  });

  it("starts every stream from a different state", () => {
    const state = seedStreams(1);
    expect(new Set(STREAM_NAMES.map((n) => state[n])).size).toBe(STREAM_NAMES.length);
  });

  it("serialises and restores mid-sequence", () => {
    const rng = createRng(seedStreams(9));
    for (let i = 0; i < 17; i++) rng.next("forecast");
    const saved = createRng(structuredClone(rng.state));
    const expected = Array.from({ length: 10 }, () => rng.next("forecast"));
    expect(Array.from({ length: 10 }, () => saved.next("forecast"))).toEqual(expected);
  });

  it("updates the shared state object in place", () => {
    const state = seedStreams(3);
    const before = state.belt;
    createRng(state).next("belt");
    expect(state.belt).not.toBe(before);
  });

  it("draws ints inclusively and ranges within bounds", () => {
    const rng = createRng(seedStreams(11));
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      seen.add(rng.int("orders", 3, 6));
      const r = rng.range("orders", 0.04, 0.07);
      expect(r).toBeGreaterThanOrEqual(0.04);
      expect(r).toBeLessThan(0.07);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([3, 4, 5, 6]);
  });

  it("draws roughly standard normals", () => {
    const rng = createRng(seedStreams(13));
    const xs = Array.from({ length: 5000 }, () => rng.normal("forecast"));
    const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
    const variance = xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length;
    expect(Math.abs(mean)).toBeLessThan(0.1);
    expect(variance).toBeGreaterThan(0.85);
    expect(variance).toBeLessThan(1.15);
  });

  it("handles chance and binomial", () => {
    const rng = createRng(seedStreams(17));
    expect(rng.chance("belt", 0)).toBe(false);
    expect(rng.chance("belt", 1)).toBe(true);
    expect(rng.binomial("belt", 10, 0)).toBe(0);
    expect(rng.binomial("belt", 10, 1)).toBe(10);
    const hits = rng.binomial("belt", 1000, 0.5);
    expect(hits).toBeGreaterThan(420);
    expect(hits).toBeLessThan(580);
  });
});
