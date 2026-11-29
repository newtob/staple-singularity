// owned by T09
import {
  BIND_COH,
  BIND_COH_GROWTH,
  BIND_STAPLES,
  BIND_STAPLES_GROWTH,
  COH_CAP_BASE,
  COH_CAP_PER_BOUND,
  COH_REGEN,
  COH_REGEN_PER_BOUND,
  ENTROPY_BIND_DROP,
} from "../constants";
import { err, ok, type Result } from "../result";
import type { EngineCtx, GameState } from "../state";

export type BindError = { readonly reason: "locked" | "unaffordable" | "owned" | "invalid" };
export type BindCost = { readonly coherence: number; readonly staples: number; readonly edgeLength: number };

export function isBound(state: GameState, region: number): boolean {
  return state.cosmos.bound.includes(region);
}

export function isAllBound(state: GameState): boolean {
  return state.cosmos.bound.length >= state.cosmos.regions.length;
}

/** Length of the shortest edge joining `region` to a bound region, or undefined when it is not adjacent. */
export function bindingEdgeLength(state: GameState, region: number): number | undefined {
  let best: number | undefined;
  for (const { a, b, length } of state.cosmos.edges) {
    const other = a === region ? b : b === region ? a : undefined;
    if (other !== undefined && isBound(state, other) && (best === undefined || length < best)) best = length;
  }
  return best;
}

/** What binding `region` would cost now, or undefined when it cannot be bound (bound already, or not adjacent). */
export function bindCost(state: GameState, region: number): BindCost | undefined {
  if (isBound(state, region)) return undefined;
  const edgeLength = bindingEdgeLength(state, region);
  if (edgeLength === undefined) return undefined;
  const bound = state.cosmos.bound.length;
  return {
    coherence: BIND_COH * (1 + BIND_COH_GROWTH * bound) * edgeLength * state.stats.bindCostMult,
    staples: BIND_STAPLES * BIND_STAPLES_GROWTH ** bound,
    edgeLength,
  };
}

export function coherenceCap(state: GameState): number {
  return COH_CAP_BASE + COH_CAP_PER_BOUND * state.cosmos.bound.length;
}

export function coherenceRegen(state: GameState): number {
  return (COH_REGEN + COH_REGEN_PER_BOUND * state.cosmos.bound.length) * state.stats.coherenceRegen;
}

/** Binds a region adjacent to the bound set, paying coherence and staples and calming entropy. */
export function bindRegion(state: GameState, region: number): Result<void, BindError> {
  if (state.phase !== "beyond" || state.ending.choice !== undefined) return err({ reason: "locked" });
  if (!Number.isInteger(region) || region < 0 || region >= state.cosmos.regions.length) {
    return err({ reason: "invalid" });
  }
  if (isBound(state, region)) return err({ reason: "owned" });
  const cost = bindCost(state, region);
  if (cost === undefined) return err({ reason: "locked" });
  if (state.res.coherence < cost.coherence || state.res.staples < cost.staples) return err({ reason: "unaffordable" });
  state.res.coherence -= cost.coherence;
  state.res.staples -= cost.staples;
  state.cosmos.bound.push(region);
  state.res.entropy = Math.max(0, state.res.entropy - ENTROPY_BIND_DROP);
  return ok(undefined);
}

/** Coherence regenerates up to its cap while the cosmos is being bound. */
export function cosmosSystem(state: GameState, dt: number, _ctx: EngineCtx): void {
  if (state.phase !== "beyond") return;
  state.res.coherence = Math.min(coherenceCap(state), state.res.coherence + coherenceRegen(state) * dt);
}
