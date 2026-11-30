import { describe, expect, it } from "vitest";
import { LABELS } from "../../src/engine/content/labels";
import { MANDATES } from "../../src/engine/content/mandates";
import { MESSAGES } from "../../src/engine/content/messages";
import type { Message } from "../../src/engine/content/types";
import { ALL_UPGRADES } from "../../src/engine/content/upgrades";

const REPEATING = [
  "msg-review-hit",
  "msg-review-miss",
  "msg-order-expired",
  "msg-forecast-open",
  "msg-forecast-correct",
  "msg-forecast-missed",
  "msg-supplier-acquired",
  "msg-pricing-tolerance",
  "msg-attrition",
  "msg-region-bound",
  "msg-unravel",
  "msg-glitch-advisory",
  "msg-away",
  "msg-rescue-strip",
  "msg-rescue-staples",
] as const;

const pool = (m: Message): readonly string[] => [m.text, ...(m.variants ?? [])];
const placeholders = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1] ?? "").sort();
const find = (id: string): Message => {
  const m = MESSAGES.find((x) => x.id === id);
  if (m === undefined) throw new Error(`missing message ${id}`);
  return m;
};

describe("message pools", () => {
  it("gives every repeating message a pool of at least 5", () => {
    for (const id of REPEATING) expect(pool(find(id)).length, id).toBeGreaterThanOrEqual(5);
  });

  it("gives the forecast miss and the glitch advisory exactly 20 entries", () => {
    expect(pool(find("msg-forecast-missed"))).toHaveLength(20);
    expect(pool(find("msg-glitch-advisory"))).toHaveLength(20);
  });

  it("has no duplicate entries within a pool", () => {
    for (const m of MESSAGES) expect(new Set(pool(m)).size, m.id).toBe(pool(m).length);
  });

  it("keeps the same placeholders in every variant", () => {
    for (const m of MESSAGES) {
      const expected = placeholders(m.text);
      for (const v of m.variants ?? []) expect(placeholders(v), `${m.id}: ${v}`).toEqual(expected);
    }
  });

  it("keeps every forecast-miss variant carrying {refund}", () => {
    for (const v of pool(find("msg-forecast-missed"))) expect(v).toContain("{refund}");
  });

  it("keeps glitch variants short enough for a toast", () => {
    for (const v of pool(find("msg-glitch-advisory"))) expect(v.length, v).toBeLessThanOrEqual(90);
  });

  it("never uses the misspelling copperate", () => {
    for (const m of MESSAGES) for (const v of pool(m)) expect(v.toLowerCase(), m.id).not.toContain("copperate");
  });

  it("keeps the rescue variant 0 text", () => {
    expect(find("msg-rescue-strip").text).toBe("Steel strip sweeping producing results");
    expect(find("msg-rescue-staples").text).toBe("sweeping is fun, more staples found");
  });

  it("puts the stage 2 plot lines in TINE's voice and names all three goals", () => {
    expect(find("msg-ai-agent-bought").speaker).toBe("agent");
    expect(find("msg-card-station-body").speaker).toBe("agent");
    expect(find("msg-card-station-body").text).toMatch(/AI Agent/);
    const plan = find("msg-objective-station");
    expect(plan.speaker).toBe("agent");
    expect(plan.text).toMatch(/Confidence/);
    expect(plan.text).toMatch(/Self-Audit/);
    expect(plan.text).toMatch(/Unsupervised Operations/);
  });
});

describe("context windows copy", () => {
  it("renames the cache label and mandate", () => {
    expect(LABELS.cache).toEqual({ long: "Context Windows", short: "ctx" });
    expect(MANDATES.find((m) => m.id === "m-cache")?.title).toBe("Context Window Expansion");
  });

  it("leaves no player-facing mention of cache in upgrade copy", () => {
    for (const u of ALL_UPGRADES) expect(`${u.title} ${u.description}`, u.id).not.toMatch(/cache/i);
  });
});
