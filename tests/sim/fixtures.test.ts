import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { type Command, dispatch } from "../../src/engine/commands";
import { REP_GATE, TICK } from "../../src/engine/constants";
import { createRng } from "../../src/engine/rng";
import { importSave } from "../../src/engine/save/serialize";
import { createPrestige, type EngineCtx, type GameState } from "../../src/engine/state";
import { tick } from "../../src/engine/tick";

function load(name: string): { state: GameState; ctx: EngineCtx } {
  const text = readFileSync(fileURLToPath(new URL(`../../e2e/fixtures/${name}.ss1`, import.meta.url)), "utf8");
  const parsed = importSave(text);
  if (!parsed.ok) throw new Error(`fixture ${name}: ${parsed.error.reason}`);
  const { state } = parsed.value;
  return { state, ctx: { rng: createRng(state.rngState), emit: () => undefined, prestige: createPrestige() } };
}

function run(e: { state: GameState; ctx: EngineCtx }, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / TICK); i++) tick(e.state, TICK, e.ctx);
}

function send(e: { state: GameState; ctx: EngineCtx }, cmd: Command): boolean {
  return dispatch(e.state, cmd, e.ctx).ok;
}

describe("e2e fixtures", () => {
  it("loads every fixture in its phase", () => {
    const phases: Record<string, string> = {
      desk: "desk",
      "desk-rep99": "desk",
      "desk-order-expiring": "desk",
      station: "station",
      "station-quarter-end": "station",
      belt: "belt",
      "belt-pre-binding": "belt",
      beyond: "beyond",
      "last-fastening": "beyond",
    };
    for (const [name, phase] of Object.entries(phases)) expect(load(name).state.phase, name).toBe(phase);
  });

  it("desk-rep99: filling one order opens the gate and buying the AI Agent opens stage 2", () => {
    const e = load("desk-rep99");
    expect(e.state.res.reputation).toBe(99);
    const order = e.state.desk.orders.find((o) => o.qty <= e.state.res.staples);
    expect(order).toBeDefined();
    expect(send(e, { kind: "fillOrder", orderId: order?.id ?? -1 })).toBe(true);
    run(e, 0.2);
    expect(e.state.res.reputation).toBeGreaterThanOrEqual(REP_GATE);
    expect(e.state.phase).toBe("desk");
    expect(send(e, { kind: "buyAiAgent" })).toBe(true);
    expect(e.state.phase).toBe("station");
  });

  it("desk-order-expiring: the order lapses and reputation falls", () => {
    const e = load("desk-order-expiring");
    expect(e.state.desk.orders).toHaveLength(1);
    const before = e.state.res.reputation;
    run(e, 1.5);
    expect(e.state.desk.orders).toHaveLength(0);
    expect(e.state.res.reputation).toBeLessThan(before);
  });

  it("station-quarter-end: the review is a hit", () => {
    const e = load("station-quarter-end");
    const before = e.state.res.confidence;
    run(e, 2.5);
    expect(e.state.res.confidence).toBeGreaterThan(before);
  });

  it("station: a forecast round is open and cycles can be committed", () => {
    const e = load("station");
    expect(send(e, { kind: "commitForecast", bucket: 1, cycles: 100 })).toBe(true);
    expect(send(e, { kind: "buyMandate", id: "m-core" })).toBe(true);
  });

  it("belt-pre-binding: buying Binding Theory moves to stage 4", () => {
    const e = load("belt-pre-binding");
    expect(send(e, { kind: "buyUpgrade", id: "r-binding-theory" })).toBe(true);
    run(e, 0.2);
    expect(e.state.phase).toBe("beyond");
  });

  it("beyond: an adjacent region can be bound", () => {
    const e = load("beyond");
    const adjacent = e.state.cosmos.edges.map((edge) => (edge.a === 0 ? edge.b : edge.b === 0 ? edge.a : -1));
    expect(adjacent.some((r) => r > 0 && send(e, { kind: "bindRegion", region: r }))).toBe(true);
  });

  it("last-fastening: Close the Loop awards Folds", () => {
    const e = load("last-fastening");
    expect(e.state.cosmos.bound).toHaveLength(e.state.cosmos.regions.length);
    expect(send(e, { kind: "chooseEnding", choice: "loop" })).toBe(true);
    expect(e.ctx.prestige?.folds ?? 0).toBeGreaterThan(0);
  });
});
