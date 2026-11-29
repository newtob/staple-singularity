/**
 * The only module in `src/ui/` that talks to `src/engine/`. Everything the UI needs from the engine is re-exported
 * (or thinly wrapped) here.
 */
import { createRng } from "../engine/rng";
import type { EngineCtx, EngineEvent, GameState, Prestige } from "../engine/state";

export { type Command, type CommandError, dispatch } from "../engine/commands";
export { TICK } from "../engine/constants";
export { PHASES, type Phase } from "../engine/content/types";
export { err, ok, type Result } from "../engine/result";
export type { SaveError } from "../engine/save/migrate";
export type { SaveFile } from "../engine/save/schema";
export {
  exportSave,
  importSave,
  parse as parseSave,
  parsePrestige,
  serialize as serializeSave,
  serializePrestige,
} from "../engine/save/serialize";
export {
  createInitialState,
  createPrestige,
  type EngineCtx,
  type EngineEvent,
  type GameState,
  type LogEntry,
  type Prestige,
} from "../engine/state";
export { tick } from "../engine/tick";

/**
 * Builds the injected engine context. The RNG streams live in (and advance) `state.rngState`. The app's prestige
 * object is passed through so the ending, fold and new-run commands can update it.
 */
export function createCtx(state: GameState, emit: (e: EngineEvent) => void, prestige: Prestige): EngineCtx {
  return { rng: createRng(state.rngState), emit, prestige };
}

/**
 * Renders a log entry for display. The engine has no message catalogue yet (content/messages.ts), so this shows the
 * message id with its params until one exists.
 */
export function renderLogEntry(entry: {
  readonly message: string;
  readonly params?: Readonly<Record<string, string | number>> | undefined;
}): string {
  if (entry.params === undefined) {
    return entry.message;
  }
  const params = Object.entries(entry.params)
    .map(([k, v]) => `${k}=${v}`)
    .join(", ");
  return `${entry.message} (${params})`;
}
