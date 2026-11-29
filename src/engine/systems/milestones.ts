// owned by T07
import { evaluate } from "../content/interpret";
import { MILESTONES } from "../content/milestones";
import type { Message, MilestoneId } from "../content/types";
import { appendLog, type EngineCtx, type GameState } from "../state";

const MESSAGE_BY_MILESTONE: ReadonlyMap<MilestoneId, Message["id"]> = new Map(MILESTONES.map((m) => [m.id, m.message]));

/** Fires a milestone once. Returns true if it fired now. */
export function fireMilestone(state: GameState, ctx: EngineCtx, id: MilestoneId): boolean {
  if (state.milestones[id] !== undefined) return false;
  state.milestones[id] = state.t;
  ctx.emit({ kind: "milestone", id });
  const message = MESSAGE_BY_MILESTONE.get(id);
  if (message !== undefined) appendLog(state, ctx, message, { t: state.t });
  return true;
}

export function milestonesSystem(state: GameState, _dt: number, ctx: EngineCtx): void {
  for (const m of MILESTONES) {
    if (state.milestones[m.id] === undefined && evaluate(m.when, state)) fireMilestone(state, ctx, m.id);
  }
}
