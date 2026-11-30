import { RESCUE_RATE, RESCUE_THRESHOLD } from "../constants";
import type { MessageId } from "../content/types";
import { appendLog, type EngineCtx, type GameState } from "../state";

type Stock = "strip" | "staples";

const RESCUE_MESSAGE: Readonly<Record<Stock, MessageId>> = {
  strip: "msg-rescue-strip",
  staples: "msg-rescue-staples",
};

/**
 * One top-up for one stock. Below the threshold an episode starts (flag set, line logged once) and `RESCUE_RATE × dt`
 * is granted, clamped to the threshold. At or above it the flag resets so a later dip starts a new episode.
 * Swept staples are added to `staples` only, never `staplesTotal`: they were found, not made.
 */
function sweep(state: GameState, ctx: EngineCtx, stock: Stock, dt: number): void {
  const have = state.res[stock];
  if (have >= RESCUE_THRESHOLD) {
    state.desk.rescue[stock] = false;
    return;
  }
  if (!state.desk.rescue[stock]) {
    state.desk.rescue[stock] = true;
    appendLog(state, ctx, RESCUE_MESSAGE[stock]);
  }
  state.res[stock] = Math.min(RESCUE_THRESHOLD, have + RESCUE_RATE * dt);
}

/** Stage 1 soft-lock rescue (01-game-design.md section 3.6). Runs in the `desk` phase only. */
export function rescueSystem(state: GameState, dt: number, ctx: EngineCtx): void {
  if (state.phase !== "desk") return;
  sweep(state, ctx, "strip", dt);
  sweep(state, ctx, "staples", dt);
}
