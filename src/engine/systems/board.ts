// owned by T07
import type { Command, CommandError } from "../commands";
import {
  CONFIDENCE_MAX,
  QUARTER,
  QUARTER_FIRST_TARGET,
  QUARTER_HIT_BASE,
  QUARTER_HIT_MAX,
  QUARTER_MISS_PENALTY,
  QUARTER_TARGET_GROWTH,
} from "../constants";
import { purchase } from "../content/interpret";
import { UPGRADE_BY_ID } from "../content/upgrades";
import { enterPhase } from "../phase";
import { err, ok, type Result } from "../result";
import { appendLog, type EngineCtx, type GameState } from "../state";
import { fireMilestone } from "./milestones";

type Cmd<K extends Command["kind"]> = Extract<Command, { kind: K }>;

export const REVIEW_HIT_MESSAGE = "msg-review-hit";
export const REVIEW_MISS_MESSAGE = "msg-review-miss";
export const STAGE_EXIT_MANDATE = "m-unsupervised";

/** Confidence change for a quarter: hit `min(15, 5 + floor(5 × (revenue/target − 1)))`, miss `−3`. */
export function reviewDelta(revenue: number, target: number): number {
  if (revenue < target) return -QUARTER_MISS_PENALTY;
  return Math.min(QUARTER_HIT_MAX, QUARTER_HIT_BASE + Math.floor((5 * (revenue - target)) / target));
}

export function boardSystem(state: GameState, _dt: number, ctx: EngineCtx): void {
  if (state.phase !== "station") return;
  const q = state.station.quarter;
  const start = state.phaseStartedAt.station ?? 0;
  if (q.endsAt === QUARTER && start > 0) {
    // First station tick after a stage-1 exit: the first quarter starts now, not at t = 0.
    q.endsAt = start + QUARTER;
    q.revenue = 0;
  }
  if (state.t < q.endsAt) return;
  const delta = reviewDelta(q.revenue, q.target);
  const isHit = delta > 0;
  state.res.confidence = Math.max(0, Math.min(CONFIDENCE_MAX, state.res.confidence + delta));
  appendLog(state, ctx, isHit ? REVIEW_HIT_MESSAGE : REVIEW_MISS_MESSAGE, {
    revenue: Math.round(q.revenue),
    target: Math.round(q.target),
    confidence: state.res.confidence,
  });
  if (isHit) fireMilestone(state, ctx, "ms-quarter-hit");
  q.lastRevenue = q.revenue;
  // A dead quarter must not make the next target free, so the target never drops below the opening one.
  q.target = Math.max(QUARTER_FIRST_TARGET, QUARTER_TARGET_GROWTH * q.revenue * state.stats.quarterTargetMult);
  q.revenue = 0;
  q.endsAt += QUARTER;
}

export function handleBuyMandate(state: GameState, cmd: Cmd<"buyMandate">, ctx: EngineCtx): Result<void, CommandError> {
  const mandate = UPGRADE_BY_ID.get(cmd.id);
  if (mandate === undefined || !mandate.id.startsWith("m-")) return err({ reason: "invalid" });
  if (state.phase !== "station") return err({ reason: "locked" });
  const result = purchase(state, mandate, ctx);
  if (!result.ok) return err({ reason: result.error.reason });
  if (mandate.id === STAGE_EXIT_MANDATE) {
    // Stage 2 exit: the human market closes. Systems stop by phase; enterPhase converts presses to belt assets.
    enterPhase(state, "belt", ctx);
    fireMilestone(state, ctx, "ms-board-retires");
  }
  return ok(undefined);
}
