import { describe, expect, it } from "vitest";
import { dispatch } from "../../src/engine/commands";
import { TICK } from "../../src/engine/constants";
import { MESSAGE_IDS, MESSAGES } from "../../src/engine/content/messages";
import { MILESTONES } from "../../src/engine/content/milestones";
import { UPGRADE_BY_ID } from "../../src/engine/content/upgrades";
import { enterPhase } from "../../src/engine/phase";
import { createPrestige } from "../../src/engine/state";
import { tick } from "../../src/engine/tick";
import { makeEngine, type TestEngine } from "./helpers";

const known: ReadonlySet<string> = new Set(MESSAGE_IDS);

function run(e: TestEngine, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / TICK); i++) tick(e.state, TICK, e.ctx);
}

function emittedMessages(e: TestEngine): string[] {
  return e.events.flatMap((ev) => (ev.kind === "log" ? [ev.message] : []));
}

/** A short scripted run through every stage, with a prestige object in the ctx. */
function scriptedRun(seed: number, ending: "letGo" | "loop"): TestEngine {
  const prestige = createPrestige();
  const base = makeEngine(seed, prestige);
  const e: TestEngine = { ...base, ctx: { ...base.ctx, prestige } };
  run(e, 400);
  e.state.desk.price = 1;
  run(e, 130);
  e.state.res.reputation = 100;
  e.state.features["supply-chain"] = true;
  e.state.res.credits = 1e7;
  dispatch(e.state, { kind: "acquireSupplier", index: 0 }, e.ctx);
  e.state.res.cycles = 1e5;
  dispatch(e.state, { kind: "commitForecast", bucket: 1, cycles: 1000 }, e.ctx);
  run(e, 400);
  enterPhase(e.state, "belt", e.ctx);
  e.state.belt.counts.rig = 5000;
  e.state.belt.counts.driver = 5000;
  run(e, 130);
  enterPhase(e.state, "beyond", e.ctx);
  e.state.cosmos.bound = e.state.cosmos.regions.map((r) => r.id);
  run(e, 1);
  dispatch(e.state, { kind: "chooseEnding", choice: ending }, e.ctx);
  run(e, 30);
  return e;
}

describe("message ids", () => {
  it("every message emitted during a scripted run exists in MESSAGE_IDS", () => {
    for (const ending of ["letGo", "loop"] as const) {
      const emitted = emittedMessages(scriptedRun(7, ending));
      expect(emitted.length).toBeGreaterThan(10);
      for (const id of emitted) expect(known.has(id), id).toBe(true);
    }
  });

  it("the scripted run reaches the ending, attrition and review lines", () => {
    const letGo = new Set(emittedMessages(scriptedRun(7, "letGo")));
    for (const id of ["msg-attrition", "msg-ms-last-fastening", "msg-epilogue-5", "phase-epilogue"]) {
      expect(letGo.has(id), id).toBe(true);
    }
    expect(emittedMessages(scriptedRun(7, "loop"))).toContain("msg-ending-loop");
  });

  it("every message referenced by a milestone or an upgrade effect has text", () => {
    const texts: ReadonlySet<string> = new Set(MESSAGES.map((m) => m.id));
    for (const m of MILESTONES) expect(texts.has(m.message), m.id).toBe(true);
    for (const u of UPGRADE_BY_ID.values()) {
      for (const eff of u.effects) if (eff.kind === "log") expect(texts.has(eff.message), u.id).toBe(true);
    }
  });
});
