// owned by T09
import { EPILOGUE_LINE_COUNT, EPILOGUE_LINE_SPACING } from "../constants";
import type { MessageId } from "../content/types";
import { enterPhase } from "../phase";
import { err, ok, type Result } from "../result";
import { appendLog, type EndingChoice, type EngineCtx, type GameState } from "../state";
import { isAllBound } from "./cosmos";
import { fireMilestone } from "./milestones";
import { foldAward, startNewRun } from "./prestige";

export type EndingError = { readonly reason: "locked" | "owned" };

function hasLogged(state: GameState, message: MessageId): boolean {
  return state.log.some((entry) => entry.message === message);
}

const EPILOGUE_LINES: readonly MessageId[] = [
  "msg-epilogue-1",
  "msg-epilogue-2",
  "msg-epilogue-3",
  "msg-epilogue-4",
  "msg-epilogue-5",
];

export function epilogueLineId(index: number): MessageId | undefined {
  return EPILOGUE_LINES[index - 1];
}

/** Fires the Last Fastening once, and plays the epilogue lines (about 4 s apart) after Let Go. */
export function endingSystem(state: GameState, _dt: number, ctx: EngineCtx): void {
  if (state.phase === "beyond" && state.ending.choice === undefined && isAllBound(state)) {
    // The catalogue's proxy for this milestone only matches the epilogue, so it is fired here directly.
    if (fireMilestone(state, ctx, "ms-last-fastening")) ctx.emit({ kind: "ending" });
    return;
  }
  if (state.phase !== "epilogue") return;
  const start = state.phaseStartedAt.epilogue ?? state.t;
  for (let line = 1; line <= EPILOGUE_LINE_COUNT; line++) {
    const id = epilogueLineId(line);
    if (id !== undefined && state.t >= start + (line - 1) * EPILOGUE_LINE_SPACING && !hasLogged(state, id))
      appendLog(state, ctx, id);
  }
}

/** The Last Fastening choice. Close the Loop awards Folds and starts a new run; Let Go opens the epilogue. */
export function chooseEnding(state: GameState, choice: EndingChoice, ctx: EngineCtx): Result<void, EndingError> {
  if (state.phase !== "beyond" || !isAllBound(state)) return err({ reason: "locked" });
  if (state.ending.choice !== undefined) return err({ reason: "owned" });
  if (choice === "letGo") {
    state.ending.choice = "letGo";
    enterPhase(state, "epilogue", ctx);
    return ok(undefined);
  }
  const { prestige } = ctx;
  if (prestige === undefined) return err({ reason: "locked" });
  const folds = foldAward(state);
  prestige.folds += folds;
  startNewRun(state, prestige);
  ctx.emit({ kind: "log", message: "msg-ending-loop", params: { folds } });
  return ok(undefined);
}

/** From the Observatory: starts a new run without awarding Folds. */
export function beginAgain(state: GameState, ctx: EngineCtx): Result<void, EndingError> {
  if (state.phase !== "epilogue") return err({ reason: "locked" });
  const { prestige } = ctx;
  if (prestige === undefined) return err({ reason: "locked" });
  startNewRun(state, prestige);
  return ok(undefined);
}
