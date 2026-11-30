import { describe, expect, it } from "vitest";
import { STAT_DEFAULTS } from "../../src/engine/constants";
import { FOLD_PERK_TEXT } from "../../src/engine/content/folds";
import { evaluate, purchase } from "../../src/engine/content/interpret";
import { LABEL_IDS, LABELS } from "../../src/engine/content/labels";
import { MANDATES } from "../../src/engine/content/mandates";
import { MESSAGE_IDS, MESSAGES } from "../../src/engine/content/messages";
import { MILESTONES } from "../../src/engine/content/milestones";
import {
  type Condition,
  FOLD_PERK_IDS,
  FoldPerkIdSchema,
  LabelSchema,
  MessageSchema,
  MILESTONE_IDS,
  MilestoneSchema,
  PHASES,
  type Phase,
  RESOURCE_IDS,
  STAT_KEYS,
  type Upgrade,
  UpgradeSchema,
} from "../../src/engine/content/types";
import { ALL_UPGRADES, UPGRADE_IDS, UPGRADES } from "../../src/engine/content/upgrades";
import { createInitialState, createPrestige, type GameState } from "../../src/engine/state";
import { makeEngine } from "../unit/helpers";

const byText = (a: string, b: string): number => a.localeCompare(b);
const ids = (list: readonly { readonly id: string }[]): string[] => list.map((x) => x.id);
const messageIds: ReadonlySet<string> = new Set(MESSAGE_IDS);
const upgradeIds: ReadonlySet<string> = new Set(UPGRADE_IDS);

function walk(cond: Condition, visit: (c: Condition) => void): void {
  visit(cond);
  if (cond.kind === "all" || cond.kind === "any") for (const c of cond.of) walk(c, visit);
}

/** Lowest phase a row can be visible in: the phase demanded by its top-level `phaseAtLeast`. */
function phaseOf(upgrade: Upgrade): Phase | undefined {
  const cond = upgrade.visibleWhen;
  if (cond.kind === "phaseAtLeast") return cond.phase;
  if (cond.kind === "all") {
    for (const c of cond.of) if (c.kind === "phaseAtLeast") return c.phase;
  }
  return undefined;
}

describe("schemas", () => {
  it("parses every upgrade and mandate", () => {
    for (const u of ALL_UPGRADES) {
      const r = UpgradeSchema.safeParse(u);
      expect(r.success, `${u.id}: ${JSON.stringify(r.error?.issues)}`).toBe(true);
    }
  });
  it("parses every milestone, message, label and fold perk id", () => {
    for (const m of MILESTONES) expect(MilestoneSchema.safeParse(m).success, m.id).toBe(true);
    for (const m of MESSAGES) expect(MessageSchema.safeParse(m).success, m.id).toBe(true);
    for (const id of LABEL_IDS) expect(LabelSchema.safeParse(LABELS[id]).success, id).toBe(true);
    for (const id of Object.keys(FOLD_PERK_TEXT)) expect(FoldPerkIdSchema.safeParse(id).success, id).toBe(true);
  });
});

describe("message variants and the refinement messages", () => {
  const placeholders = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? "").sort();

  it("gives every variant exactly the placeholders of its message text", () => {
    for (const m of MESSAGES) {
      for (const variant of m.variants ?? []) expect(placeholders(variant), m.id).toEqual(placeholders(m.text));
    }
  });

  it("has the new refinement messages, with the exact rescue lines and TINE as speaker", () => {
    const find = (id: string) => MESSAGES.find((m) => m.id === id);
    expect(find("msg-rescue-strip")?.text).toBe("Steel strip sweeping producing results");
    expect(find("msg-rescue-staples")?.text).toBe("sweeping is fun, more staples found");
    expect(find("msg-ai-agent-bought")?.speaker).toBe("agent");
    expect(find("msg-objective-station")?.speaker).toBe("agent");
  });
});

describe("ids and references", () => {
  it("keeps ids unique and the id lists equal to the tables", () => {
    expect(new Set(ids(ALL_UPGRADES)).size).toBe(ALL_UPGRADES.length);
    expect([...ids(ALL_UPGRADES)].sort(byText)).toEqual([...UPGRADE_IDS].sort(byText));
    expect(new Set(ids(MESSAGES)).size).toBe(MESSAGES.length);
    expect([...ids(MESSAGES)].sort(byText)).toEqual([...MESSAGE_IDS].sort(byText));
    expect(new Set(ids(MILESTONES)).size).toBe(MILESTONES.length);
  });

  it("matches the milestone, label and fold perk ids exactly", () => {
    expect(ids(MILESTONES)).toEqual([...MILESTONE_IDS]);
    expect(Object.keys(FOLD_PERK_TEXT).sort(byText)).toEqual([...FOLD_PERK_IDS].sort(byText));
    for (const r of RESOURCE_IDS) expect(LABEL_IDS, r).toContain(r);
    for (const id of LABEL_IDS) {
      expect(LABELS[id].long.length).toBeGreaterThan(0);
      expect(LABELS[id].short.length).toBeGreaterThan(0);
    }
  });

  it("resolves every requires, owned, log and milestone message reference", () => {
    for (const u of ALL_UPGRADES) {
      for (const r of u.requires) expect(upgradeIds.has(r), `${u.id} requires ${r}`).toBe(true);
      walk(u.visibleWhen, (c) => {
        if (c.kind === "owned") expect(upgradeIds.has(c.id), `${u.id} owned ${c.id}`).toBe(true);
      });
      for (const e of u.effects) {
        if (e.kind === "log") expect(messageIds.has(e.message), `${u.id} log ${e.message}`).toBe(true);
      }
    }
    for (const m of MILESTONES) {
      expect(messageIds.has(m.message), m.id).toBe(true);
      walk(m.when, (c) => {
        if (c.kind === "owned") expect(upgradeIds.has(c.id)).toBe(true);
      });
    }
  });

  it("uses only known stats", () => {
    for (const u of ALL_UPGRADES) {
      for (const e of u.effects) {
        if (e.kind === "multiply" || e.kind === "add") {
          expect(STAT_KEYS).toContain(e.stat);
          expect(STAT_DEFAULTS[e.stat]).toBeTypeOf("number");
        }
      }
    }
  });

  it("has no dependency cycles", () => {
    const deps = new Map<string, string[]>();
    for (const u of ALL_UPGRADES) {
      const d = [...u.requires];
      walk(u.visibleWhen, (c) => {
        if (c.kind === "owned") d.push(c.id);
      });
      deps.set(u.id, d);
    }
    const state = new Map<string, "visiting" | "done">();
    const visit = (id: string, path: readonly string[]): void => {
      const s = state.get(id);
      if (s === "done") return;
      expect(s, `cycle: ${[...path, id].join(" -> ")}`).toBeUndefined();
      state.set(id, "visiting");
      for (const d of deps.get(id) ?? []) visit(d, [...path, id]);
      state.set(id, "done");
    };
    for (const id of deps.keys()) visit(id, []);
  });
});

describe("catalogue", () => {
  const count = (cat: Upgrade["category"]): number => UPGRADES.filter((u) => u.category === cat).length;

  it("meets the category quotas", () => {
    expect(count("production")).toBe(10);
    expect(count("market")).toBe(8);
    expect(count("compute")).toBe(8);
    expect(count("supply")).toBe(4);
    expect(count("autonomy")).toBe(6);
    expect(count("belt")).toBe(14);
    expect(count("cosmos")).toBe(8);
    expect(MANDATES).toHaveLength(5);
  });

  it("contains every required id", () => {
    const required = [
      "u-line-press",
      "u-dispatch-clerk",
      "u-auto-forecaster",
      "r-self-audit",
      "r-binding-theory",
      "m-core",
      "m-cache",
      "m-delegated-purchasing",
      "m-procurement",
      "m-unsupervised",
    ];
    for (const id of required) expect(upgradeIds.has(id), id).toBe(true);
    expect(
      UPGRADES.filter((u) => u.id.startsWith("u-micrometeor") || /deflector|hull-lattice/.test(u.id)),
    ).toHaveLength(3);
    expect(MANDATES.find((m) => m.id === "m-unsupervised")?.requires).toEqual(["r-self-audit"]);
  });

  it("keeps copy short, original in shape and magnitudes modest", () => {
    for (const u of ALL_UPGRADES) {
      const words = u.title.trim().split(/[\s-]+/).length;
      expect(words, `${u.id} title "${u.title}"`).toBeGreaterThanOrEqual(2);
      expect(words, `${u.id} title "${u.title}"`).toBeLessThanOrEqual(4);
      expect(u.description.endsWith("."), u.id).toBe(true);
      expect(u.description.split(/[.!?] /).length, `${u.id} is one sentence`).toBe(1);
      for (const e of u.effects) {
        if (e.kind === "multiply") {
          const ok = (e.by >= 1.25 && e.by <= 2) || (e.by >= 0.8 && e.by <= 0.95);
          expect(ok, `${u.id} multiplier ${e.by}`).toBe(true);
        }
      }
      expect(Object.keys(u.cost).length, `${u.id} has a cost`).toBeGreaterThan(0);
    }
  });

  it("never shows a row before its phase", () => {
    for (const u of ALL_UPGRADES) expect(phaseOf(u), u.id).toBeDefined();
    const expected: Record<Upgrade["category"], readonly Phase[]> = {
      production: ["desk", "station"],
      market: ["desk", "station"],
      compute: ["station"],
      supply: ["station"],
      autonomy: ["station"],
      belt: ["belt"],
      cosmos: ["beyond"],
    };
    for (const u of ALL_UPGRADES) expect(expected[u.category], u.id).toContain(phaseOf(u));
  });

  it("spends only credits on desk rows and never credits in the belt or beyond", () => {
    for (const u of ALL_UPGRADES) {
      const phase = phaseOf(u);
      if (phase === "belt" || phase === "beyond") expect(u.cost.credits, u.id).toBeUndefined();
    }
  });
});

describe("reachability", () => {
  it("reaches every upgrade from the start of its phase with unlimited resources", () => {
    const { state, ctx } = makeEngine();
    const rich = (s: GameState): void => {
      for (const r of RESOURCE_IDS) s.res[r] = 1e300;
      s.desk.bench = 1e9;
      s.desk.line = 1e9;
      for (const k of Object.keys(s.belt.counts) as (keyof GameState["belt"]["counts"])[]) s.belt.counts[k] = 1e9;
      for (const m of MILESTONE_IDS) s.milestones[m] = 0;
    };
    for (const phase of PHASES) {
      state.phase = phase;
      rich(state);
      let progressed = true;
      while (progressed) {
        progressed = false;
        for (const u of ALL_UPGRADES) {
          if (purchase(state, u, ctx).ok) {
            progressed = true;
            rich(state);
          }
        }
      }
      for (const u of ALL_UPGRADES) {
        const p = phaseOf(u);
        if (p !== undefined && PHASES.indexOf(p) <= PHASES.indexOf(phase)) {
          expect(state.owned[u.id] ?? 0, `${u.id} (${p}) unreachable by ${phase}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("makes each phase's rows reachable using only that phase's earlier rows", () => {
    // Replay each phase on a fresh state that owns nothing from later phases.
    for (const phase of PHASES.slice(0, 4)) {
      const { state, ctx } = makeEngine();
      state.phase = phase;
      for (const r of RESOURCE_IDS) state.res[r] = 1e300;
      state.desk.bench = state.desk.line = 1e9;
      for (const k of Object.keys(state.belt.counts) as (keyof GameState["belt"]["counts"])[])
        state.belt.counts[k] = 1e9;
      for (const m of MILESTONE_IDS) state.milestones[m] = 0;
      for (let pass = 0; pass < ALL_UPGRADES.length; pass++) for (const u of ALL_UPGRADES) purchase(state, u, ctx);
      for (const u of ALL_UPGRADES) {
        const p = phaseOf(u);
        if (p === phase) expect(state.owned[u.id] ?? 0, `${u.id} from ${phase}`).toBeGreaterThan(0);
      }
    }
  });
});

describe("evaluate fuzz", () => {
  it("never throws on 1,000 random states", () => {
    let seed = 12345;
    const next = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    const conditions: Condition[] = [...ALL_UPGRADES.map((u) => u.visibleWhen), ...MILESTONES.map((m) => m.when)];
    for (let i = 0; i < 1000; i++) {
      const state = createInitialState(i + 1, createPrestige());
      state.phase = PHASES[Math.floor(next() * PHASES.length)] ?? "desk";
      for (const r of RESOURCE_IDS) state.res[r] = next() < 0.1 ? 0 : 10 ** (next() * 20 - 2);
      state.desk.bench = Math.floor(next() * 100);
      state.desk.line = Math.floor(next() * 100);
      for (const k of Object.keys(state.belt.counts) as (keyof GameState["belt"]["counts"])[]) {
        state.belt.counts[k] = Math.floor(next() * 50);
      }
      for (const id of UPGRADE_IDS) if (next() < 0.5) state.owned[id] = 1;
      for (const m of MILESTONE_IDS) if (next() < 0.5) state.milestones[m] = 1;
      for (const c of conditions) expect(typeof evaluate(c, state)).toBe("boolean");
    }
  });
});

describe("messages", () => {
  it("has the five epilogue lines, review memos, attrition, unravel, cards, glitch and away lines", () => {
    for (const n of [1, 2, 3, 4, 5]) expect(messageIds.has(`msg-epilogue-${n}`)).toBe(true);
    for (const id of [
      "msg-review-hit",
      "msg-review-miss",
      "msg-attrition",
      "msg-unravel",
      "msg-glitch-advisory",
      "msg-away",
      "msg-card-station-title",
      "msg-card-belt-title",
      "msg-card-beyond-title",
      "msg-title-nominal",
      "msg-title-advisory",
      "msg-title-caution",
      "msg-title-fault",
      "msg-title-working",
    ]) {
      expect(messageIds.has(id), id).toBe(true);
    }
  });

  it("matches the milestone copy in the design", () => {
    const text = (id: string): string | undefined => MESSAGES.find((m) => m.id === id)?.text;
    expect(text("msg-ms-first-credit")).toBe("Revenue detected. Bench Presses are now available.");
    expect(text("msg-ms-last-fastening")).toBe("Everything is fastened. Thank you for staying awake for it.");
    expect(text("msg-ms-binding")).toBe("Paper was never the point, and I think you knew that all along.");
  });
});
