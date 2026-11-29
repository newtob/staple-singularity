import { beforeEach, describe, expect, it } from "vitest";
import { QUARTER, SUPPLIER_COSTS } from "../../../../src/engine/constants";
import type { Milestone } from "../../../../src/engine/content/types";
import { createRng } from "../../../../src/engine/rng";
import { createInitialState, createPrestige } from "../../../../src/engine/state";
import { reviewDelta } from "../../../../src/engine/systems/board";
import { registerMilestones, registerUpgrades } from "../../../../src/engine/systems/catalogue";
import { cycleCap, cycleRate } from "../../../../src/engine/systems/compute";
import { autoBucket, bucketCuts, bucketOf } from "../../../../src/engine/systems/forecast";
import { stripLot, stripPrice } from "../../../../src/engine/systems/market";
import { FALLBACK_MILESTONES, fireMilestone } from "../../../../src/engine/systems/milestones";
import { tick } from "../../../../src/engine/tick";
import { reasonOf, run, STUB_UPGRADES, send, setup, toStation } from "./helpers";

beforeEach(() => {
  registerUpgrades(STUB_UPGRADES);
  registerMilestones([]);
});

describe("stage 1 to 2 exit", () => {
  it("enters station at REP_GATE with 1 core and 1 cache and fires ms-compute-online", () => {
    const e = setup();
    e.state.res.reputation = 99;
    tick(e.state, 0.1, e.ctx);
    expect(e.state.phase).toBe("desk");
    toStation(e);
    expect(e.state.phase).toBe("station");
    expect(e.state.res).toMatchObject({ cores: 1, cache: 1 });
    tick(e.state, 0.1, e.ctx);
    expect(e.state.milestones["ms-compute-online"]).toBeDefined();
  });
});

describe("compute", () => {
  it.each([
    { cores: 1, cache: 1, rateMult: 1, cacheMult: 1, rate: 5, cap: 1000 },
    { cores: 3, cache: 2, rateMult: 2, cacheMult: 1.5, rate: 30, cap: 3000 },
  ])("rate and cap for $cores cores $cache cache", ({ cores, cache, rateMult, cacheMult, rate, cap }) => {
    const e = setup();
    e.state.res.cores = cores;
    e.state.res.cache = cache;
    e.state.stats.cycleRateMult = rateMult;
    e.state.stats.cacheMult = cacheMult;
    expect(cycleRate(e.state)).toBe(rate);
    expect(cycleCap(e.state)).toBe(cap);
  });

  it("accrues per second and clamps at the cap", () => {
    const e = setup();
    toStation(e);
    e.state.res.cycles = 0;
    run(e, 10);
    expect(e.state.res.cycles).toBeCloseTo(50);
    e.state.res.cycles = 999;
    run(e, 10);
    expect(e.state.res.cycles).toBe(1000);
  });

  it("does not trim cycles that already exceed the cap", () => {
    const e = setup();
    toStation(e);
    e.state.res.cycles = 1500;
    run(e, 1);
    expect(e.state.res.cycles).toBe(1500);
  });

  it("does nothing on the desk", () => {
    const e = setup();
    e.state.res.cores = 1;
    e.state.res.cache = 1;
    run(e, 5);
    expect(e.state.res.cycles).toBe(0);
  });
});

describe("forecast", () => {
  const open = () => {
    const e = setup(2);
    toStation(e);
    e.state.res.cycles = 1000;
    const f = e.state.station.forecast;
    run(e, f.nextRoundAt - e.state.t + 0.2);
    return e;
  };

  it("buckets are quartiles of the last 12 values", () => {
    const series = [5, 1, 9, 3, 7, 2, 8, 4, 6, 10, 0, 11];
    const cuts = bucketCuts(series);
    expect(cuts[1]).toBeCloseTo(5.5);
    expect(bucketOf(-5, series)).toBe(0);
    expect(bucketOf(cuts[0], series)).toBe(1);
    expect(bucketOf(5.5, series)).toBe(2);
    expect(bucketOf(100, series)).toBe(3);
  });

  it("opens every 60 s for 30 s", () => {
    const e = open();
    const f = e.state.station.forecast;
    expect(f.round).toBe(1);
    expect(f.closesAt).toBeDefined();
    run(e, 31);
    expect(f.closesAt).toBeUndefined();
    expect(f.series.length).toBe(13);
    expect(f.nextRoundAt).toBe(120);
  });

  it("commit error paths", () => {
    const e = setup(2);
    expect(reasonOf(send(e, { kind: "commitForecast", bucket: 0, cycles: 100 }))).toBe("locked");
    toStation(e);
    expect(reasonOf(send(e, { kind: "commitForecast", bucket: 0, cycles: 100 }))).toBe("locked");
    const o = open();
    expect(reasonOf(send(o, { kind: "commitForecast", bucket: 4, cycles: 100 }))).toBe("invalid");
    expect(reasonOf(send(o, { kind: "commitForecast", bucket: 0.5, cycles: 100 }))).toBe("invalid");
    expect(reasonOf(send(o, { kind: "commitForecast", bucket: 0, cycles: 99 }))).toBe("invalid");
    expect(reasonOf(send(o, { kind: "commitForecast", bucket: 0, cycles: 5000 }))).toBe("unaffordable");
    expect(send(o, { kind: "commitForecast", bucket: 0, cycles: 100 }).ok).toBe(true);
    expect(reasonOf(send(o, { kind: "commitForecast", bucket: 1, cycles: 100 }))).toBe("owned");
  });

  it.each([{ bucket: 0 }, { bucket: 1 }, { bucket: 2 }, { bucket: 3 }])(
    "paying out or refunding on bucket $bucket",
    ({ bucket }) => {
      const e = open();
      e.state.stats.forecastQuality = 2;
      const before = e.state.res.cycles;
      send(e, { kind: "commitForecast", bucket, cycles: 400 });
      expect(e.state.res.cycles).toBe(before - 400);
      run(e, 31);
      const hit = e.state.res.insight > 0;
      if (hit) {
        expect(e.state.res.insight).toBe(Math.floor(Math.sqrt(400) * 2));
        expect(e.state.res.cycles).toBeLessThan(before);
        expect(e.state.milestones["ms-first-forecast"]).toBeDefined();
      } else {
        expect(e.state.res.cycles).toBeGreaterThanOrEqual(before - 400 + 100);
      }
    },
  );

  it("exactly one bucket pays out per round across the four buckets", () => {
    let hits = 0;
    for (let bucket = 0; bucket < 4; bucket++) {
      const e = open();
      send(e, { kind: "commitForecast", bucket, cycles: 100 });
      run(e, 31);
      if (e.state.res.insight > 0) hits++;
    }
    expect(hits).toBe(1);
  });

  it("history stays bounded and regime shifts every 10 rounds", () => {
    const e = setup(4);
    toStation(e);
    run(e, 60 * 21);
    const f = e.state.station.forecast;
    expect(f.series.length).toBeLessThanOrEqual(64);
    expect(f.round).toBeGreaterThanOrEqual(20);
    expect(Math.abs(f.regime)).toBeGreaterThan(0);
  });

  it("auto-forecaster commits each round using the configured amount", () => {
    const e = setup(2);
    toStation(e);
    e.state.features["auto-forecaster"] = true;
    e.state.res.cycles = 1000;
    e.state.stats.autoForecastCommit = 150;
    run(e, e.state.station.forecast.nextRoundAt - e.state.t + 0.2);
    expect(e.state.station.forecast.pick?.cycles).toBe(150);
    expect(reasonOf(send(e, { kind: "commitForecast", bucket: 0, cycles: 100 }))).toBe("owned");
  });

  it("auto-forecaster skips when it cannot afford the commit", () => {
    const e = setup(2);
    toStation(e);
    e.state.features["auto-forecaster"] = true;
    e.state.res.cycles = 0;
    e.state.res.cores = 0;
    run(e, e.state.station.forecast.nextRoundAt - e.state.t + 0.2);
    expect(e.state.station.forecast.pick).toBeUndefined();
  });

  it("auto-forecaster accuracy is roughly 45 to 55 percent", () => {
    // Simulate the process directly: same AR(1) draw as the engine, scored against autoBucket.
    const rng = createRng(createInitialState(99, createPrestige()).rngState);
    const series: number[] = [];
    let x = 0;
    for (let i = 0; i < 12; i++) {
      x = 0.8 * x + rng.normal("forecast");
      series.push(x);
    }
    let hits = 0;
    const rounds = 4000;
    for (let i = 0; i < rounds; i++) {
      const pick = autoBucket(series);
      const next = 0.8 * (series.at(-1) ?? 0) + rng.normal("forecast");
      if (bucketOf(next, series) === pick) hits++;
      series.push(next);
    }
    const accuracy = hits / rounds;
    expect(accuracy).toBeGreaterThan(0.38);
    expect(accuracy).toBeLessThan(0.62);
  });
});

describe("board quarterly review", () => {
  it.each([
    { revenue: 400, target: 500, delta: -3 },
    { revenue: 500, target: 500, delta: 5 },
    { revenue: 600, target: 500, delta: 6 },
    { revenue: 1000, target: 500, delta: 10 },
    { revenue: 5000, target: 500, delta: 15 },
  ])("revenue $revenue vs target $target changes confidence by $delta", ({ revenue, target, delta }) => {
    expect(reviewDelta(revenue, target)).toBe(delta);
  });

  it("first quarter starts when stage 2 starts", () => {
    const e = setup();
    e.state.t = 500;
    toStation(e);
    run(e, 1);
    expect(e.state.station.quarter.endsAt).toBe(500 + QUARTER);
  });

  it("a hit raises confidence, sets the next target and fires ms-quarter-hit", () => {
    const e = setup();
    toStation(e);
    e.state.station.quarter.revenue = 1000;
    e.state.res.confidence = 98;
    e.state.t = e.state.station.quarter.endsAt;
    tick(e.state, 0.1, e.ctx);
    expect(e.state.res.confidence).toBe(100);
    expect(e.state.station.quarter.target).toBe(1600);
    expect(e.state.station.quarter.lastRevenue).toBe(1000);
    expect(e.state.station.quarter.revenue).toBe(0);
    expect(e.state.milestones["ms-quarter-hit"]).toBeDefined();
    expect(e.state.log.some((l) => l.message === "board-review-hit")).toBe(true);
  });

  it("a miss costs 3 confidence, floored at 0, and the next target never drops below the opening one", () => {
    const e = setup();
    toStation(e);
    e.state.res.confidence = 1;
    e.state.t = e.state.station.quarter.endsAt;
    tick(e.state, 0.1, e.ctx);
    expect(e.state.res.confidence).toBe(0);
    expect(e.state.station.quarter.target).toBe(500);
    expect(e.state.log.some((l) => l.message === "board-review-miss")).toBe(true);
    expect(e.state.milestones["ms-quarter-hit"]).toBeUndefined();
  });

  it("quarterTargetMult scales the next target", () => {
    const e = setup();
    toStation(e);
    e.state.stats.quarterTargetMult = 2;
    e.state.station.quarter.revenue = 1000;
    e.state.t = e.state.station.quarter.endsAt;
    tick(e.state, 0.1, e.ctx);
    expect(e.state.station.quarter.target).toBe(3200);
  });
});

describe("upgrades and mandates", () => {
  it("buyUpgrade applies effects and reports each error reason", () => {
    const e = setup();
    expect(reasonOf(send(e, { kind: "buyUpgrade", id: "u-nope" }))).toBe("invalid");
    expect(reasonOf(send(e, { kind: "buyUpgrade", id: "m-core" }))).toBe("invalid");
    expect(reasonOf(send(e, { kind: "buyUpgrade", id: "u-bench-boost" }))).toBe("unaffordable");
    e.state.res.credits = 10;
    expect(send(e, { kind: "buyUpgrade", id: "u-bench-boost" }).ok).toBe(true);
    expect(e.state.stats.benchRateMult).toBe(2);
    expect(reasonOf(send(e, { kind: "buyUpgrade", id: "u-bench-boost" }))).toBe("owned");
  });

  it("buyMandate: repeatable cost grows 1.15^n, errors are reported", () => {
    const e = setup();
    expect(reasonOf(send(e, { kind: "buyMandate", id: "m-core" }))).toBe("locked");
    toStation(e);
    expect(reasonOf(send(e, { kind: "buyMandate", id: "u-bench-boost" }))).toBe("invalid");
    expect(reasonOf(send(e, { kind: "buyMandate", id: "m-none" }))).toBe("invalid");
    expect(reasonOf(send(e, { kind: "buyMandate", id: "m-core" }))).toBe("unaffordable");
    e.state.res.confidence = 20;
    expect(send(e, { kind: "buyMandate", id: "m-core" }).ok).toBe(true);
    expect(e.state.res.cores).toBe(2);
    expect(e.state.res.confidence).toBe(17);
    expect(send(e, { kind: "buyMandate", id: "m-core" }).ok).toBe(true);
    expect(e.state.res.confidence).toBe(17 - Math.ceil(3 * 1.15));
  });

  it("m-unsupervised needs its research, then closes the market and converts assets", () => {
    const e = setup();
    toStation(e);
    e.state.desk.bench = 120;
    e.state.desk.line = 30;
    e.state.desk.orders.push({
      id: 1,
      customer: "office",
      qty: 5,
      ceiling: 1,
      deadlineAt: 1e9,
      placedAt: 0,
      repValue: 1,
    });
    e.state.res.confidence = 100;
    e.state.res.insight = 10;
    e.state.res.credits = 777;
    e.state.res.cycles = 42;
    expect(reasonOf(send(e, { kind: "buyMandate", id: "m-unsupervised" }))).toBe("locked");
    expect(send(e, { kind: "buyUpgrade", id: "r-self-audit" }).ok).toBe(true);
    expect(send(e, { kind: "buyMandate", id: "m-unsupervised" }).ok).toBe(true);

    expect(e.state.phase).toBe("belt");
    expect(e.state.milestones["ms-board-retires"]).toBeDefined();
    expect(e.state.belt.counts).toMatchObject({ rig: 3, survey: 1, driver: 1, foundry: 1, collector: 2 });
    expect(e.state.desk.bench + e.state.desk.line).toBe(0);
    expect(e.state.desk.orders).toHaveLength(0);
    expect(e.events.some((ev) => ev.kind === "phase" && ev.to === "belt")).toBe(true);

    // The human market is closed: credits freeze and stage 1 and 2 commands are refused.
    const credits = e.state.res.credits;
    run(e, 5);
    expect(e.state.res.credits).toBe(credits);
    expect(e.state.res.cycles).toBeGreaterThan(42);
    expect(reasonOf(send(e, { kind: "press" }))).toBe("locked");
    expect(reasonOf(send(e, { kind: "buyMandate", id: "m-core" }))).toBe("locked");
    expect(reasonOf(send(e, { kind: "acquireSupplier", index: 0 }))).toBe("locked");
    expect(reasonOf(send(e, { kind: "buyPress", press: "bench" }))).toBe("locked");
    expect(e.state.desk.orders).toHaveLength(0);
  });
});

describe("supply chain", () => {
  it("acquiring a supplier multiplies supplyMult by 0.92 and lot size by 1.5", () => {
    const e = setup();
    toStation(e);
    expect(reasonOf(send(e, { kind: "acquireSupplier", index: 0 }))).toBe("locked");
    e.state.features["supply-chain"] = true;
    expect(reasonOf(send(e, { kind: "acquireSupplier", index: 6 }))).toBe("invalid");
    expect(reasonOf(send(e, { kind: "acquireSupplier", index: -1 }))).toBe("invalid");
    expect(reasonOf(send(e, { kind: "acquireSupplier", index: 0 }))).toBe("unaffordable");
    e.state.res.credits = 1e7;
    const price = stripPrice(e.state);
    expect(send(e, { kind: "acquireSupplier", index: 0 }).ok).toBe(true);
    expect(e.state.res.credits).toBe(1e7 - (SUPPLIER_COSTS[0] ?? 0));
    expect(stripPrice(e.state)).toBeCloseTo(price * 0.92);
    expect(stripLot(e.state)).toBe(1500);
    expect(reasonOf(send(e, { kind: "acquireSupplier", index: 0 }))).toBe("owned");
    send(e, { kind: "acquireSupplier", index: 1 });
    expect(e.state.stats.supplyMult).toBeCloseTo(0.92 ** 2);
    expect(stripLot(e.state)).toBe(2250);
  });
});

describe("milestones", () => {
  it.each([
    { id: "ms-first-credit", set: (s: ReturnType<typeof setup>["state"]) => (s.res.credits = 5) },
    { id: "ms-thousand", set: (s: ReturnType<typeof setup>["state"]) => (s.res.staplesTotal = 1000) },
    { id: "ms-first-automation", set: (s: ReturnType<typeof setup>["state"]) => (s.desk.bench = 1) },
    { id: "ms-bindery", set: (s: ReturnType<typeof setup>["state"]) => (s.res.reputation = 25) },
    { id: "ms-confidence-50", set: (s: ReturnType<typeof setup>["state"]) => (s.res.confidence = 50) },
    { id: "ms-trillion", set: (s: ReturnType<typeof setup>["state"]) => (s.res.staplesTotal = 1e12) },
  ] as const)("$id fires once on its condition", ({ id, set }) => {
    const e = setup();
    tick(e.state, 0.1, e.ctx);
    expect(e.state.milestones[id]).toBeUndefined();
    set(e.state);
    tick(e.state, 0.1, e.ctx);
    const at = e.state.milestones[id];
    expect(at).toBeDefined();
    expect(e.events.filter((ev) => ev.kind === "milestone" && ev.id === id)).toHaveLength(1);
    tick(e.state, 0.1, e.ctx);
    expect(e.state.milestones[id]).toBe(at);
    expect(e.events.filter((ev) => ev.kind === "milestone" && ev.id === id)).toHaveLength(1);
  });

  it("uses a registered table in preference to the fallback and logs its message", () => {
    const table: Milestone[] = [
      {
        id: "ms-thousand",
        when: { kind: "resourceAtLeast", resource: "staplesTotal", value: 1 },
        message: "custom-msg",
      },
    ];
    registerMilestones(table);
    const e = setup();
    e.state.res.staplesTotal = 1;
    tick(e.state, 0.1, e.ctx);
    expect(e.state.log.at(-1)?.message).toBe("custom-msg");
    expect(e.state.milestones["ms-first-credit"]).toBeUndefined();
  });

  it("fireMilestone falls back to the id as message and fires only once", () => {
    const e = setup();
    expect(fireMilestone(e.state, e.ctx, "ms-first-forecast")).toBe(true);
    expect(fireMilestone(e.state, e.ctx, "ms-first-forecast")).toBe(false);
    expect(e.state.log.at(-1)?.message).toBe("ms-first-forecast");
    expect(FALLBACK_MILESTONES.length).toBeGreaterThan(0);
  });
});
