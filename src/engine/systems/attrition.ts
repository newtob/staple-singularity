// owned by T09
import { ATTRITION, ATTRITION_PERIOD, SHIELDING_MAX } from "../constants";
import { appendLog, type EngineCtx, type GameState } from "../state";
import { isBeltActive } from "./belt-phase";

/** Per-structure loss probability for one attrition roll. */
export function attritionChance(state: GameState): number {
  const shielding = Math.max(0, Math.min(SHIELDING_MAX, state.stats.shielding));
  return ATTRITION * (1 - shielding);
}

/** Every `ATTRITION_PERIOD` s each Rig and Mass Driver is lost with a seeded binomial roll. Losses are logged calmly. */
export function attritionSystem(state: GameState, _dt: number, ctx: EngineCtx): void {
  if (!isBeltActive(state)) return;
  while (state.t >= state.belt.nextAttritionAt) {
    state.belt.nextAttritionAt += ATTRITION_PERIOD;
    const p = attritionChance(state);
    const rigs = ctx.rng.binomial("belt", state.belt.counts.rig, p);
    const drivers = ctx.rng.binomial("belt", state.belt.counts.driver, p);
    state.belt.counts.rig -= rigs;
    state.belt.counts.driver -= drivers;
    if (rigs + drivers > 0) {
      const structure = rigs > 0 && drivers > 0 ? "Rigs and Mass Drivers" : rigs > 0 ? "Rigs" : "Mass Drivers";
      appendLog(state, ctx, "msg-attrition", { lost: rigs + drivers, structure });
    }
  }
}
