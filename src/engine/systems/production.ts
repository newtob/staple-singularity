// owned by T07
import type { Command, CommandError } from "../commands";
import { BENCH_PRESS, LINE_PRESS } from "../constants";
import { err, ok, type Result } from "../result";
import type { EngineCtx, GameState } from "../state";

type Cmd<K extends Command["kind"]> = Extract<Command, { kind: K }>;

/** The human market (stage 1 and 2) is open until the stage-2 exit. */
export function isMarketOpen(state: GameState): boolean {
  return state.phase === "desk" || state.phase === "station";
}

export function pressCost(state: GameState, press: "bench" | "line"): number {
  const spec = press === "bench" ? BENCH_PRESS : LINE_PRESS;
  return spec.baseCost * spec.growth ** state.desk[press];
}

/** Staples per second from automated presses, before the strip limit. */
export function pressRate(state: GameState): number {
  return (
    state.desk.bench * BENCH_PRESS.rate * state.stats.benchRateMult +
    state.desk.line * LINE_PRESS.rate * state.stats.lineRateMult
  );
}

export function productionSystem(state: GameState, dt: number, _ctx: EngineCtx): void {
  if (!isMarketOpen(state)) return;
  const made = Math.min(pressRate(state) * dt, state.res.strip);
  if (made <= 0) return;
  state.res.strip -= made;
  state.res.staples += made;
  state.res.staplesTotal += made;
}

export function handlePress(state: GameState): Result<void, CommandError> {
  if (!isMarketOpen(state)) return err({ reason: "locked" });
  if (state.res.strip < 1) return err({ reason: "unaffordable" });
  const made = Math.min(state.stats.manualPress, state.res.strip);
  state.res.strip -= made;
  state.res.staples += made;
  state.res.staplesTotal += made;
  return ok(undefined);
}

export function handleBuyPress(state: GameState, cmd: Cmd<"buyPress">): Result<void, CommandError> {
  if (!isMarketOpen(state)) return err({ reason: "locked" });
  if (cmd.press === "bench") {
    const isUnlocked =
      state.milestones["ms-first-credit"] !== undefined || state.res.credits >= BENCH_PRESS.unlockCredits;
    if (!isUnlocked) return err({ reason: "locked" });
  } else if (state.features["line-press"] !== true) {
    return err({ reason: "locked" });
  }
  const cost = pressCost(state, cmd.press);
  if (state.res.credits < cost) return err({ reason: "unaffordable" });
  state.res.credits -= cost;
  state.desk[cmd.press] += 1;
  return ok(undefined);
}
