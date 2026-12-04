import { describe, expect, it } from "vitest";
import {
  RESCUE_RATE,
  RESCUE_THRESHOLD,
  STRIP_RESCUE_RATE,
  STRIP_RESCUE_THRESHOLD,
  TICK,
} from "../../../src/engine/constants";
import type { MessageId } from "../../../src/engine/content/types";
import { tick } from "../../../src/engine/tick";
import type { TestEngine } from "../helpers";
import { makeEngine } from "../helpers";

function logsOf(e: TestEngine, id: MessageId): number {
  return e.events.filter((ev) => ev.kind === "log" && ev.message === id).length;
}

/** A desk engine with both stocks at their thresholds, so nothing is rescued until a test lowers one. */
function stocked(): TestEngine {
  const e = makeEngine();
  e.state.res.strip = STRIP_RESCUE_THRESHOLD;
  e.state.res.staples = RESCUE_THRESHOLD;
  e.state.desk.nextOrderIn = 1e9;
  return e;
}

describe("soft-lock rescue", () => {
  it.each([
    { stock: "staples" as const, dt: TICK },
    { stock: "staples" as const, dt: 0.25 },
  ])("grants RESCUE_RATE x dt of $stock per tick (dt $dt)", ({ stock, dt }) => {
    const e = stocked();
    e.state.res[stock] = 40;
    tick(e.state, dt, e.ctx);
    expect(e.state.res[stock]).toBeCloseTo(40 + RESCUE_RATE * dt);
  });

  it.each([TICK, 0.05])("grants STRIP_RESCUE_RATE x dt of strip per tick (dt %d)", (dt) => {
    const e = stocked();
    e.state.res.strip = 2;
    tick(e.state, dt, e.ctx);
    expect(e.state.res.strip).toBeCloseTo(2 + STRIP_RESCUE_RATE * dt);
  });

  it("clamps staples at the threshold and stops granting", () => {
    const e = stocked();
    e.state.res.staples = RESCUE_THRESHOLD - 0.4;
    tick(e.state, TICK, e.ctx);
    expect(e.state.res.staples).toBe(RESCUE_THRESHOLD);
    tick(e.state, TICK, e.ctx);
    expect(e.state.res.staples).toBe(RESCUE_THRESHOLD);
    expect(e.state.desk.rescue.staples).toBe(false);
  });

  it("lets strip hit zero, then limits presses to the trickle", () => {
    const e = stocked();
    e.state.res.strip = 0;
    e.state.desk.bench = 20; // 20 staples/s of demand
    const before = e.state.res.staplesTotal;
    for (let i = 0; i < 100; i++) {
      tick(e.state, TICK, e.ctx);
      expect(e.state.res.strip).toBe(0);
    }
    expect(e.state.res.staplesTotal - before).toBeCloseTo(STRIP_RESCUE_RATE * 10);
  });

  it("does not top up stock that is above the threshold", () => {
    const e = stocked();
    e.state.res.strip = 500;
    e.state.res.staples = 500;
    for (let i = 0; i < 20; i++) tick(e.state, TICK, e.ctx);
    expect(e.state.res.strip).toBe(500);
    expect(e.state.res.staples).toBe(500);
    expect(logsOf(e, "msg-rescue-strip")).toBe(0);
    expect(logsOf(e, "msg-rescue-staples")).toBe(0);
  });

  it("logs once per episode, sets the flag, and restarts after recovery", () => {
    const e = stocked();
    e.state.res.strip = STRIP_RESCUE_THRESHOLD - 1;
    for (let i = 0; i < 30; i++) tick(e.state, TICK, e.ctx);
    expect(e.state.res.strip).toBe(STRIP_RESCUE_THRESHOLD);
    expect(logsOf(e, "msg-rescue-strip")).toBe(1);
    expect(logsOf(e, "msg-rescue-staples")).toBe(0);
    expect(e.state.desk.rescue.strip).toBe(false);

    e.state.res.strip = 2;
    tick(e.state, TICK, e.ctx);
    expect(e.state.desk.rescue.strip).toBe(true);
    for (let i = 0; i < 200; i++) tick(e.state, TICK, e.ctx);
    expect(logsOf(e, "msg-rescue-strip")).toBe(2);
  });

  it("tracks strip and staples independently", () => {
    const e = stocked();
    e.state.res.staples = 10;
    tick(e.state, TICK, e.ctx);
    expect(e.state.desk.rescue).toEqual({ strip: false, staples: true });
    expect(e.state.res.strip).toBe(STRIP_RESCUE_THRESHOLD);
    expect(logsOf(e, "msg-rescue-staples")).toBe(1);
  });

  it("adds swept staples to staples only, not staplesTotal", () => {
    const e = makeEngine();
    e.state.desk.nextOrderIn = 1e9;
    for (let i = 0; i < 50; i++) tick(e.state, TICK, e.ctx);
    expect(e.state.res.staples).toBeCloseTo(RESCUE_RATE * 5);
    expect(e.state.res.staplesTotal).toBe(0);
  });

  it("runs in the desk phase only", () => {
    const e = makeEngine();
    e.state.phase = "station";
    e.state.res.strip = 5;
    e.state.res.staples = 5;
    for (let i = 0; i < 20; i++) tick(e.state, TICK, e.ctx);
    expect(e.state.res.strip).toBe(5);
    expect(e.state.res.staples).toBe(5);
    expect(e.state.desk.rescue).toEqual({ strip: false, staples: false });
    expect(logsOf(e, "msg-rescue-strip")).toBe(0);
  });
});
