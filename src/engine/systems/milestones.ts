// owned by T07
import { evaluate } from "../content/interpret";
import type { Milestone, MilestoneId } from "../content/types";
import { appendLog, type EngineCtx, type GameState } from "../state";
import { registeredMilestones } from "./catalogue";

/** Local stand-in for `content/milestones.ts` (T08), used when no table has been registered. Event-driven ones are fired directly. */
export const FALLBACK_MILESTONES: readonly Milestone[] = [
  {
    id: "ms-first-credit",
    when: { kind: "resourceAtLeast", resource: "credits", value: 5 },
    message: "ms-first-credit",
  },
  {
    id: "ms-thousand",
    when: { kind: "resourceAtLeast", resource: "staplesTotal", value: 1e3 },
    message: "ms-thousand",
  },
  {
    id: "ms-first-automation",
    when: { kind: "countAtLeast", structure: "bench", value: 1 },
    message: "ms-first-automation",
  },
  { id: "ms-bindery", when: { kind: "resourceAtLeast", resource: "reputation", value: 25 }, message: "ms-bindery" },
  { id: "ms-compute-online", when: { kind: "phaseAtLeast", phase: "station" }, message: "ms-compute-online" },
  {
    id: "ms-confidence-50",
    when: { kind: "resourceAtLeast", resource: "confidence", value: 50 },
    message: "ms-confidence-50",
  },
  { id: "ms-board-retires", when: { kind: "phaseAtLeast", phase: "belt" }, message: "ms-board-retires" },
  {
    id: "ms-trillion",
    when: { kind: "resourceAtLeast", resource: "staplesTotal", value: 1e12 },
    message: "ms-trillion",
  },
  { id: "ms-binding", when: { kind: "phaseAtLeast", phase: "beyond" }, message: "ms-binding" },
];

function table(): readonly Milestone[] {
  const registered = registeredMilestones();
  return registered.length > 0 ? registered : FALLBACK_MILESTONES;
}

/** Fires a milestone once. Returns true if it fired now. */
export function fireMilestone(state: GameState, ctx: EngineCtx, id: MilestoneId): boolean {
  if (state.milestones[id] !== undefined) return false;
  state.milestones[id] = state.t;
  ctx.emit({ kind: "milestone", id });
  const message = table().find((m) => m.id === id)?.message ?? id;
  appendLog(state, ctx, message, { t: state.t });
  return true;
}

export function milestonesSystem(state: GameState, _dt: number, ctx: EngineCtx): void {
  for (const m of table()) {
    if (state.milestones[m.id] === undefined && evaluate(m.when, state)) fireMilestone(state, ctx, m.id);
  }
}
