import { describe, expect, it } from "vitest";
import {
  ORDER_INTERVAL_BASE,
  ORDER_QTY_GROWTH_CAP,
  ORDER_RAMP_DURATION,
  ORDER_RAMP_MAX_FREQ,
  SUPPLIER_COSTS,
} from "../../../../src/engine/constants";
import { maxOrderQty, orderInterval, orderRamp } from "../../../../src/engine/systems/orders";
import { setup } from "./helpers";

describe("order frequency ramp", () => {
  it("is 1 until the Dispatch Clerk is hired", () => {
    const e = setup();
    e.state.t = 5000;
    expect(orderRamp(e.state)).toBe(1);
    expect(orderInterval(e.state)).toBeCloseTo(ORDER_INTERVAL_BASE);
  });

  it.each([
    { progress: 0, freq: 1 },
    { progress: 0.5, freq: 1.165 },
    { progress: 1, freq: ORDER_RAMP_MAX_FREQ },
    { progress: 3, freq: ORDER_RAMP_MAX_FREQ },
  ])("is $freq at $progress of the ramp", ({ progress, freq }) => {
    const e = setup();
    e.state.desk.clerkHiredAt = 100;
    e.state.t = 100 + progress * ORDER_RAMP_DURATION;
    expect(orderRamp(e.state)).toBeCloseTo(freq);
    expect(orderInterval(e.state)).toBeCloseTo(ORDER_INTERVAL_BASE / freq);
  });
});

describe("stage 2 order size growth", () => {
  it("does not grow on the desk", () => {
    const e = setup();
    e.state.t = 3600;
    expect(maxOrderQty(e.state, 240)).toBe(240);
  });

  it("grows 1% per play minute in stage 2", () => {
    const e = setup();
    e.state.phase = "station";
    e.state.phaseStartedAt.station = 600;
    e.state.t = 600;
    expect(maxOrderQty(e.state, 1000)).toBe(1000);
    e.state.t = 600 + 600;
    expect(maxOrderQty(e.state, 1000)).toBe(Math.round(1000 * 1.01 ** 10));
  });

  it("stops growing at 300 percent", () => {
    const e = setup();
    e.state.phase = "station";
    e.state.phaseStartedAt.station = 0;
    e.state.t = 60 * 600;
    expect(maxOrderQty(e.state, 1000)).toBe(1000 * ORDER_QTY_GROWTH_CAP);
  });
});

describe("supplier costs", () => {
  it("are 80 percent below the original table", () => {
    expect(SUPPLIER_COSTS).toEqual([2_000, 5_000, 12_000, 30_000, 80_000, 200_000]);
  });
});
