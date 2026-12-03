// owned by T09
import { BELT_STRUCTURES, RIG_RATE, SURVEY_TIME } from "../constants";
import type { BeltStructureId } from "../content/types";
import { err, ok, type Result } from "../result";
import type { EngineCtx, GameState } from "../state";
import { isBeltActive } from "./belt-phase";
import { driverCapacity } from "./logistics";
import { powerBalance } from "./power";

export { isBeltActive } from "./belt-phase";

export type BuildError = { readonly reason: "locked" | "unaffordable" | "invalid" };

export const MAX_BUILD_QTY = 1000;

/** Staples needed to add `qty` more of a structure when `owned` already exist: `base × growth^n`, summed. */
export function structureCost(structure: BeltStructureId, owned: number, qty: number): number {
  const { baseCost, growth } = BELT_STRUCTURES[structure];
  return (baseCost * growth ** owned * (growth ** qty - 1)) / (growth - 1);
}

/** Ore per second the rigs could dig, before the hauling and reserve limits. */
export function rigCapacity(state: GameState): number {
  return state.belt.counts.rig * RIG_RATE * state.stats.rigRateMult;
}

export function surveyedReserve(state: GameState): number {
  let total = 0;
  for (const sector of state.belt.sectors) if (sector.surveyed) total += sector.oreReserve;
  return total;
}

/** Ore per second actually mined at full power: the minimum of rigs, drivers and surveyed reserve. */
export function miningRate(state: GameState, dt: number): number {
  return Math.min(rigCapacity(state), driverCapacity(state), surveyedReserve(state) / dt);
}

/** Builds `qty` structures, paying staples. Mutates `state` only on success. */
export function buildStructures(state: GameState, structure: BeltStructureId, qty: number): Result<void, BuildError> {
  if (!isBeltActive(state)) return err({ reason: "locked" });
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_BUILD_QTY) return err({ reason: "invalid" });
  if (structure === "cell" && state.features["belt-cells"] === undefined) return err({ reason: "locked" });
  if (qty > 1 && state.features["bulk-build"] === undefined) return err({ reason: "locked" });
  const cost = structureCost(structure, state.belt.counts[structure], qty);
  if (state.res.staples < cost) return err({ reason: "unaffordable" });
  state.res.staples -= cost;
  state.belt.counts[structure] += qty;
  return ok(undefined);
}

/** Scraps `qty` structures with no refund, for a player who has built too many. Mutates `state` only on success. */
export function dismantleStructures(
  state: GameState,
  structure: BeltStructureId,
  qty: number,
): Result<void, BuildError> {
  if (!isBeltActive(state)) return err({ reason: "locked" });
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_BUILD_QTY) return err({ reason: "invalid" });
  if (qty > state.belt.counts[structure]) return err({ reason: "invalid" });
  state.belt.counts[structure] -= qty;
  return ok(undefined);
}

/** Survey craft reveal sectors (each craft finishes one in `SURVEY_TIME / surveyMult` s on average), then rigs mine. */
export function beltSystem(state: GameState, dt: number, ctx: EngineCtx): void {
  if (!isBeltActive(state)) return;
  const { sectors, counts } = state.belt;

  // Survey: each craft completes with probability dt × surveyMult / SURVEY_TIME this tick (seeded, belt stream).
  const hidden = sectors.filter((s) => !s.surveyed);
  if (hidden.length > 0 && counts.survey > 0) {
    const p = Math.min(1, (dt * state.stats.surveyMult) / SURVEY_TIME);
    const done = ctx.rng.binomial("belt", counts.survey, p);
    for (const sector of hidden.slice(0, done)) sector.surveyed = true;
  }

  // Mining, drawn evenly from surveyed sectors that still hold ore.
  const { throttle } = powerBalance(state, dt);
  const target = miningRate(state, dt) * throttle * dt;
  let remaining = target;
  for (let pass = 0; pass < sectors.length && remaining > 1e-9; pass++) {
    const open = sectors.filter((s) => s.surveyed && s.oreReserve > 0);
    if (open.length === 0) break;
    const share = remaining / open.length;
    for (const sector of open) {
      const take = Math.min(share, sector.oreReserve);
      sector.oreReserve -= take;
      remaining -= take;
    }
  }
  state.res.ore += target - remaining;
}
