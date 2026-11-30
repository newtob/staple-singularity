import { describe, expect, it } from "vitest";
import { STAT_DEFAULTS } from "../../src/engine/constants";
import { apply, evaluate, purchase, upgradeCost } from "../../src/engine/content/interpret";
import { MESSAGE_IDS } from "../../src/engine/content/messages";
import {
  type Condition,
  ConditionSchema,
  type Effect,
  EffectSchema,
  type MessageId,
  RESOURCE_IDS,
  type Upgrade,
  UpgradeSchema,
} from "../../src/engine/content/types";
import { createRng } from "../../src/engine/rng";
import { makeEngine } from "./helpers";

const makeUpgrade = (over: Partial<Upgrade> = {}): Upgrade => ({
  id: "u-steady-hands",
  category: "production",
  title: "Test Upgrade",
  description: "A test.",
  cost: { credits: 10 },
  visibleWhen: { kind: "phaseAtLeast", phase: "desk" },
  requires: [],
  effects: [{ kind: "multiply", stat: "benchRateMult", by: 2 }],
  ...over,
});

describe("evaluate", () => {
  it("handles every leaf condition", () => {
    const { state } = makeEngine();
    state.res.credits = 5;
    state.desk.bench = 2;
    state.belt.counts.rig = 3;
    state.owned["u-bench-tuning"] = 1;
    state.milestones["ms-thousand"] = 10;
    const cases: readonly (readonly [Condition, boolean])[] = [
      [{ kind: "phaseAtLeast", phase: "desk" }, true],
      [{ kind: "phaseAtLeast", phase: "station" }, false],
      [{ kind: "resourceAtLeast", resource: "credits", value: 5 }, true],
      [{ kind: "resourceAtLeast", resource: "credits", value: 6 }, false],
      [{ kind: "countAtLeast", structure: "bench", value: 2 }, true],
      [{ kind: "countAtLeast", structure: "line", value: 1 }, false],
      [{ kind: "countAtLeast", structure: "rig", value: 3 }, true],
      [{ kind: "countAtLeast", structure: "rig", value: 4 }, false],
      [{ kind: "owned", id: "u-bench-tuning" }, true],
      [{ kind: "owned", id: "u-bench-alignment" }, false],
      [{ kind: "milestone", id: "ms-thousand" }, true],
      [{ kind: "milestone", id: "ms-trillion" }, false],
    ];
    for (const [cond, expected] of cases) expect(evaluate(cond, state)).toBe(expected);
  });

  it("combines with all and any, including empty lists", () => {
    const { state } = makeEngine();
    const yes: Condition = { kind: "phaseAtLeast", phase: "desk" };
    const no: Condition = { kind: "phaseAtLeast", phase: "beyond" };
    expect(evaluate({ kind: "all", of: [yes, yes] }, state)).toBe(true);
    expect(evaluate({ kind: "all", of: [yes, no] }, state)).toBe(false);
    expect(evaluate({ kind: "any", of: [no, yes] }, state)).toBe(true);
    expect(evaluate({ kind: "any", of: [no, no] }, state)).toBe(false);
    expect(evaluate({ kind: "all", of: [] }, state)).toBe(true);
    expect(evaluate({ kind: "any", of: [] }, state)).toBe(false);
  });

  it("never throws on random states and conditions", () => {
    const { state } = makeEngine();
    const rng = createRng({ orders: 1, market: 2, forecast: 3, belt: 4, cosmos: 5, messages: 6 });
    for (let i = 0; i < 1000; i++) {
      for (const key of RESOURCE_IDS)
        state.res[key] = rng.chance("orders", 0.1) ? Number.NaN : rng.range("orders", -1e6, 1e12);
      const cond: Condition = {
        kind: "any",
        of: [
          { kind: "resourceAtLeast", resource: "credits", value: rng.range("market", -10, 1e9) },
          {
            kind: "all",
            of: [
              { kind: "owned", id: "u-extra-bay" },
              { kind: "milestone", id: "ms-binding" },
            ],
          },
        ],
      };
      expect(() => evaluate(cond, state)).not.toThrow();
    }
  });
});

describe("apply", () => {
  it("multiplies and adds stats", () => {
    const { state, ctx } = makeEngine();
    apply({ kind: "multiply", stat: "benchRateMult", by: 1.5 }, state, ctx);
    apply({ kind: "add", stat: "orderSlots", amount: 2 }, state, ctx);
    expect(state.stats.benchRateMult).toBe(1.5);
    expect(state.stats.orderSlots).toBe(STAT_DEFAULTS.orderSlots + 2);
  });

  it("unlocks features, grants resources and logs", () => {
    const { state, ctx, events } = makeEngine();
    apply({ kind: "unlock", feature: "line-press" }, state, ctx);
    apply({ kind: "grant", resource: "credits", amount: 7 }, state, ctx);
    apply({ kind: "log", message: "msg-ms-thousand" }, state, ctx);
    expect(state.features["line-press"]).toBe(true);
    expect(state.res.credits).toBe(7);
    expect(state.log.at(-1)?.message).toBe("msg-ms-thousand");
    expect(events).toEqual([{ kind: "log", message: "msg-ms-thousand" }]);
  });

  it("keeps the log to its ring-buffer size and passes params through", () => {
    const { state, ctx, events } = makeEngine();
    const pick = (i: number): MessageId => MESSAGE_IDS[i % MESSAGE_IDS.length] ?? "msg-attrition";
    for (let i = 0; i < 230; i++) apply({ kind: "log", message: pick(i) }, state, ctx);
    expect(state.log).toHaveLength(200);
    expect(state.log[0]?.message).toBe(pick(30));
    expect(events).toHaveLength(230);
  });
});

describe("purchase", () => {
  it("deducts cost, applies effects and records ownership", () => {
    const { state, ctx } = makeEngine();
    state.res.credits = 25;
    const result = purchase(state, makeUpgrade(), ctx);
    expect(result.ok).toBe(true);
    expect(state.res.credits).toBe(15);
    expect(state.stats.benchRateMult).toBe(2);
    expect(state.owned["u-steady-hands"]).toBe(1);
  });

  it("rejects an owned one-shot", () => {
    const { state, ctx } = makeEngine();
    state.res.credits = 100;
    expect(purchase(state, makeUpgrade(), ctx).ok).toBe(true);
    const again = purchase(state, makeUpgrade(), ctx);
    expect(again).toEqual({ ok: false, error: { reason: "owned" } });
    expect(state.res.credits).toBe(90);
  });

  it("rejects when not visible or a prerequisite is missing, leaving state unchanged", () => {
    const { state, ctx } = makeEngine();
    state.res.credits = 100;
    const before = structuredClone(state);
    const hidden = makeUpgrade({ visibleWhen: { kind: "phaseAtLeast", phase: "station" } });
    expect(purchase(state, hidden, ctx)).toEqual({ ok: false, error: { reason: "locked" } });
    const gated = makeUpgrade({ requires: ["u-grace-terms"] });
    expect(purchase(state, gated, ctx)).toEqual({ ok: false, error: { reason: "locked" } });
    expect(state).toEqual(before);
  });

  it("rejects an unaffordable purchase, leaving state unchanged", () => {
    const { state, ctx } = makeEngine();
    state.res.credits = 9;
    const before = structuredClone(state);
    const multi = makeUpgrade({ cost: { credits: 5, insight: 1 } });
    expect(purchase(state, multi, ctx)).toEqual({ ok: false, error: { reason: "unaffordable" } });
    expect(state).toEqual(before);
  });

  it("charges every currency in a multi-currency cost", () => {
    const { state, ctx } = makeEngine();
    state.res.credits = 10;
    state.res.insight = 4;
    state.res.cycles = 9;
    expect(purchase(state, makeUpgrade({ cost: { credits: 10, insight: 3, cycles: 9 } }), ctx).ok).toBe(true);
    expect([state.res.credits, state.res.insight, state.res.cycles]).toEqual([0, 1, 0]);
  });

  it("supports repeatables with growing cost rounded up, up to max", () => {
    const { state, ctx } = makeEngine();
    state.res.confidence = 1000;
    const rep = makeUpgrade({ id: "m-core", cost: { confidence: 3 }, repeatable: { max: 3, costGrowth: 1.15 } });
    expect(upgradeCost(rep, 0)).toEqual({ confidence: 3 });
    expect(upgradeCost(rep, 1)).toEqual({ confidence: 4 });
    expect(upgradeCost(rep, 5)).toEqual({ confidence: Math.ceil(3 * 1.15 ** 5) });
    for (let i = 0; i < 3; i++) expect(purchase(state, rep, ctx).ok).toBe(true);
    expect(state.owned["m-core"]).toBe(3);
    expect(purchase(state, rep, ctx)).toEqual({ ok: false, error: { reason: "owned" } });
    expect(state.stats.benchRateMult).toBe(8);
  });

  it("applies effects in order", () => {
    const { state, ctx } = makeEngine();
    state.res.credits = 10;
    const up = makeUpgrade({
      effects: [
        { kind: "add", stat: "manualPress", amount: 1 },
        { kind: "multiply", stat: "manualPress", by: 3 },
      ],
    });
    purchase(state, up, ctx);
    expect(state.stats.manualPress).toBe(6);
  });
});

describe("content schemas", () => {
  it("accepts a valid upgrade and rejects malformed ones", () => {
    expect(UpgradeSchema.safeParse(makeUpgrade()).success).toBe(true);
    expect(UpgradeSchema.safeParse({ ...makeUpgrade(), cost: { credits: -1 } }).success).toBe(false);
    expect(UpgradeSchema.safeParse({ ...makeUpgrade(), title: "" }).success).toBe(false);
  });

  it("validates nested conditions and effects", () => {
    const cond: Condition = { kind: "all", of: [{ kind: "any", of: [{ kind: "owned", id: "u-outreach-cadence" }] }] };
    expect(ConditionSchema.safeParse(cond).success).toBe(true);
    expect(ConditionSchema.safeParse({ kind: "resourceAtLeast", resource: "gold", value: 1 }).success).toBe(false);
    const effect: Effect = { kind: "grant", resource: "credits", amount: 1 };
    expect(EffectSchema.safeParse(effect).success).toBe(true);
    expect(EffectSchema.safeParse({ kind: "multiply", stat: "nope", by: 2 }).success).toBe(false);
  });
});
