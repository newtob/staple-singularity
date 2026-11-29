// owned by T07
import { CYCLE_CAP, CYCLE_RATE } from "../constants";
import { isPhaseAtLeast } from "../phase";
import type { EngineCtx, GameState } from "../state";

export function cycleCap(state: GameState): number {
  return CYCLE_CAP * state.res.cache * state.stats.cacheMult;
}

export function cycleRate(state: GameState): number {
  return CYCLE_RATE * state.res.cores * state.stats.cycleRateMult;
}

/** Cycles accrue at `5 × cores × cycleRateMult` per second, capped at `1000 × cache × cacheMult`. */
export function computeSystem(state: GameState, dt: number, _ctx: EngineCtx): void {
  if (!isPhaseAtLeast(state.phase, "station")) return;
  const cap = cycleCap(state);
  if (state.res.cycles >= cap) return;
  state.res.cycles = Math.min(cap, state.res.cycles + cycleRate(state) * dt);
}
