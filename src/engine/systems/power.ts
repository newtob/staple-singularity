// owned by T09
import { BELT_STRUCTURES, CELL_CAPACITY, POWER_WAVE_AMPLITUDE, POWER_WAVE_BASE, POWER_WAVE_PERIOD } from "../constants";
import type { EngineCtx, GameState } from "../state";
import { isBeltActive } from "./belt-phase";

export type PowerBalance = {
  /** MW generated now (collectors follow the orbital wave). */
  readonly supply: number;
  /** MW the structures want to draw. */
  readonly demand: number;
  /** 1 when demand is met (directly or from Cells); otherwise supply / demand. */
  readonly throttle: number;
  /** Cell capacity in MW·s. */
  readonly capacity: number;
};

/** The orbital phase factor for collectors at game second `t`. */
export function powerWave(t: number): number {
  return POWER_WAVE_BASE + POWER_WAVE_AMPLITUDE * Math.sin((2 * Math.PI * t) / POWER_WAVE_PERIOD);
}

/** Pure power picture for one step of length `dt`. Cells cover a deficit while they hold enough charge. */
export function powerBalance(state: GameState, dt: number): PowerBalance {
  const { counts } = state.belt;
  const supply = counts.collector * powerWave(state.t) * state.stats.collectorOutput;
  let demand = 0;
  for (const id of ["rig", "driver", "foundry"] as const) demand += counts[id] * BELT_STRUCTURES[id].power;
  const capacity = counts.cell * CELL_CAPACITY;
  const deficit = demand - supply;
  const isCovered = deficit <= 0 || state.res.stored >= deficit * dt;
  const throttle = isCovered || demand <= 0 ? 1 : Math.max(0, supply) / demand;
  return { supply, demand, throttle, capacity };
}

/** Surplus charges Cells; a deficit drains them. Consumers read `powerBalance().throttle`. */
export function powerSystem(state: GameState, dt: number, _ctx: EngineCtx): void {
  if (!isBeltActive(state)) return;
  const { supply, demand, capacity } = powerBalance(state, dt);
  const next = state.res.stored + (supply - demand) * dt;
  state.res.stored = Math.max(0, Math.min(capacity, next));
}
