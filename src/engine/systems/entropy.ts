// owned by T09
import { ENTROPY_MAX, ENTROPY_RATE, ENTROPY_RESET } from "../constants";
import { appendLog, type EngineCtx, type GameState } from "../state";

/** Entropy per second: `ENTROPY_RATE × unbound/total × entropyRateMult`. */
export function entropyRate(state: GameState): number {
  const total = state.cosmos.regions.length;
  const unbound = Math.max(0, total - state.cosmos.bound.length);
  return total === 0 ? 0 : ENTROPY_RATE * (unbound / total) * state.stats.entropyRateMult;
}

/** Entropy builds; at the limit the most recently bound region (never region 0) comes loose. A setback, not a loss. */
export function entropySystem(state: GameState, dt: number, ctx: EngineCtx): void {
  if (state.phase !== "beyond") return;
  state.res.entropy += entropyRate(state) * dt;
  if (state.res.entropy < ENTROPY_MAX) return;
  state.res.entropy = ENTROPY_RESET;
  const { bound } = state.cosmos;
  const released = bound.length > 1 ? bound[bound.length - 1] : undefined;
  if (released === undefined) return;
  bound.pop();
  appendLog(state, ctx, "cosmos-unravel", { region: released });
}
