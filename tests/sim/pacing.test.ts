import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { MILESTONE_IDS } from "../../src/engine/content/types";
import { hash } from "../../src/engine/hash";
import { createBot, stepBot } from "./bot";
import { PACING, runSeed, type SimResult, STAGES } from "./run";

const SEEDS = [1, 2, 3] as const;
const results: SimResult[] = [];

function table(rows: readonly SimResult[]): string {
  const head = "seed | S1 desk | S2 station | S3 belt | S4 beyond | total | folds | wall ms";
  const lines = rows.map((r) => {
    const m = r.stageMinutes;
    const f = (n: number): string => n.toFixed(1).padStart(5);
    return `${String(r.seed).padStart(4)} | ${f(m.desk)} | ${f(m.station)} | ${f(m.belt)} | ${f(m.beyond)} | ${f(r.totalMinutes)} | ${r.folds} | ${r.wallMs}`;
  });
  return [head, ...lines].join("\n");
}

afterAll(() => {
  if (results.length === 0) return;
  const report = {
    targetsMinutes: PACING,
    results: [...results].sort((a, b) => a.seed - b.seed),
  };
  writeFileSync(resolve(process.cwd(), "sim-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.info(`\nPacing (game minutes)\n${table(report.results)}\n`);
});

describe.each(SEEDS)("pacing, seed %i", (seed) => {
  const result = runSeed(seed);
  results.push(result);

  it.each(STAGES)("stage %s lands inside its pacing target", (stage) => {
    const { min, max } = PACING[stage];
    expect(result.stageMinutes[stage]).toBeGreaterThanOrEqual(min);
    expect(result.stageMinutes[stage]).toBeLessThanOrEqual(max);
  });

  it("fires every milestone, and the phase milestones in order", () => {
    const at = result.milestoneMinutes;
    for (const id of MILESTONE_IDS) expect(at[id], id).toBeDefined();
    const pairs = [
      ["ms-compute-online", "ms-board-retires"],
      ["ms-board-retires", "ms-binding"],
      ["ms-binding", "ms-last-fastening"],
    ] as const;
    for (const [first, second] of pairs) {
      expect(at[second] ?? Number.NaN, `${second} after ${first}`).toBeGreaterThan(at[first] ?? Number.NaN);
    }
    expect(at["ms-first-automation"] ?? 0).toBeGreaterThanOrEqual(at["ms-first-credit"] ?? Number.POSITIVE_INFINITY);
    expect(at["ms-first-survey"] ?? 0).toBeGreaterThan(at["ms-board-retires"] ?? Number.POSITIVE_INFINITY);
    expect(at["ms-trillion"] ?? 0).toBeGreaterThan(at["ms-board-retires"] ?? Number.POSITIVE_INFINITY);
    expect(at["ms-binding"] ?? 0).toBeGreaterThan(at["ms-trillion"] ?? Number.POSITIVE_INFINITY);
  });

  it("ends with Close the Loop awarding Folds", () => {
    expect(result.folds).toBeGreaterThan(0);
    expect(result.staplesTotal).toBeGreaterThanOrEqual(1e12);
  });
});

describe("determinism of the bot", () => {
  it("gives the same state hash for the same seed", () => {
    const run = (): string => {
      const bot = createBot(7);
      for (let i = 0; i < 6000; i++) stepBot(bot);
      return hash(bot.state);
    };
    expect(run()).toBe(run());
  });
});
