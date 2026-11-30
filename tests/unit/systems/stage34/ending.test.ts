import { describe, expect, it } from "vitest";
import { dispatch } from "../../../../src/engine/commands";
import { EPILOGUE_LINE_COUNT, FOLD_PERKS, STAT_DEFAULTS, TICK } from "../../../../src/engine/constants";
import { FOLD_PERK_IDS } from "../../../../src/engine/content/types";
import { hash } from "../../../../src/engine/hash";
import { createRng } from "../../../../src/engine/rng";
import { createPrestige, type EngineCtx, type EngineEvent } from "../../../../src/engine/state";
import { epilogueLineId } from "../../../../src/engine/systems/ending";
import {
  buyFoldPerk,
  foldAward,
  foldPerkCost,
  nextSeed,
  parBonus,
  prestigeSystem,
  stageDurations,
} from "../../../../src/engine/systems/prestige";
import { tick } from "../../../../src/engine/tick";
import { observatoryView } from "../../../../src/engine/views";
import { makeEngine } from "../../helpers";

function endEngine(seed = 1) {
  const prestige = createPrestige();
  const e = makeEngine(seed, prestige);
  const events: EngineEvent[] = [];
  const ctx: EngineCtx = { rng: e.ctx.rng, emit: (ev) => events.push(ev), prestige };
  const { state } = e;
  state.phase = "beyond";
  state.t = 10_000;
  state.phaseStartedAt = { desk: 0, station: 600, belt: 3000, beyond: 6000 };
  state.cosmos.bound = state.cosmos.regions.map((r) => r.id);
  state.res.staplesTotal = 3e20;
  return { state, ctx, prestige, events };
}

describe("fold award", () => {
  it("is 1 + floor(log10(total) / 5) + parBonus", () => {
    const { state } = endEngine();
    // durations: desk 600 (par), station 2400 (par), belt 3000 (par), beyond 4000 (par) -> +4
    expect(parBonus(state)).toBe(4);
    expect(foldAward(state)).toBe(1 + 4 + 4);
    state.res.staplesTotal = 9.99e19;
    expect(foldAward(state)).toBe(1 + 3 + 4);
    state.res.staplesTotal = 0;
    expect(foldAward(state)).toBe(1 + 0 + 4);
  });

  it("counts only stages inside their pacing target", () => {
    const { state } = endEngine();
    state.phaseStartedAt = { desk: 0, station: 25 * 60, belt: 100 * 60, beyond: 120 * 60 };
    state.t = 125 * 60; // desk 25m (over 20), station 75m (over 60), belt 20m (par), beyond 5m (par)
    expect(parBonus(state)).toBe(2);
  });

  it("reports stage durations, with the current stage running to now", () => {
    const { state } = endEngine();
    expect(stageDurations(state)).toEqual({ desk: 600, station: 2400, belt: 3000, beyond: 4000 });
    state.phaseStartedAt = { desk: 0 };
    expect(stageDurations(state)).toEqual({ desk: 10_000 });
    state.phaseStartedAt = { station: 5 };
    expect(stageDurations(state)).toEqual({ station: 9995 });
  });
});

describe("chooseEnding", () => {
  it("is locked until every region is bound and the phase is beyond, with state unchanged", () => {
    const { state, ctx } = endEngine();
    state.cosmos.bound = [0];
    const before = hash(state);
    expect(dispatch(state, { kind: "chooseEnding", choice: "loop" }, ctx)).toEqual({
      ok: false,
      error: { reason: "locked" },
    });
    expect(hash(state)).toBe(before);
    state.cosmos.bound = state.cosmos.regions.map((r) => r.id);
    state.phase = "belt";
    expect(dispatch(state, { kind: "chooseEnding", choice: "letGo" }, ctx).ok).toBe(false);
  });

  it("rejects a second choice as owned and a loop without prestige as invalid", () => {
    const { state, ctx } = endEngine();
    const bare: EngineCtx = { rng: ctx.rng, emit: ctx.emit };
    expect(dispatch(state, { kind: "chooseEnding", choice: "loop" }, bare)).toEqual({
      ok: false,
      error: { reason: "locked" },
    });
    state.ending.choice = "letGo";
    expect(dispatch(state, { kind: "chooseEnding", choice: "loop" }, ctx)).toEqual({
      ok: false,
      error: { reason: "owned" },
    });
  });

  it("Close the Loop awards folds, counts the run and starts a fresh run that keeps the perks", () => {
    const { state, ctx, prestige, events } = endEngine(7);
    prestige.perks["f-ledger"] = 2;
    prestige.perks["f-hull"] = 1;
    const award = foldAward(state);
    const oldSeed = state.seed;
    const rngRef = state.rngState;
    expect(dispatch(state, { kind: "chooseEnding", choice: "loop" }, ctx).ok).toBe(true);
    expect(prestige.folds).toBe(award);
    expect(prestige.runs).toBe(1);
    expect(events).toContainEqual({ kind: "log", message: "msg-ending-loop", params: { folds: award } });
    expect(state.phase).toBe("desk");
    expect(state.t).toBe(0);
    expect(state.seed).not.toBe(oldSeed);
    expect(state.seed).toBe(nextSeed({ ...state, seed: oldSeed }, prestige));
    expect(state.rngState).toBe(rngRef);
    expect(state.res.credits).toBe(200); // f-ledger level 2
    expect(state.stats.shielding).toBeCloseTo(0.1);
    expect(state.cosmos.bound).toEqual([0]);
    expect(state.ending.choice).toBeUndefined();
    // the caller's rng keeps working on the new run's streams
    expect(ctx.rng.state).toBe(state.rngState);
    const draw = ctx.rng.next("orders");
    expect(draw).toBeGreaterThanOrEqual(0);
  });

  it("Let Go enters the epilogue and plays five lines about 4 s apart", () => {
    const { state, ctx, events } = endEngine();
    expect(dispatch(state, { kind: "chooseEnding", choice: "letGo" }, ctx).ok).toBe(true);
    expect(state.phase).toBe("epilogue");
    expect(state.ending.choice).toBe("letGo");
    expect(state.phaseStartedAt.epilogue).toBe(10_000);
    expect(events).toContainEqual({ kind: "phase", from: "beyond", to: "epilogue" });
    const lines = (): string[] => state.log.filter((l) => l.message.startsWith("msg-epilogue-")).map((l) => l.message);
    tick(state, TICK, ctx);
    expect(lines()).toEqual([epilogueLineId(1)]);
    state.t = 10_004;
    tick(state, TICK, ctx);
    expect(lines()).toEqual([epilogueLineId(1), epilogueLineId(2)]);
    state.t = 10_100;
    tick(state, TICK, ctx);
    tick(state, TICK, ctx);
    expect(lines()).toHaveLength(EPILOGUE_LINE_COUNT);
    // belt systems no longer run, and nothing else starts a stage
    expect(state.phase).toBe("epilogue");
  });

  it("falls back to the clock when the epilogue start is missing", () => {
    const { state, ctx } = endEngine();
    state.phase = "epilogue";
    state.phaseStartedAt = {};
    tick(state, TICK, ctx);
    expect(state.log.some((l) => l.message === "msg-epilogue-1")).toBe(true);
  });
});

describe("beginAgain", () => {
  it("is locked outside the epilogue, locked without prestige, and awards no folds", () => {
    const { state, ctx, prestige } = endEngine();
    expect(dispatch(state, { kind: "beginAgain" }, ctx)).toEqual({ ok: false, error: { reason: "locked" } });
    dispatch(state, { kind: "chooseEnding", choice: "letGo" }, ctx);
    expect(dispatch(state, { kind: "beginAgain" }, { rng: ctx.rng, emit: ctx.emit })).toEqual({
      ok: false,
      error: { reason: "locked" },
    });
    prestige.folds = 3;
    expect(dispatch(state, { kind: "beginAgain" }, ctx).ok).toBe(true);
    expect(prestige.folds).toBe(3);
    expect(prestige.runs).toBe(1);
    expect(state.phase).toBe("desk");
    expect(state.ending.choice).toBeUndefined();
  });
});

describe("fold perks", () => {
  it("costs baseCost × (level + 1) and stops at the maximum", () => {
    const prestige = createPrestige();
    expect(foldPerkCost(prestige, "f-hands")).toBe(FOLD_PERKS["f-hands"].baseCost);
    prestige.perks["f-hands"] = 2;
    expect(foldPerkCost(prestige, "f-hands")).toBe(FOLD_PERKS["f-hands"].baseCost * 3);
    prestige.perks["f-hands"] = FOLD_PERKS["f-hands"].max;
    expect(foldPerkCost(prestige, "f-hands")).toBeUndefined();
  });

  it("buys one level per command and reports unaffordable, owned and locked without prestige", () => {
    const { state, ctx, prestige } = endEngine();
    const before = hash(state);
    expect(dispatch(state, { kind: "buyFoldPerk", perk: "f-cores" }, ctx)).toEqual({
      ok: false,
      error: { reason: "unaffordable" },
    });
    const coresCost = FOLD_PERKS["f-cores"].baseCost;
    prestige.folds = 10;
    expect(dispatch(state, { kind: "buyFoldPerk", perk: "f-cores" }, ctx).ok).toBe(true);
    expect(prestige.perks["f-cores"]).toBe(1);
    expect(prestige.folds).toBe(10 - coresCost);
    expect(hash(state)).toBe(before); // applies from the next run
    prestige.perks["f-calm"] = FOLD_PERKS["f-calm"].max;
    expect(dispatch(state, { kind: "buyFoldPerk", perk: "f-calm" }, ctx)).toEqual({
      ok: false,
      error: { reason: "owned" },
    });
    expect(dispatch(state, { kind: "buyFoldPerk", perk: "f-hands" }, { rng: ctx.rng, emit: ctx.emit })).toEqual({
      ok: false,
      error: { reason: "locked" },
    });
  });

  it("every perk can be bought to its maximum and then shapes the next run", () => {
    const prestige = createPrestige();
    prestige.folds = 10_000;
    for (const id of FOLD_PERK_IDS) {
      for (let level = 0; level < FOLD_PERKS[id].max; level++) expect(buyFoldPerk(prestige, id).ok).toBe(true);
      expect(prestige.perks[id]).toBe(FOLD_PERKS[id].max);
    }
    const { state } = makeEngine(1, prestige);
    expect(state.stats.manualPress).toBe(STAT_DEFAULTS.manualPress + 5);
  });
});

describe("observatory and prestige system", () => {
  it("summarises the run", () => {
    const { state, prestige } = endEngine();
    prestige.folds = 4;
    prestige.runs = 2;
    const view = observatoryView(state, prestige);
    expect(view.totalSeconds).toBe(10_000);
    expect(view.stageSeconds.beyond).toBe(4000);
    expect(view.staplesTotal).toBe(3e20);
    expect(view.folds).toBe(4);
    expect(view.runs).toBe(2);
    expect(view.foldAward).toBe(foldAward(state));
  });

  it("has no per-tick work", () => {
    const { state, ctx } = endEngine();
    const before = hash(state);
    prestigeSystem(state, TICK, ctx);
    expect(hash(state)).toBe(before);
  });
});

describe("determinism of the stage 3-4 loop", () => {
  it("gives the same hash for the same seed", () => {
    const run = (): string => {
      const { state, ctx } = makeEngine(42);
      state.phase = "belt";
      state.phaseStartedAt.belt = 0;
      state.features["bulk-build"] = true;
      state.res.staples = 1e10;
      for (const s of state.belt.sectors) s.surveyed = true;
      dispatch(state, { kind: "build", structure: "rig", qty: 5 }, ctx);
      state.belt.counts.collector = 5;
      state.belt.counts.driver = 2;
      state.belt.counts.foundry = 1;
      state.belt.counts.rig = 400;
      for (let i = 0; i < 3000; i++) tick(state, TICK, ctx);
      return hash(state);
    };
    expect(run()).toBe(run());
  });

  it("uses an independent cosmos stream", () => {
    const a = createRng({ orders: 1, market: 2, forecast: 3, belt: 4, cosmos: 5, messages: 6 });
    const b = createRng({ orders: 1, market: 2, forecast: 3, belt: 4, cosmos: 5, messages: 6 });
    a.binomial("belt", 100, 0.5);
    expect(a.next("cosmos")).toBe(b.next("cosmos"));
  });
});
