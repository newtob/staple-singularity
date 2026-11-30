import type { CommandError } from "./commands";
import {
  AI_AGENT_COST,
  ATTRITION_PERIOD,
  BELT_GATE_STAPLES,
  BELT_START_ASSETS,
  FORECAST_PERIOD,
  PRESSES_PER_RIG,
  REP_GATE,
} from "./constants";
import { PHASES, type Phase } from "./content/types";
import { err, ok, type Result } from "./result";
import type { EngineCtx } from "./state";
import { appendLog, type GameState } from "./state";

export function phaseIndex(phase: Phase): number {
  return PHASES.indexOf(phase);
}

export function isPhaseAtLeast(current: Phase, required: Phase): boolean {
  return phaseIndex(current) >= phaseIndex(required);
}

/** Moves the run to `to`, applying the one-off conversions that phase entry carries. */
export function enterPhase(state: GameState, to: Phase, ctx: EngineCtx): void {
  const from = state.phase;
  if (from === to) return;
  state.phase = to;
  state.phaseStartedAt[to] = state.t;
  if (to === "station") {
    // `f-cores` pre-seeds res.cores while on the desk, so this adds the base core on top.
    state.res.cores += 1;
    state.res.cache = 1;
    // Periodic timers start with the stage, so the stage 1 time already spent is not replayed as a backlog.
    state.station.forecast.nextRoundAt = state.t + FORECAST_PERIOD;
  } else if (to === "belt") {
    const rigs = Math.max(1, Math.floor((state.desk.bench + state.desk.line) / PRESSES_PER_RIG));
    state.belt.counts.rig += rigs;
    state.belt.counts.survey += BELT_START_ASSETS.survey;
    state.belt.counts.driver += BELT_START_ASSETS.driver;
    state.belt.counts.foundry += BELT_START_ASSETS.foundry;
    state.belt.counts.collector += BELT_START_ASSETS.collector;
    state.desk.bench = 0;
    state.desk.line = 0;
    state.desk.orders = [];
    state.belt.nextAttritionAt = state.t + ATTRITION_PERIOD;
  }
  ctx.emit({ kind: "phase", from, to });
  appendLog(state, ctx, `phase-${to}`);
}

/** Tick step 6: the gates that need no purchase. Gates fired by buying (AI Agent, stage 2 exit) call `enterPhase` themselves. */
export function checkPhaseTransitions(state: GameState, ctx: EngineCtx): void {
  if (
    state.phase === "belt" &&
    state.owned["r-binding-theory"] !== undefined &&
    state.res.staplesTotal >= BELT_GATE_STAPLES
  ) {
    enterPhase(state, "beyond", ctx);
  }
}

/** `buyAiAgent`: the stage 1 exit. Needs `REP_GATE` reputation and `AI_AGENT_COST` credits. */
export function handleBuyAiAgent(state: GameState, ctx: EngineCtx): Result<void, CommandError> {
  if (state.phase !== "desk" || state.res.reputation < REP_GATE) return err({ reason: "locked" });
  if (state.res.credits < AI_AGENT_COST) return err({ reason: "unaffordable" });
  state.res.credits -= AI_AGENT_COST;
  enterPhase(state, "station", ctx);
  appendLog(state, ctx, "msg-ai-agent-bought");
  appendLog(state, ctx, "msg-objective-station");
  return ok(undefined);
}
