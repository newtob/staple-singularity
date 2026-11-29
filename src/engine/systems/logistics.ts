// owned by T09
import { DRIVER_THROUGHPUT, FOUNDRY_RATE, STAPLES_PER_TONNE } from "../constants";
import type { EngineCtx, GameState } from "../state";
import { isBeltActive } from "./belt-phase";
import { powerBalance } from "./power";

/** Tonnes per second the mass drivers can move. */
export function driverCapacity(state: GameState): number {
  return state.belt.counts.driver * DRIVER_THROUGHPUT * state.stats.driverThroughputMult;
}

/** Staples per second the foundries can cast at full power. */
export function foundryCapacity(state: GameState): number {
  return state.belt.counts.foundry * FOUNDRY_RATE * state.stats.foundryRateMult;
}

/** Foundries turn stockpiled ore into staples: 1 t makes `STAPLES_PER_TONNE`. */
export function logisticsSystem(state: GameState, dt: number, _ctx: EngineCtx): void {
  if (!isBeltActive(state)) return;
  const { throttle } = powerBalance(state, dt);
  const made = Math.min(foundryCapacity(state) * throttle * dt, state.res.ore * STAPLES_PER_TONNE);
  if (made <= 0) return;
  state.res.ore -= made / STAPLES_PER_TONNE;
  state.res.staples += made;
  state.res.staplesTotal += made;
}
