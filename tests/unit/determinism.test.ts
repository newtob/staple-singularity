import { describe, expect, it } from "vitest";
import { type Command, dispatch } from "../../src/engine/commands";
import {
  BELT_START_ASSETS,
  FOLD_PERKS,
  REGION_COUNT,
  REGION_MAX_EDGES,
  REGION_MIN_EDGES,
  SECTOR_COUNT,
  STAT_DEFAULTS,
  TICK,
} from "../../src/engine/constants";
import { BELT_STRUCTURE_IDS, FOLD_PERK_IDS, STAT_KEYS } from "../../src/engine/content/types";
import { hash, stableStringify } from "../../src/engine/hash";
import { checkPhaseTransitions, enterPhase, isPhaseAtLeast } from "../../src/engine/phase";
import { createRng } from "../../src/engine/rng";
import { cloneState, createInitialState, createPrestige } from "../../src/engine/state";
import { tick } from "../../src/engine/tick";
import { makeEngine } from "./helpers";

function scriptedCommands(seed: number, n: number): Command[] {
  const rng = createRng({
    orders: seed,
    market: seed + 1,
    forecast: seed + 2,
    belt: seed + 3,
    cosmos: seed + 4,
    messages: seed + 5,
  });
  const out: Command[] = [];
  for (let i = 0; i < n; i++) {
    const pick = rng.int("orders", 0, 15);
    switch (pick) {
      case 0:
        out.push({ kind: "press" });
        break;
      case 1:
        out.push({ kind: "setPrice", price: rng.range("market", 0.02, 0.2) });
        break;
      case 2:
        out.push({ kind: "buyStrip", lots: 1 });
        break;
      case 3:
        out.push({ kind: "setAutoBuy", threshold: 100, maxPrice: 20 });
        break;
      case 4:
        out.push({ kind: "fillOrder", orderId: rng.int("orders", 1, 5) });
        break;
      case 5:
        out.push({ kind: "buyCampaign" });
        break;
      case 6:
        out.push({ kind: "buyPress", press: "bench" });
        break;
      case 7:
        out.push({ kind: "commitForecast", bucket: rng.int("forecast", 0, 3), cycles: 100 });
        break;
      case 8:
        out.push({ kind: "buyUpgrade", id: "u-line-press" });
        break;
      case 9:
        out.push({ kind: "buyMandate", id: "m-core" });
        break;
      case 10:
        out.push({ kind: "acquireSupplier", index: rng.int("market", 0, 5) });
        break;
      case 11:
        out.push({ kind: "build", structure: "rig", qty: 1 });
        break;
      case 12:
        out.push({ kind: "bindRegion", region: rng.int("cosmos", 1, 39) });
        break;
      case 13:
        out.push({ kind: "chooseEnding", choice: "loop" });
        break;
      case 14:
        out.push({ kind: "buyFoldPerk", perk: "f-hands" });
        break;
      default:
        out.push({ kind: "beginAgain" });
    }
  }
  return out;
}

function runScript(seed: number, commands: readonly Command[]): string {
  const { state, ctx } = makeEngine(seed);
  commands.forEach((cmd, i) => {
    dispatch(state, cmd, ctx);
    if (i % 4 === 0) tick(state, TICK, ctx);
  });
  return hash(state);
}

describe("determinism", () => {
  it("gives the same hash for the same seed and 2000-command log", () => {
    const log = scriptedCommands(42, 2000);
    expect(log).toHaveLength(2000);
    expect(runScript(42, log)).toBe(runScript(42, log));
  });

  it("gives different hashes for different seeds", () => {
    const log = scriptedCommands(1, 200);
    expect(runScript(1, log)).not.toBe(runScript(2, log));
  });

  it("creates identical initial states for the same seed", () => {
    expect(hash(createInitialState(5, createPrestige()))).toBe(hash(createInitialState(5, createPrestige())));
  });
});

describe("hash", () => {
  it("ignores key order and undefined, and handles odd values", () => {
    expect(stableStringify({ b: 1, a: [1, undefined, Number.NaN] })).toBe(
      stableStringify({ a: [1, undefined, null], b: 1 }),
    );
    expect(stableStringify({ a: 1, b: undefined, c: () => 1 })).toBe('{"a":1}');
    expect(stableStringify(Symbol("x"))).toBe("null");
    expect(stableStringify(null)).toBe("null");
    expect(stableStringify("s")).toBe('"s"');
    expect(hash({ a: 1 })).toMatch(/^[0-9a-f]{8}$/);
    expect(hash({ a: 1 })).not.toBe(hash({ a: 2 }));
  });
});

describe("createInitialState", () => {
  it("starts on the desk with the documented values", () => {
    const { state } = makeEngine(1);
    expect(state.phase).toBe("desk");
    expect(state.res.strip).toBe(1000);
    expect(state.res.staples).toBe(0);
    expect(state.desk.price).toBe(0.05);
    expect(state.stats.orderSlots).toBe(3);
    expect(state.station.suppliers).toHaveLength(6);
    expect(state.cosmos.bound).toEqual([0]);
    expect(state.belt.sectors).toHaveLength(SECTOR_COUNT);
    expect(state.belt.sectors.every((s) => !s.surveyed && s.oreReserve >= 1e7 && s.oreReserve <= 1e10)).toBe(true);
    expect(state.station.forecast.series).toHaveLength(12);
  });

  it("has a default for every stat key", () => {
    for (const key of STAT_KEYS) expect(STAT_DEFAULTS[key]).toBeTypeOf("number");
  });

  it("applies Fold perks", () => {
    const prestige = createPrestige();
    for (const id of FOLD_PERK_IDS) prestige.perks[id] = FOLD_PERKS[id].max;
    const { state } = makeEngine(1, prestige);
    expect(state.stats.manualPress).toBe(1 + 5);
    expect(state.res.credits).toBe(500);
    expect(state.res.cores).toBe(3);
    expect(state.stats.orderDeadlineMult).toBeCloseTo(1.2 ** 3);
    expect(state.stats.forecastQuality).toBeCloseTo(2);
    expect(state.stats.shielding).toBeCloseTo(0.3);
    expect(state.stats.entropyRateMult).toBeCloseTo(0.9 ** 3);
  });

  it("builds a connected region graph within the degree limits", () => {
    const { state } = makeEngine(3);
    const { regions, edges } = state.cosmos;
    expect(regions).toHaveLength(REGION_COUNT);
    const degree = new Map<number, number>();
    const adj = new Map<number, number[]>();
    for (const e of edges) {
      for (const [x, y] of [
        [e.a, e.b],
        [e.b, e.a],
      ] as const) {
        degree.set(x, (degree.get(x) ?? 0) + 1);
        adj.set(x, [...(adj.get(x) ?? []), y]);
      }
    }
    for (const r of regions) {
      const d = degree.get(r.id) ?? 0;
      expect(d).toBeGreaterThanOrEqual(REGION_MIN_EDGES);
      expect(d).toBeLessThanOrEqual(REGION_MAX_EDGES);
    }
    const seen = new Set<number>([0]);
    const queue = [0];
    while (queue.length > 0) {
      const next = queue.pop();
      for (const n of adj.get(next ?? 0) ?? []) {
        if (!seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    expect(seen.size).toBe(REGION_COUNT);
  });

  it("makes different worlds for different seeds", () => {
    expect(hash(makeEngine(1).state.cosmos)).not.toBe(hash(makeEngine(2).state.cosmos));
  });

  it("clones deeply", () => {
    const { state } = makeEngine(1);
    const copy = cloneState(state);
    copy.res.credits = 99;
    expect(state.res.credits).toBe(0);
  });
});

describe("tick and phases", () => {
  it("advances the clock by dt and emits only the opening rescue line at the start", () => {
    const { state, ctx, events } = makeEngine();
    for (let i = 0; i < 10; i++) tick(state, TICK, ctx);
    expect(state.t).toBeCloseTo(1);
    // Strip starts at 1000, so only the staples top-up (stock 0) opens an episode.
    expect(events).toEqual([{ kind: "log", message: "msg-rescue-staples", variant: expect.any(Number) }]);
  });

  it("moves desk to station on buyAiAgent, adding the base core, and not on reputation alone", () => {
    const { state, ctx, events } = makeEngine(1, {
      ...createPrestige(),
      perks: { ...createPrestige().perks, "f-cores": 1 },
    });
    state.res.reputation = 99;
    tick(state, TICK, ctx);
    expect(state.phase).toBe("desk");
    state.res.reputation = 100;
    tick(state, TICK, ctx);
    expect(state.phase).toBe("desk");
    state.res.credits = 50;
    expect(dispatch(state, { kind: "buyAiAgent" }, ctx).ok).toBe(true);
    expect(state.phase).toBe("station");
    expect(state.res.cores).toBe(2);
    expect(state.res.cache).toBe(1);
    expect(state.phaseStartedAt.station).toBeDefined();
    expect(events).toContainEqual({ kind: "phase", from: "desk", to: "station" });
    expect(state.log.slice(-3).map((l) => l.message)).toEqual([
      "phase-station",
      "msg-ai-agent-bought",
      "msg-objective-station",
    ]);
  });

  it("converts presses into belt assets on entering the belt", () => {
    const { state, ctx } = makeEngine();
    state.desk.bench = 120;
    state.desk.line = 30;
    enterPhase(state, "belt", ctx);
    expect(state.phase).toBe("belt");
    expect(state.belt.counts.rig).toBe(3);
    expect(state.belt.counts.survey).toBe(BELT_START_ASSETS.survey);
    expect(state.belt.counts.collector).toBe(BELT_START_ASSETS.collector);
    expect(state.desk.bench + state.desk.line).toBe(0);
  });

  it("gives at least one rig, and ignores entering the current phase", () => {
    const { state, ctx, events } = makeEngine();
    enterPhase(state, "belt", ctx);
    expect(state.belt.counts.rig).toBe(1);
    const count = events.length;
    enterPhase(state, "belt", ctx);
    expect(events).toHaveLength(count);
  });

  it("moves belt to beyond only with the research and the staples", () => {
    const { state, ctx } = makeEngine();
    enterPhase(state, "belt", ctx);
    state.res.staplesTotal = 1e15;
    checkPhaseTransitions(state, ctx);
    expect(state.phase).toBe("belt");
    state.owned["r-binding-theory"] = 1;
    checkPhaseTransitions(state, ctx);
    expect(state.phase).toBe("beyond");
    expect(isPhaseAtLeast(state.phase, "belt")).toBe(true);
    expect(isPhaseAtLeast(state.phase, "epilogue")).toBe(false);
    tick(state, TICK, ctx);
    enterPhase(state, "epilogue", ctx);
    tick(state, TICK, ctx);
  });

  it("starts with no belt structures", () => {
    const { state } = makeEngine();
    for (const id of BELT_STRUCTURE_IDS) expect(state.belt.counts[id]).toBe(0);
  });
});

describe("scripted runs", () => {
  /** Runs a command log with a prestige object in the ctx, and hashes the state together with the prestige. */
  function runWithPrestige(seed: number, commands: readonly Command[]): string {
    const prestige = createPrestige();
    const { state, ctx } = makeEngine(seed, prestige);
    const withPrestige = { ...ctx, prestige };
    commands.forEach((cmd, i) => {
      dispatch(state, cmd, withPrestige);
      if (i % 4 === 0) tick(state, TICK, withPrestige);
    });
    return hash({ state, prestige });
  }

  it("gives an equal hash when a seed and command log are run twice", () => {
    const log = scriptedCommands(8, 400);
    expect(runWithPrestige(8, log)).toBe(runWithPrestige(8, log));
  });

  it("matches the golden hash for seed 42 and its 2000-command log", () => {
    // Update this value in the same PR as any intentional engine or balance change, and explain why.
    // Refinements wave 3: clerk ramp, stage 2 order growth, cheaper suppliers. Wave 2: message variants draw from the messages stream. Refinements wave 1: v2 state (rescue top-up, strip samples, the messages stream, buyAiAgent, noteGlitch).
    expect(runWithPrestige(42, scriptedCommands(42, 2000))).toBe("5053ab21");
  });

  it("leaves the state unchanged when ending and region commands are refused", () => {
    const { state, ctx } = makeEngine();
    const before = cloneState(state);
    expect(dispatch(state, { kind: "bindRegion", region: 1 }, ctx).ok).toBe(false);
    expect(dispatch(state, { kind: "chooseEnding", choice: "loop" }, ctx).ok).toBe(false);
    expect(dispatch(state, { kind: "beginAgain" }, ctx).ok).toBe(false);
    expect(state).toEqual(before);
  });
});
