import { checkPhaseTransitions, isPhaseAtLeast } from "./phase";
import type { EngineCtx, EngineEvent, GameState } from "./state";
import { attritionSystem } from "./systems/attrition";
import { beltSystem } from "./systems/belt";
import { boardSystem } from "./systems/board";
import { campaignsSystem } from "./systems/campaigns";
import { computeSystem } from "./systems/compute";
import { cosmosSystem } from "./systems/cosmos";
import { endingSystem } from "./systems/ending";
import { entropySystem } from "./systems/entropy";
import { forecastSystem } from "./systems/forecast";
import { logisticsSystem } from "./systems/logistics";
import { marketSystem } from "./systems/market";
import { milestonesSystem } from "./systems/milestones";
import { ordersSystem } from "./systems/orders";
import { powerSystem } from "./systems/power";
import { prestigeSystem } from "./systems/prestige";
import { productionSystem } from "./systems/production";
import { stapleRescueSystem, stripRescueSystem } from "./systems/rescue";
import { researchSystem } from "./systems/research";
import { supplySystem } from "./systems/supply";

export type { EngineCtx, EngineEvent };

/** Advances the run by one fixed step. `dt` is always `TICK`. Mutates `state`. */
export function tick(state: GameState, dt: number, ctx: EngineCtx): void {
  const { phase } = state;

  // 1. Stage 1 systems.
  if (phase === "desk" || phase === "station") {
    stripRescueSystem(state, dt, ctx);
    productionSystem(state, dt, ctx);
    marketSystem(state, dt, ctx);
    ordersSystem(state, dt, ctx);
    campaignsSystem(state, dt, ctx);
    stapleRescueSystem(state, dt, ctx);
  }

  // 2. Stage 2 systems. Compute, forecast, research and supply keep running in later stages (cycles and insight carry
  // over); the board system stops itself when the human market closes.
  if (isPhaseAtLeast(phase, "station")) {
    computeSystem(state, dt, ctx);
    forecastSystem(state, dt, ctx);
    boardSystem(state, dt, ctx);
    researchSystem(state, dt, ctx);
    supplySystem(state, dt, ctx);
  }

  // 3. Belt systems.
  if (isPhaseAtLeast(phase, "belt")) {
    beltSystem(state, dt, ctx);
    logisticsSystem(state, dt, ctx);
    powerSystem(state, dt, ctx);
    attritionSystem(state, dt, ctx);
  }

  // 4. Cosmos systems.
  if (isPhaseAtLeast(phase, "beyond")) {
    cosmosSystem(state, dt, ctx);
    entropySystem(state, dt, ctx);
  }

  // 5. Milestones, then the ending and prestige hooks.
  milestonesSystem(state, dt, ctx);
  endingSystem(state, dt, ctx);
  prestigeSystem(state, dt, ctx);

  // 6. Phase transitions.
  checkPhaseTransitions(state, ctx);

  // 7. Clock.
  state.t += dt;
}
