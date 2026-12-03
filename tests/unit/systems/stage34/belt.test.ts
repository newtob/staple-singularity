import { describe, expect, it } from "vitest";
import { dispatch } from "../../../../src/engine/commands";
import { BELT_STRUCTURES, FOUNDRY_RATE, STAPLES_PER_TONNE, TICK } from "../../../../src/engine/constants";
import { enterPhase } from "../../../../src/engine/phase";
import type { EngineCtx, GameState } from "../../../../src/engine/state";
import { attritionChance, attritionSystem } from "../../../../src/engine/systems/attrition";
import {
  beltSystem,
  buildStructures,
  dismantleStructures,
  miningRate,
  structureCost,
  surveyedReserve,
} from "../../../../src/engine/systems/belt";
import { logisticsSystem } from "../../../../src/engine/systems/logistics";
import { powerBalance, powerSystem, powerWave } from "../../../../src/engine/systems/power";
import { tick } from "../../../../src/engine/tick";
import { beltView } from "../../../../src/engine/views";
import { makeEngine } from "../../helpers";

function beltEngine(seed = 1) {
  const e = makeEngine(seed);
  e.state.phase = "belt";
  e.state.phaseStartedAt.belt = 0;
  return e;
}

function setCounts(state: GameState, counts: Partial<GameState["belt"]["counts"]>): void {
  Object.assign(state.belt.counts, counts);
}

function surveyAll(state: GameState): void {
  for (const s of state.belt.sectors) s.surveyed = true;
}

describe("structure cost", () => {
  it("is base × growth^n and sums over a quantity", () => {
    expect(structureCost("rig", 0, 1)).toBeCloseTo(BELT_STRUCTURES.rig.baseCost);
    expect(structureCost("rig", 3, 1)).toBeCloseTo(BELT_STRUCTURES.rig.baseCost * BELT_STRUCTURES.rig.growth ** 3);
    const sum = [0, 1, 2, 3].reduce((acc, i) => acc + BELT_STRUCTURES.foundry.baseCost * 1.1 ** (2 + i), 0);
    expect(structureCost("foundry", 2, 4)).toBeCloseTo(sum, 0);
  });
});

describe("dismantle command", () => {
  it("is locked before the belt", () => {
    const { state, ctx } = makeEngine(1);
    expect(dispatch(state, { kind: "dismantle", structure: "foundry", qty: 1 }, ctx)).toEqual({
      ok: false,
      error: { reason: "locked" },
    });
  });

  it("removes structures without a refund and refuses more than are owned", () => {
    const { state } = beltEngine();
    setCounts(state, { foundry: 12 });
    state.res.staples = 500;
    expect(dismantleStructures(state, "foundry", 10).ok).toBe(true);
    expect(state.belt.counts.foundry).toBe(2);
    expect(state.res.staples).toBe(500);
    expect(dismantleStructures(state, "foundry", 3)).toEqual({ ok: false, error: { reason: "invalid" } });
    expect(dismantleStructures(state, "foundry", 0)).toEqual({ ok: false, error: { reason: "invalid" } });
    expect(state.belt.counts.foundry).toBe(2);
  });
});

describe("build command", () => {
  it("is locked before the belt and leaves state unchanged", () => {
    const { state, ctx } = makeEngine(1);
    state.res.staples = 1e12;
    const result = dispatch(state, { kind: "build", structure: "rig", qty: 1 }, ctx);
    expect(result).toEqual({ ok: false, error: { reason: "locked" } });
    expect(state.res.staples).toBe(1e12);
  });

  it("rejects bad quantities, gated cells and gated bulk, then underfunded builds", () => {
    const { state } = beltEngine();
    state.res.staples = 1e12;
    expect(buildStructures(state, "rig", 0)).toEqual({ ok: false, error: { reason: "invalid" } });
    expect(buildStructures(state, "rig", 1.5)).toEqual({ ok: false, error: { reason: "invalid" } });
    expect(buildStructures(state, "rig", 5000)).toEqual({ ok: false, error: { reason: "invalid" } });
    expect(buildStructures(state, "cell", 1)).toEqual({ ok: false, error: { reason: "locked" } });
    expect(buildStructures(state, "rig", 10)).toEqual({ ok: false, error: { reason: "locked" } });
    state.res.staples = 1;
    expect(buildStructures(state, "rig", 1)).toEqual({ ok: false, error: { reason: "unaffordable" } });
    expect(state.res.staples).toBe(1);
  });

  it("pays the geometric cost and adds the structures", () => {
    const { state, ctx } = beltEngine();
    state.features["bulk-build"] = true;
    state.features["belt-cells"] = true;
    state.res.staples = 1e12;
    const before = state.belt.counts.rig;
    const cost = structureCost("rig", before, 10);
    expect(dispatch(state, { kind: "build", structure: "rig", qty: 10 }, ctx).ok).toBe(true);
    expect(state.belt.counts.rig).toBe(before + 10);
    expect(state.res.staples).toBeCloseTo(1e12 - cost, 0);
    expect(dispatch(state, { kind: "build", structure: "cell", qty: 1 }, ctx).ok).toBe(true);
    expect(state.belt.counts.cell).toBe(1);
  });
});

describe("mining", () => {
  it("is limited by rigs, by drivers, and by reserve", () => {
    const { state } = beltEngine();
    surveyAll(state);
    setCounts(state, { rig: 10, driver: 1 });
    expect(miningRate(state, TICK)).toBeCloseTo(200); // drivers 200 < rigs 500
    setCounts(state, { rig: 2, driver: 5 });
    expect(miningRate(state, TICK)).toBeCloseTo(100); // rigs 100 < drivers 1000
    state.stats.rigRateMult = 2;
    expect(miningRate(state, TICK)).toBeCloseTo(200);
    for (const s of state.belt.sectors) s.oreReserve = 0;
    const first = state.belt.sectors[0];
    if (first) first.oreReserve = 5; // 5 t left, 0.1 s tick
    expect(miningRate(state, TICK)).toBeCloseTo(50);
  });

  it("draws evenly from surveyed sectors and ignores hidden ones", () => {
    const { state, ctx } = beltEngine();
    setCounts(state, { rig: 4, driver: 1, collector: 10, survey: 0 });
    const [a, b, c] = state.belt.sectors;
    if (!a || !b || !c) throw new Error("sectors missing");
    a.surveyed = true;
    b.surveyed = true;
    const [ra, rb, rc] = [a.oreReserve, b.oreReserve, c.oreReserve];
    beltSystem(state, 1, ctx); // 200 t, split 100/100
    expect(a.oreReserve).toBeCloseTo(ra - 100);
    expect(b.oreReserve).toBeCloseTo(rb - 100);
    expect(c.oreReserve).toBe(rc);
    expect(state.res.ore).toBeCloseTo(200);
  });

  it("redistributes the share of a sector that runs dry and stops at zero reserve", () => {
    const { state, ctx } = beltEngine();
    setCounts(state, { rig: 4, driver: 1, collector: 10, survey: 0 });
    const [a, b] = state.belt.sectors;
    if (!a || !b) throw new Error("sectors missing");
    a.surveyed = true;
    b.surveyed = true;
    a.oreReserve = 10;
    beltSystem(state, 1, ctx);
    expect(a.oreReserve).toBe(0);
    expect(state.res.ore).toBeCloseTo(200);
    for (const s of state.belt.sectors) s.oreReserve = 0;
    beltSystem(state, 1, ctx);
    expect(state.res.ore).toBeCloseTo(200);
    expect(surveyedReserve(state)).toBe(0);
  });

  it("does nothing outside belt and beyond", () => {
    const { state, ctx } = makeEngine(1);
    setCounts(state, { rig: 4, driver: 1 });
    surveyAll(state);
    beltSystem(state, 1, ctx);
    expect(state.res.ore).toBe(0);
    state.phase = "epilogue";
    beltSystem(state, 1, ctx);
    expect(state.res.ore).toBe(0);
  });
});

describe("survey", () => {
  it("reveals sectors at about SURVEY_TIME / surveyMult per craft, deterministically", () => {
    const run = (mult: number): number => {
      const { state, ctx } = beltEngine(5);
      state.stats.surveyMult = mult;
      setCounts(state, { survey: 2 });
      for (let i = 0; i < 6000; i++) beltSystem(state, TICK, ctx); // 600 s
      return state.belt.sectors.filter((s) => s.surveyed).length;
    };
    const slow = run(1); // expectation 2 × 600 / 60 = 20
    expect(slow).toBeGreaterThan(10);
    expect(slow).toBeLessThanOrEqual(24);
    expect(run(1)).toBe(slow);
    expect(run(4)).toBe(24);
  });

  it("reveals nothing without craft", () => {
    const { state, ctx } = beltEngine();
    setCounts(state, { survey: 0 });
    for (let i = 0; i < 100; i++) beltSystem(state, TICK, ctx);
    expect(state.belt.sectors.some((s) => s.surveyed)).toBe(false);
  });
});

describe("foundry", () => {
  it("makes STAPLES_PER_TONNE staples per tonne up to its rate", () => {
    const { state, ctx } = beltEngine();
    setCounts(state, { foundry: 1, collector: 10 });
    const tonnesPerSecond = FOUNDRY_RATE / STAPLES_PER_TONNE;
    state.res.ore = 100 * tonnesPerSecond;
    logisticsSystem(state, 1, ctx);
    expect(state.res.staples).toBeCloseTo(FOUNDRY_RATE); // rate-limited
    expect(state.res.staplesTotal).toBeCloseTo(FOUNDRY_RATE);
    expect(state.res.ore).toBeCloseTo(99 * tonnesPerSecond);
    state.res.ore = 0.5; // ore-limited
    state.res.staples = 0;
    logisticsSystem(state, 1, ctx);
    expect(state.res.staples).toBeCloseTo(0.5 * STAPLES_PER_TONNE);
    expect(state.res.ore).toBeCloseTo(0);
    logisticsSystem(state, 1, ctx);
    expect(state.res.staples).toBeCloseTo(0.5 * STAPLES_PER_TONNE);
  });

  it("scales with foundryRateMult and idles outside the belt", () => {
    const { state, ctx } = beltEngine();
    setCounts(state, { foundry: 2, collector: 10 });
    state.stats.foundryRateMult = 2;
    state.res.ore = 1000 * FOUNDRY_RATE;
    logisticsSystem(state, 1, ctx);
    expect(state.res.staples).toBeCloseTo(FOUNDRY_RATE * 4);
    state.phase = "desk";
    logisticsSystem(state, 1, ctx);
    expect(state.res.staples).toBeCloseTo(FOUNDRY_RATE * 4);
  });
});

describe("power", () => {
  it("follows the orbital wave", () => {
    expect(powerWave(0)).toBeCloseTo(0.6);
    expect(powerWave(30)).toBeCloseTo(1.0);
    expect(powerWave(90)).toBeCloseTo(0.2);
  });

  it("computes supply and demand from structures and collectorOutput", () => {
    const { state } = beltEngine();
    setCounts(state, { rig: 4, driver: 2, foundry: 1, collector: 10 });
    state.t = 30;
    state.stats.collectorOutput = 1.5;
    const b = powerBalance(state, TICK);
    expect(b.supply).toBeCloseTo(15);
    expect(b.demand).toBeCloseTo(4 + 1 + 2);
    expect(b.throttle).toBe(1);
  });

  it("throttles every consumer by supply / demand once cells are empty", () => {
    const { state, ctx } = beltEngine();
    setCounts(state, { rig: 10, driver: 1, collector: 3, cell: 0, foundry: 0 });
    state.t = 30; // supply 3, demand 10.5
    const { throttle } = powerBalance(state, TICK);
    expect(throttle).toBeCloseTo(3 / 10.5);
    surveyAll(state);
    beltSystem(state, 1, ctx);
    expect(state.res.ore).toBeCloseTo(200 * (3 / 10.5)); // driver-limited 200 t/s, throttled
  });

  it("charges cells with surplus, caps them, and drains them on a deficit before throttling", () => {
    const { state, ctx } = beltEngine();
    setCounts(state, { rig: 1, collector: 4, cell: 1 });
    state.t = 30; // supply 4, demand 1
    powerSystem(state, 10, ctx);
    expect(state.res.stored).toBeCloseTo(30);
    powerSystem(state, 1000, ctx);
    expect(state.res.stored).toBe(500);
    setCounts(state, { rig: 10, collector: 0 }); // demand 10, supply 0
    expect(powerBalance(state, TICK).throttle).toBe(1);
    powerSystem(state, 10, ctx);
    expect(state.res.stored).toBeCloseTo(400);
    state.res.stored = 0.5; // less than a tick's deficit (1)
    expect(powerBalance(state, TICK).throttle).toBe(0);
    powerSystem(state, 10, ctx);
    expect(state.res.stored).toBe(0);
  });

  it("has no throttle with no demand and idles outside the belt", () => {
    const { state, ctx } = beltEngine();
    setCounts(state, { rig: 0, driver: 0, foundry: 0, collector: 0 });
    expect(powerBalance(state, TICK).throttle).toBe(1);
    state.phase = "station";
    state.res.stored = 3;
    powerSystem(state, 10, ctx);
    expect(state.res.stored).toBe(3);
  });
});

describe("attrition", () => {
  it("scales the 2 % chance by shielding, capped at 0.9", () => {
    const { state } = beltEngine();
    expect(attritionChance(state)).toBeCloseTo(0.02);
    state.stats.shielding = 0.5;
    expect(attritionChance(state)).toBeCloseTo(0.01);
    state.stats.shielding = 5;
    expect(attritionChance(state)).toBeCloseTo(0.002);
    state.stats.shielding = -1;
    expect(attritionChance(state)).toBeCloseTo(0.02);
  });

  it("rolls every 60 s, loses structures at about the expected rate, and logs calmly", () => {
    const { state, ctx, events } = beltEngine(9);
    setCounts(state, { rig: 5000, driver: 5000 });
    state.t = 59;
    attritionSystem(state, TICK, ctx);
    expect(state.belt.counts.rig).toBe(5000);
    state.t = 60;
    attritionSystem(state, TICK, ctx);
    expect(state.belt.nextAttritionAt).toBe(120);
    const lostRigs = 5000 - state.belt.counts.rig;
    const lostDrivers = 5000 - state.belt.counts.driver;
    expect(lostRigs).toBeGreaterThan(60); // expected 100, sd ≈ 10
    expect(lostRigs).toBeLessThan(140);
    expect(lostDrivers).toBeGreaterThan(60);
    expect(events.some((e) => e.kind === "log" && e.message === "msg-attrition")).toBe(true);
    expect(state.log.at(-1)?.params).toEqual({ lost: lostRigs + lostDrivers, structure: "Rigs and Mass Drivers" });
  });

  it("shielding cuts the losses and catches up missed periods", () => {
    const losses = (shielding: number): number => {
      const { state, ctx } = beltEngine(11);
      setCounts(state, { rig: 20000, driver: 0 });
      state.stats.shielding = shielding;
      state.t = 60;
      attritionSystem(state, TICK, ctx);
      return 20000 - state.belt.counts.rig;
    };
    expect(losses(0.9)).toBeLessThan(losses(0) / 4);
    const { state, ctx } = beltEngine();
    state.t = 185;
    attritionSystem(state, TICK, ctx);
    expect(state.belt.nextAttritionAt).toBe(240);
  });

  it("is quiet with nothing to lose, and idle outside the belt", () => {
    const { state, ctx, events } = beltEngine();
    setCounts(state, { rig: 0, driver: 0 });
    state.t = 60;
    attritionSystem(state, TICK, ctx);
    expect(events).toHaveLength(0);
    state.phase = "desk";
    state.t = 600;
    attritionSystem(state, TICK, ctx);
    expect(state.belt.nextAttritionAt).toBe(120);
  });
});

describe("belt entry and tick integration", () => {
  it("converts presses into rigs on entry and then mines, smelts and pays out through tick", () => {
    const { state, ctx } = makeEngine(2);
    state.desk.bench = 60;
    state.desk.line = 40;
    enterPhase(state, "belt", ctx);
    expect(state.belt.counts.rig).toBe(2);
    surveyAll(state);
    setCounts(state, { collector: 4 });
    state.t = 25;
    for (let i = 0; i < 100; i++) tick(state, TICK, ctx);
    expect(state.res.ore).toBeGreaterThan(0);
    expect(state.res.staplesTotal).toBeGreaterThan(0);
    expect(state.res.staples).toBe(state.res.staplesTotal);
  });

  it("beltView hides unsurveyed reserves and reports flow", () => {
    const { state } = beltEngine();
    surveyAll(state);
    const hidden = state.belt.sectors[3];
    if (hidden) hidden.surveyed = false;
    setCounts(state, { rig: 2, driver: 1, foundry: 1, collector: 10, cell: 1 });
    state.res.stored = 7;
    const view = beltView(state);
    expect(view.sectors).toHaveLength(24);
    expect(view.sectors[3]?.oreReserve).toBeUndefined();
    expect(view.sectors[3]?.isSurveyed).toBe(false);
    expect(view.sectors[0]?.oreReserve).toBe(state.belt.sectors[0]?.oreReserve);
    expect(view.surveyedCount).toBe(23);
    expect(view.rigCapacity).toBe(100);
    expect(view.miningRate).toBeCloseTo(100);
    expect(view.foundryCapacity).toBe(FOUNDRY_RATE);
    expect(view.power.stored).toBe(7);
    expect(view.power.capacity).toBe(500);
    expect(view.counts).not.toBe(state.belt.counts);
    expect(state.belt.counts.rig).toBe(2);
  });
});

describe("EngineCtx typing", () => {
  it("accepts a ctx without prestige", () => {
    const { ctx } = makeEngine(1);
    const bare: EngineCtx = ctx;
    expect(bare.prestige).toBeUndefined();
  });
});
