// owned by T09
import { FOLD_LOG_DIVISOR, FOLD_PERKS } from "../constants";
import type { FoldPerkId, Phase } from "../content/types";
import { err, ok, type Result } from "../result";
import { createInitialState, type EngineCtx, type GameState, type Prestige } from "../state";

export type PerkError = { readonly reason: "unaffordable" | "owned" };

/** Upper edge of each stage's pacing target, in game seconds (01-game-design.md §9). */
export const STAGE_PAR_SECONDS = { desk: 20 * 60, station: 60 * 60, belt: 75 * 60, beyond: 90 * 60 } as const;

type Stage = keyof typeof STAGE_PAR_SECONDS;
const STAGE_ORDER: readonly Stage[] = ["desk", "station", "belt", "beyond"];
const NEXT_PHASE: Readonly<Record<Stage, Phase>> = {
  desk: "station",
  station: "belt",
  belt: "beyond",
  beyond: "epilogue",
};

/** Seconds spent in each stage so far. A stage that has not started is absent; the current one runs to `state.t`. */
export function stageDurations(state: GameState): Partial<Record<Stage, number>> {
  const out: Partial<Record<Stage, number>> = {};
  for (const stage of STAGE_ORDER) {
    const start = state.phaseStartedAt[stage];
    if (start === undefined) continue;
    out[stage] = (state.phaseStartedAt[NEXT_PHASE[stage]] ?? state.t) - start;
  }
  return out;
}

/** +1 for every stage that finished inside its pacing target. */
export function parBonus(state: GameState): number {
  const durations = stageDurations(state);
  let bonus = 0;
  for (const stage of STAGE_ORDER) {
    const took = durations[stage];
    if (took !== undefined && took <= STAGE_PAR_SECONDS[stage]) bonus += 1;
  }
  return bonus;
}

/** `1 + floor(log10(staplesTotal) / 5) + parBonus`. */
export function foldAward(state: GameState): number {
  const staples = Math.max(1, state.res.staplesTotal);
  return 1 + Math.floor(Math.log10(staples) / FOLD_LOG_DIVISOR) + parBonus(state);
}

/** Folds needed for the next level of a perk, or undefined at the maximum level. */
export function foldPerkCost(prestige: Prestige, perk: FoldPerkId): number | undefined {
  const spec = FOLD_PERKS[perk];
  const level = prestige.perks[perk];
  return level >= spec.max ? undefined : spec.baseCost * (level + 1);
}

/** Buys one level of a Fold perk. It applies from the next run. */
export function buyFoldPerk(prestige: Prestige, perk: FoldPerkId): Result<void, PerkError> {
  const cost = foldPerkCost(prestige, perk);
  if (cost === undefined) return err({ reason: "owned" });
  if (prestige.folds < cost) return err({ reason: "unaffordable" });
  prestige.folds -= cost;
  prestige.perks[perk] += 1;
  return ok(undefined);
}

/** A fresh, reproducible seed for the next run. */
export function nextSeed(state: GameState, prestige: Prestige): number {
  return (Math.imul(state.seed | 0, 1103515245) + 12345 + Math.imul(prestige.runs + 1, 0x9e3779b1)) | 0;
}

/**
 * Starts a new run in place: every field of `state` is replaced, but `rngState` keeps its identity so the
 * caller's RNG (built over it) carries on with the new run's streams. Counts the finished run.
 */
export function startNewRun(state: GameState, prestige: Prestige): void {
  prestige.runs += 1;
  const { rngState, ...rest } = createInitialState(nextSeed(state, prestige), prestige);
  Object.assign(state, rest);
  Object.assign(state.rngState, rngState);
}

/** Prestige has no per-tick work: Folds change only through commands. */
export function prestigeSystem(_state: GameState, _dt: number, _ctx: EngineCtx): void {}
