import { isPhaseAtLeast } from "../phase";
import { err, ok, type Result } from "../result";
import { appendLog, type EngineCtx, type GameState } from "../state";
import type { Condition, Cost, CostKey, Effect, Upgrade } from "./types";

export type PurchaseError = { readonly reason: "locked" | "unaffordable" | "owned" };

const COST_KEYS: readonly CostKey[] = ["credits", "cycles", "insight", "confidence", "staples"];

/** Pure and total: never throws, whatever the state holds. */
export function evaluate(cond: Condition, state: GameState): boolean {
  switch (cond.kind) {
    case "phaseAtLeast":
      return isPhaseAtLeast(state.phase, cond.phase);
    case "resourceAtLeast":
      return state.res[cond.resource] >= cond.value;
    case "countAtLeast": {
      const count =
        cond.structure === "bench"
          ? state.desk.bench
          : cond.structure === "line"
            ? state.desk.line
            : state.belt.counts[cond.structure];
      return count >= cond.value;
    }
    case "owned":
      return (state.owned[cond.id] ?? 0) > 0;
    case "milestone":
      return state.milestones[cond.id] !== undefined;
    case "all":
      return cond.of.every((c) => evaluate(c, state));
    case "any":
      return cond.of.some((c) => evaluate(c, state));
  }
}

/** The only way content changes state. */
export function apply(effect: Effect, state: GameState, ctx: EngineCtx): void {
  switch (effect.kind) {
    case "multiply":
      state.stats[effect.stat] *= effect.by;
      return;
    case "add":
      state.stats[effect.stat] += effect.amount;
      return;
    case "unlock":
      state.features[effect.feature] = true;
      if (effect.feature === "dispatch-clerk") state.desk.clerkHiredAt = state.t;
      return;
    case "grant":
      state.res[effect.resource] += effect.amount;
      return;
    case "log":
      appendLog(state, ctx, effect.message);
      return;
  }
}

/** Cost at `level` owned. Repeatables scale as `base × growth^level`, rounded up. */
export function upgradeCost(upgrade: Upgrade, level: number): Cost {
  const { repeatable } = upgrade;
  if (repeatable === undefined) return upgrade.cost;
  const scaled: Partial<Record<CostKey, number>> = {};
  for (const key of COST_KEYS) {
    const base = upgrade.cost[key];
    if (base !== undefined) scaled[key] = Math.ceil(base * repeatable.costGrowth ** level);
  }
  return scaled;
}

export function isOwnedOut(upgrade: Upgrade, state: GameState): boolean {
  const level = state.owned[upgrade.id] ?? 0;
  return upgrade.repeatable === undefined ? level > 0 : level >= upgrade.repeatable.max;
}

export function isUnlocked(upgrade: Upgrade, state: GameState): boolean {
  return evaluate(upgrade.visibleWhen, state) && upgrade.requires.every((id) => (state.owned[id] ?? 0) > 0);
}

export function canAfford(cost: Cost, state: GameState): boolean {
  return COST_KEYS.every((key) => state.res[key] >= (cost[key] ?? 0));
}

/** Check, deduct, apply effects in order, record ownership. On failure the state is untouched. */
export function purchase(state: GameState, upgrade: Upgrade, ctx: EngineCtx): Result<void, PurchaseError> {
  if (isOwnedOut(upgrade, state)) return err({ reason: "owned" });
  if (!isUnlocked(upgrade, state)) return err({ reason: "locked" });
  const level = state.owned[upgrade.id] ?? 0;
  const cost = upgradeCost(upgrade, level);
  if (!canAfford(cost, state)) return err({ reason: "unaffordable" });
  for (const key of COST_KEYS) state.res[key] -= cost[key] ?? 0;
  for (const effect of upgrade.effects) apply(effect, state, ctx);
  state.owned[upgrade.id] = level + 1;
  return ok(undefined);
}
