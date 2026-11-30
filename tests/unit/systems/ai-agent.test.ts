import { describe, expect, it } from "vitest";
import { AI_AGENT_COST, REP_GATE, TICK } from "../../../src/engine/constants";
import { MESSAGES } from "../../../src/engine/content/messages";
import { tick } from "../../../src/engine/tick";
import { makeEngine } from "../helpers";
import { reasonOf, send, snapshot } from "./stage12/helpers";

describe("buyAiAgent", () => {
  it("is locked below the reputation gate and leaves state unchanged", () => {
    const e = makeEngine();
    e.state.res.credits = 1000;
    e.state.res.reputation = REP_GATE - 1;
    const before = snapshot(e.state);
    expect(reasonOf(send(e, { kind: "buyAiAgent" }))).toBe("locked");
    expect(snapshot(e.state)).toBe(before);
  });

  it("is unaffordable without the credits and leaves state unchanged", () => {
    const e = makeEngine();
    e.state.res.reputation = REP_GATE;
    e.state.res.credits = AI_AGENT_COST - 1;
    const before = snapshot(e.state);
    expect(reasonOf(send(e, { kind: "buyAiAgent" }))).toBe("unaffordable");
    expect(snapshot(e.state)).toBe(before);
  });

  it("is locked once stage 1 is over", () => {
    const e = makeEngine();
    e.state.phase = "station";
    e.state.res.reputation = REP_GATE;
    e.state.res.credits = 1000;
    expect(reasonOf(send(e, { kind: "buyAiAgent" }))).toBe("locked");
  });

  it("reputation alone no longer ends stage 1", () => {
    const e = makeEngine();
    e.state.res.reputation = REP_GATE * 10;
    for (let i = 0; i < 20; i++) tick(e.state, TICK, e.ctx);
    expect(e.state.phase).toBe("desk");
  });

  it("spends the credits, starts stage 2, logs both lines and lets ms-compute-online fire", () => {
    const e = makeEngine();
    e.state.res.reputation = REP_GATE;
    e.state.res.credits = AI_AGENT_COST + 7;
    expect(send(e, { kind: "buyAiAgent" }).ok).toBe(true);
    expect(e.state.res.credits).toBe(7);
    expect(e.state.phase).toBe("station");
    expect(e.state.res.cores).toBe(1);
    expect(e.state.res.cache).toBe(1);
    expect(e.state.log.slice(-2).map((l) => l.message)).toEqual(["msg-ai-agent-bought", "msg-objective-station"]);
    tick(e.state, TICK, e.ctx);
    expect(e.state.milestones["ms-compute-online"]).toBeDefined();
  });

  it("the new lines are in TINE's voice", () => {
    for (const id of ["msg-ai-agent-bought", "msg-objective-station"]) {
      expect(MESSAGES.find((m) => m.id === id)?.speaker).toBe("agent");
    }
  });
});

describe("noteGlitch", () => {
  it.each(["desk", "beyond", "epilogue"] as const)("is locked in %s and leaves state unchanged", (phase) => {
    const e = makeEngine();
    e.state.phase = phase;
    const before = snapshot(e.state);
    expect(reasonOf(send(e, { kind: "noteGlitch" }))).toBe("locked");
    expect(snapshot(e.state)).toBe(before);
    expect(e.events).toEqual([]);
  });

  it.each(["station", "belt"] as const)("logs msg-glitch-advisory in %s", (phase) => {
    const e = makeEngine();
    e.state.phase = phase;
    expect(send(e, { kind: "noteGlitch" }).ok).toBe(true);
    expect(e.state.log.at(-1)?.message).toBe("msg-glitch-advisory");
    expect(e.events).toContainEqual(expect.objectContaining({ kind: "log", message: "msg-glitch-advisory" }));
  });
});
