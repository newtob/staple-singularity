import { describe, expect, it } from "vitest";
import { ATTRITION_PERIOD, FORECAST_PERIOD, TICK } from "../../../src/engine/constants";
import { enterPhase } from "../../../src/engine/phase";
import { attritionSystem } from "../../../src/engine/systems/attrition";
import { forecastSystem } from "../../../src/engine/systems/forecast";
import { makeEngine } from "../helpers";

describe("periodic timers start when their stage starts", () => {
  it("does not replay stage 1 and 2 attrition rolls on the first belt tick", () => {
    const { state, ctx } = makeEngine(1);
    state.t = 4000;
    state.belt.counts.rig = 100;
    enterPhase(state, "belt", ctx);
    expect(state.belt.nextAttritionAt).toBe(4000 + ATTRITION_PERIOD);
    const rigsBefore = state.belt.counts.rig;
    attritionSystem(state, TICK, ctx);
    expect(state.belt.counts.rig).toBe(rigsBefore);
  });

  it("opens no forecast backlog on entering the station", () => {
    const { state, ctx } = makeEngine(1);
    state.t = 1200;
    enterPhase(state, "station", ctx);
    expect(state.station.forecast.nextRoundAt).toBe(1200 + FORECAST_PERIOD);
    forecastSystem(state, TICK, ctx);
    expect(state.station.forecast.round).toBe(0);
  });
});
