import { describe, expect, it } from "vitest";
import { dispatch } from "../../../../src/engine/commands";
import { BIND_STAPLES, BIND_STAPLES_GROWTH, ENTROPY_RESET, TICK } from "../../../../src/engine/constants";
import { createRng } from "../../../../src/engine/rng";
import {
  createInitialState,
  createPrestige,
  type EngineCtx,
  type EngineEvent,
  type GameState,
} from "../../../../src/engine/state";
import {
  bindCost,
  bindingEdgeLength,
  coherenceCap,
  coherenceRegen,
  cosmosSystem,
  isAllBound,
} from "../../../../src/engine/systems/cosmos";
import { endingSystem } from "../../../../src/engine/systems/ending";
import { entropyRate, entropySystem } from "../../../../src/engine/systems/entropy";
import { tick } from "../../../../src/engine/tick";
import { cosmosView } from "../../../../src/engine/views";
import { makeEngine } from "../../helpers";

function beyondEngine(seed = 1) {
  const e = makeEngine(seed);
  e.state.phase = "beyond";
  e.state.phaseStartedAt.beyond = 0;
  e.state.res.staples = 1e30;
  return e;
}

/** First region adjacent to the bound set. */
function neighbourOfBound(state: GameState): number {
  for (const r of state.cosmos.regions) if (bindCost(state, r.id) !== undefined) return r.id;
  throw new Error("no bindable region");
}

describe("binding cost", () => {
  it("is coherence 20 × (1 + 0.15 × bound) × edge × mult, plus staples BIND_STAPLES × BIND_STAPLES_GROWTH^bound", () => {
    const { state } = beyondEngine();
    const region = neighbourOfBound(state);
    const edge = bindingEdgeLength(state, region);
    expect(edge).toBeDefined();
    const cost = bindCost(state, region);
    expect(cost?.coherence).toBeCloseTo(20 * 1.0 * (edge ?? 0) * 1.0 + 20 * 0.15 * (edge ?? 0), 10);
    expect(cost?.staples).toBe(BIND_STAPLES * BIND_STAPLES_GROWTH);
    state.cosmos.bound.push(region);
    state.stats.bindCostMult = 0.5;
    const next = neighbourOfBound(state);
    const nextEdge = bindingEdgeLength(state, next) ?? 0;
    const nextCost = bindCost(state, next);
    expect(nextCost?.coherence).toBeCloseTo(20 * (1 + 0.15 * 2) * nextEdge * 0.5, 10);
    expect(nextCost?.staples).toBeCloseTo(BIND_STAPLES * BIND_STAPLES_GROWTH ** 2, 0);
  });

  it("uses the shortest edge to a bound region and refuses bound or distant regions", () => {
    const { state } = beyondEngine();
    expect(bindCost(state, 0)).toBeUndefined();
    const far = state.cosmos.regions.find((r) => r.id !== 0 && bindCost(state, r.id) === undefined);
    expect(far).toBeDefined();
    expect(bindingEdgeLength(state, far?.id ?? 0)).toBeUndefined();
  });
});

describe("coherence", () => {
  it("regenerates at (1 + 0.5 × bound) × coherenceRegen per second and caps at 50 + 10 × bound", () => {
    const { state, ctx } = beyondEngine();
    expect(coherenceRegen(state)).toBe(1.5);
    expect(coherenceCap(state)).toBe(60);
    state.res.coherence = 0;
    cosmosSystem(state, 10, ctx);
    expect(state.res.coherence).toBeCloseTo(15);
    state.stats.coherenceRegen = 2;
    cosmosSystem(state, 1, ctx);
    expect(state.res.coherence).toBeCloseTo(18);
    cosmosSystem(state, 1000, ctx);
    expect(state.res.coherence).toBe(60);
    state.cosmos.bound.push(5, 6);
    expect(coherenceCap(state)).toBe(80);
  });

  it("only runs in the beyond phase", () => {
    const { state, ctx } = beyondEngine();
    state.phase = "belt";
    state.res.coherence = 0;
    cosmosSystem(state, 10, ctx);
    expect(state.res.coherence).toBe(0);
  });
});

describe("bindRegion command", () => {
  it("is locked before beyond, and for non-adjacent regions", () => {
    const { state, ctx } = makeEngine(1);
    expect(dispatch(state, { kind: "bindRegion", region: 1 }, ctx)).toEqual({ ok: false, error: { reason: "locked" } });
    const b = beyondEngine();
    const far = b.state.cosmos.regions.find((r) => r.id !== 0 && bindCost(b.state, r.id) === undefined);
    expect(dispatch(b.state, { kind: "bindRegion", region: far?.id ?? 1 }, b.ctx)).toEqual({
      ok: false,
      error: { reason: "locked" },
    });
  });

  it("rejects invalid ids and already bound regions", () => {
    const { state, ctx } = beyondEngine();
    for (const region of [-1, 40, 1.5]) {
      expect(dispatch(state, { kind: "bindRegion", region }, ctx)).toEqual({ ok: false, error: { reason: "invalid" } });
    }
    expect(dispatch(state, { kind: "bindRegion", region: 0 }, ctx)).toEqual({ ok: false, error: { reason: "owned" } });
  });

  it("reports unaffordable by coherence or by staples and leaves state untouched", () => {
    const { state, ctx } = beyondEngine();
    const region = neighbourOfBound(state);
    state.res.coherence = 0;
    const snapshot = structuredClone(state);
    expect(dispatch(state, { kind: "bindRegion", region }, ctx)).toEqual({
      ok: false,
      error: { reason: "unaffordable" },
    });
    expect(state).toEqual(snapshot);
    state.res.coherence = 60;
    state.res.staples = 1;
    expect(dispatch(state, { kind: "bindRegion", region }, ctx).ok).toBe(false);
  });

  it("pays both costs, binds the region and lowers entropy by 8 (not below 0)", () => {
    const { state, ctx } = beyondEngine();
    const region = neighbourOfBound(state);
    const cost = bindCost(state, region);
    state.res.coherence = 60;
    state.res.entropy = 30;
    expect(dispatch(state, { kind: "bindRegion", region }, ctx).ok).toBe(true);
    expect(state.cosmos.bound).toEqual([0, region]);
    expect(state.res.coherence).toBeCloseTo(60 - (cost?.coherence ?? 0));
    expect(state.res.staples).toBeCloseTo(1e30 - (cost?.staples ?? 0), -10);
    expect(state.res.entropy).toBe(22);
    const next = neighbourOfBound(state);
    state.res.coherence = 60;
    state.res.entropy = 3;
    expect(dispatch(state, { kind: "bindRegion", region: next }, ctx).ok).toBe(true);
    expect(state.res.entropy).toBe(0);
  });

  it("is locked once an ending is chosen", () => {
    const { state, ctx } = beyondEngine();
    state.ending.choice = "letGo";
    expect(dispatch(state, { kind: "bindRegion", region: neighbourOfBound(state) }, ctx).ok).toBe(false);
  });
});

describe("entropy", () => {
  it("rises at 0.5 × unbound/total × entropyRateMult per second", () => {
    const { state, ctx } = beyondEngine();
    expect(entropyRate(state)).toBeCloseTo(0.5 * (39 / 40));
    entropySystem(state, 10, ctx);
    expect(state.res.entropy).toBeCloseTo(4.875);
    state.stats.entropyRateMult = 0.9;
    expect(entropyRate(state)).toBeCloseTo(0.5 * (39 / 40) * 0.9);
  });

  it("stops rising once everything is bound", () => {
    const { state } = beyondEngine();
    state.cosmos.bound = state.cosmos.regions.map((r) => r.id);
    expect(entropyRate(state)).toBe(0);
    state.cosmos.regions = [];
    expect(entropyRate(state)).toBe(0);
  });

  it("unravels the most recently bound region at 100 and resets to 40, a setback not a loss", () => {
    const { state, ctx, events } = beyondEngine();
    state.cosmos.bound = [0, 7, 9];
    state.res.entropy = 99.99;
    entropySystem(state, 1, ctx);
    expect(state.cosmos.bound).toEqual([0, 7]);
    expect(state.res.entropy).toBe(ENTROPY_RESET);
    expect(events).toContainEqual(
      expect.objectContaining({ kind: "log", message: "msg-unravel", params: { region: 9 } }),
    );
  });

  it("never releases region 0", () => {
    const { state, ctx, events } = beyondEngine();
    state.res.entropy = 100;
    entropySystem(state, 0, ctx);
    expect(state.cosmos.bound).toEqual([0]);
    expect(state.res.entropy).toBe(ENTROPY_RESET);
    expect(events).toHaveLength(0);
  });

  it("only runs in beyond", () => {
    const { state, ctx } = beyondEngine();
    state.phase = "epilogue";
    entropySystem(state, 100, ctx);
    expect(state.res.entropy).toBe(0);
  });
});

describe("last fastening and cosmosView", () => {
  it("announces once when every region is bound", () => {
    const { state, ctx, events } = beyondEngine();
    state.cosmos.bound = state.cosmos.regions.map((r) => r.id);
    expect(isAllBound(state)).toBe(true);
    endingSystem(state, TICK, ctx);
    endingSystem(state, TICK, ctx);
    expect(events.filter((e) => e.kind === "ending")).toHaveLength(1);
    expect(events.filter((e) => e.kind === "log" && e.message === "msg-ms-last-fastening")).toHaveLength(1);
  });

  it("does not announce while regions remain or outside beyond", () => {
    const { state, ctx, events } = beyondEngine();
    endingSystem(state, TICK, ctx);
    state.phase = "belt";
    state.cosmos.bound = state.cosmos.regions.map((r) => r.id);
    endingSystem(state, TICK, ctx);
    expect(events).toHaveLength(0);
  });

  it("gives a render snapshot with bindable regions and costs", () => {
    const { state } = beyondEngine();
    state.res.entropy = 12;
    const view = cosmosView(state);
    expect(view.regions).toHaveLength(40);
    expect(view.edges).toHaveLength(state.cosmos.edges.length);
    expect(view.boundCount).toBe(1);
    expect(view.total).toBe(40);
    expect(view.isComplete).toBe(false);
    expect(view.entropy).toBe(12);
    expect(view.coherenceCap).toBe(60);
    expect(view.coherenceRegen).toBe(1.5);
    const bound = view.regions.find((r) => r.isBound);
    expect(bound?.id).toBe(0);
    expect(bound?.cost).toBeUndefined();
    const bindable = view.regions.filter((r) => r.isBindable);
    expect(bindable.length).toBeGreaterThan(0);
    expect(bindable.every((r) => r.cost !== undefined && !r.isBound)).toBe(true);
    expect(view.edges.some((e) => e.isBound)).toBe(false);
  });
});

describe("a full beyond run through tick", () => {
  it("can bind every region by regenerating coherence, keeping entropy in check", () => {
    const state: GameState = createInitialState(3, createPrestige());
    const events: EngineEvent[] = [];
    const ctx: EngineCtx = { rng: createRng(state.rngState), emit: (e) => events.push(e) };
    state.phase = "beyond";
    state.phaseStartedAt.beyond = 0;
    state.res.staples = 1e40;
    for (let i = 0; i < 200_000 && !isAllBound(state); i++) {
      tick(state, TICK, ctx);
      if (i % 20 === 0) {
        const region = state.cosmos.regions.find((r) => bindCost(state, r.id) !== undefined);
        if (region) dispatch(state, { kind: "bindRegion", region: region.id }, ctx);
      }
    }
    expect(isAllBound(state)).toBe(true);
    tick(state, TICK, ctx);
    expect(events.some((e) => e.kind === "ending")).toBe(true);
  });
});
