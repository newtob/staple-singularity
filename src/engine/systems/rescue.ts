import { RESCUE_RATE, RESCUE_THRESHOLD, STRIP_RESCUE_RATE, STRIP_RESCUE_THRESHOLD } from "../constants";
import type { MessageId } from "../content/types";
import { appendLog, type EngineCtx, type GameState } from "../state";

type Stock = "strip" | "staples";

const RESCUE_MESSAGE: Readonly<Record<Stock, MessageId>> = {
  strip: "msg-rescue-strip",
  staples: "msg-rescue-staples",
};

const THRESHOLD: Readonly<Record<Stock, number>> = { strip: STRIP_RESCUE_THRESHOLD, staples: RESCUE_THRESHOLD };
const RATE: Readonly<Record<Stock, number>> = { strip: STRIP_RESCUE_RATE, staples: RESCUE_RATE };

/**
 * One top-up for one stock. Below the threshold an episode starts (flag set, line logged once) and the stock's rate × `dt`
 * is granted, clamped to the threshold (strip: a small trickle, staples: a larger top-up). At or above it the flag resets so a later dip starts a new episode.
 * Swept staples are added to `staples` only, never `staplesTotal`: they were found, not made.
 */
function sweep(state: GameState, ctx: EngineCtx, stock: Stock, dt: number): void {
  const have = state.res[stock];
  const threshold = THRESHOLD[stock];
  if (have >= threshold) {
    state.desk.rescue[stock] = false;
    return;
  }
  if (!state.desk.rescue[stock]) {
    state.desk.rescue[stock] = true;
    appendLog(state, ctx, RESCUE_MESSAGE[stock]);
  }
  state.res[stock] = Math.min(threshold, have + RATE[stock] * dt);
}

/**
 * Stage 1 soft-lock rescue (01-game-design.md section 3.6). Runs in the `desk` phase only.
 * Strip is swept first in the tick, before production, so presses use the trickle and the stock is left at zero.
 */
export function stripRescueSystem(state: GameState, dt: number, ctx: EngineCtx): void {
  if (state.phase !== "desk") return;
  sweep(state, ctx, "strip", dt);
}

/** Staples are swept last in the tick, after orders. */
export function stapleRescueSystem(state: GameState, dt: number, ctx: EngineCtx): void {
  if (state.phase !== "desk") return;
  sweep(state, ctx, "staples", dt);
}
