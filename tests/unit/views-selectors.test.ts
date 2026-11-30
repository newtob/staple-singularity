import { describe, expect, it } from "vitest";
import { AI_AGENT_COST, REP_GATE, STRIP_RUNOUT_WARN, STRIP_SAMPLE_COUNT, TICK } from "../../src/engine/constants";
import { UPGRADE_BY_ID } from "../../src/engine/content/upgrades";
import { tick } from "../../src/engine/tick";
import { panelBadges, stageObjective } from "../../src/engine/views";
import { makeEngine } from "./helpers";

/** Eleven samples falling by `perSecond` each second, ending at `last`. */
function falling(last: number, perSecond: number): number[] {
  return Array.from({ length: STRIP_SAMPLE_COUNT }, (_, i) => last + perSecond * (STRIP_SAMPLE_COUNT - 1 - i));
}

describe("strip samples", () => {
  it("are pushed once per whole game second, oldest first, and capped", () => {
    const e = makeEngine();
    e.state.desk.nextOrderIn = 1e9;
    for (let i = 0; i < 50; i++) tick(e.state, TICK, e.ctx);
    expect(e.state.desk.stripSamples).toHaveLength(5);
    for (let i = 0; i < 200; i++) tick(e.state, TICK, e.ctx);
    expect(e.state.desk.stripSamples).toHaveLength(STRIP_SAMPLE_COUNT);
  });

  it("are not taken once the human market has closed", () => {
    const e = makeEngine();
    e.state.phase = "belt";
    for (let i = 0; i < 50; i++) tick(e.state, TICK, e.ctx);
    expect(e.state.desk.stripSamples).toEqual([]);
  });
});

describe("panelBadges: market", () => {
  it("is 1 when strip runs out within STRIP_RUNOUT_WARN seconds at the sampled net rate", () => {
    const e = makeEngine();
    e.state.desk.stripSamples = falling(STRIP_RUNOUT_WARN, 1);
    e.state.res.strip = STRIP_RUNOUT_WARN;
    expect(panelBadges(e.state).market).toBe(1);
  });

  it("is 0 just outside the warning window", () => {
    const e = makeEngine();
    e.state.desk.stripSamples = falling(STRIP_RUNOUT_WARN + 1, 1);
    e.state.res.strip = STRIP_RUNOUT_WARN + 1;
    expect(panelBadges(e.state).market).toBe(0);
  });

  it("is 0 with fewer than 2 samples", () => {
    const e = makeEngine();
    e.state.res.strip = 1;
    e.state.desk.stripSamples = [];
    expect(panelBadges(e.state).market).toBe(0);
    e.state.desk.stripSamples = [50];
    expect(panelBadges(e.state).market).toBe(0);
  });

  it("is 0 when the net rate is flat or rising", () => {
    const e = makeEngine();
    e.state.res.strip = 5;
    e.state.desk.stripSamples = [5, 5, 5];
    expect(panelBadges(e.state).market).toBe(0);
    e.state.desk.stripSamples = [1, 3, 5];
    expect(panelBadges(e.state).market).toBe(0);
  });

  it("works with exactly 2 samples and counts in the station phase", () => {
    const e = makeEngine();
    e.state.phase = "station";
    e.state.res.strip = 30;
    e.state.desk.stripSamples = [40, 30];
    expect(panelBadges(e.state).market).toBe(1);
  });

  it("is 0 once the human market has closed", () => {
    const e = makeEngine();
    e.state.phase = "belt";
    e.state.res.strip = 5;
    e.state.desk.stripSamples = falling(5, 1);
    expect(panelBadges(e.state)).toEqual({ market: 0, orders: 0 });
  });
});

describe("panelBadges: orders", () => {
  function order(id: number, qty: number) {
    return { id, customer: "office" as const, qty, ceiling: 0.12, placedAt: 0, deadlineAt: 100, repValue: 1 };
  }

  it("counts open orders that fit the staples on hand, each on its own", () => {
    const e = makeEngine();
    e.state.res.staples = 100;
    e.state.desk.orders = [order(1, 60), order(2, 100), order(3, 101), order(4, 70)];
    expect(panelBadges(e.state).orders).toBe(3);
  });

  it("is 0 with no orders or no staples, and 0 once the market has closed", () => {
    const e = makeEngine();
    expect(panelBadges(e.state).orders).toBe(0);
    e.state.desk.orders = [order(1, 10)];
    e.state.res.staples = 9;
    expect(panelBadges(e.state).orders).toBe(0);
    e.state.res.staples = 10;
    expect(panelBadges(e.state).orders).toBe(1);
    e.state.phase = "belt";
    expect(panelBadges(e.state).orders).toBe(0);
  });
});

describe("stageObjective", () => {
  it("in the desk phase tracks reputation and the AI Agent cost", () => {
    const e = makeEngine();
    e.state.res.reputation = 40;
    e.state.res.credits = 10;
    const objective = stageObjective(e.state);
    expect(objective?.steps).toHaveLength(2);
    expect(objective?.steps[0]).toMatchObject({ current: 40, target: REP_GATE, done: false });
    expect(objective?.steps[1]).toMatchObject({ current: 10, target: AI_AGENT_COST, done: false });
    e.state.res.reputation = 500;
    e.state.res.credits = 500;
    const full = stageObjective(e.state);
    expect(full?.steps[0]).toMatchObject({ current: REP_GATE, done: true });
    expect(full?.steps[1]).toMatchObject({ current: AI_AGENT_COST, done: false });
  });

  it("in the station phase tracks confidence, Self-Audit and the mandate", () => {
    const e = makeEngine();
    e.state.phase = "station";
    const target = UPGRADE_BY_ID.get("m-unsupervised")?.cost.confidence ?? Number.NaN;
    e.state.res.confidence = target / 2;
    let objective = stageObjective(e.state);
    expect(objective?.steps).toHaveLength(3);
    expect(objective?.steps[0]).toMatchObject({ current: target / 2, target, done: false });
    expect(objective?.steps[1]).toMatchObject({ current: 0, target: 1, done: false });

    e.state.res.confidence = target + 10;
    e.state.owned["r-self-audit"] = 1;
    objective = stageObjective(e.state);
    expect(objective?.steps.map((s) => s.done)).toEqual([true, true, false]);
    expect(objective?.steps[0]?.current).toBe(target);

    e.state.owned["m-unsupervised"] = 1;
    expect(stageObjective(e.state)?.steps.map((s) => s.done)).toEqual([true, true, true]);
  });

  it.each(["belt", "beyond", "epilogue"] as const)("is undefined in %s", (phase) => {
    const e = makeEngine();
    e.state.phase = phase;
    expect(stageObjective(e.state)).toBeUndefined();
  });
});
