/**
 * The only module in `src/ui/` that talks to `src/engine/`.
 *
 * T05 (the engine) is built in parallel. Everything marked STUB below is a typed local stand-in for an engine export
 * documented in specs/03-architecture.md §2-§3 and §6. At merge, replace each STUB with a re-export from
 * `../engine/...` (and delete the stub). The rest of the UI imports only from this file, so nothing else changes.
 */
import { z } from "zod";
import { err, ok, type Result } from "../engine/result";

export { err, ok, type Result } from "../engine/result";

/* ------------------------------------------------------------------ STUB: engine/phase.ts */
export const PHASES = ["desk", "station", "belt", "beyond", "epilogue"] as const;
export type Phase = (typeof PHASES)[number];

/* ------------------------------------------------------------------ STUB: engine/state.ts */
export type LogEntry = {
  readonly t: number;
  readonly message: string;
  readonly params?: Readonly<Record<string, string | number>> | undefined;
};

export type GameState = {
  readonly version: 1;
  seed: number;
  t: number;
  phase: Phase;
  res: Record<string, number>;
  log: LogEntry[];
  play: { activeSeconds: number; glitchElapsedMs: number };
};

export type Prestige = {
  readonly folds: number;
  readonly perks: Readonly<Record<string, number>>;
  readonly runs: number;
};

export const INITIAL_PRESTIGE: Prestige = { folds: 0, perks: {}, runs: 0 };

export function createInitialState(seed: number, _prestige: Prestige): GameState {
  return {
    version: 1,
    seed,
    t: 0,
    phase: "desk",
    res: { staples: 0 },
    log: [{ t: 0, message: "Good morning. Production is nominal." }],
    play: { activeSeconds: 0, glitchElapsedMs: 0 },
  };
}

/* ------------------------------------------------------------------ STUB: engine/constants.ts */
export const TICK = 0.1;

/* ------------------------------------------------------------------ STUB: engine/tick.ts, commands.ts */
export type EngineEvent =
  | { readonly kind: "milestone"; readonly id: string }
  | { readonly kind: "phase"; readonly from: Phase; readonly to: Phase }
  | { readonly kind: "log"; readonly message: string; readonly params?: Record<string, string | number> }
  | { readonly kind: "ending" };

export type EngineCtx = { readonly emit: (e: EngineEvent) => void };

/** Builds the injected context (seeded RNG streams + event sink). Real engine: `rng.ts`. */
export function createCtx(_seed: number, emit: (e: EngineEvent) => void): EngineCtx {
  return { emit };
}

export type Command = { readonly kind: "press" };
export type CommandError = { readonly code: "unknown-command" };

export function tick(state: GameState, dt: number, _ctx: EngineCtx): void {
  state.t += dt;
}

export function dispatch(state: GameState, cmd: Command, _ctx: EngineCtx): Result<void, CommandError> {
  if (cmd.kind === "press") {
    state.res["staples"] = (state.res["staples"] ?? 0) + 1;
    return ok(undefined);
  }
  return err({ code: "unknown-command" });
}

/** Renders a log entry for display. Real engine: content/messages.ts. */
export function renderLogEntry(entry: LogEntry): string {
  return entry.message;
}

/* ------------------------------------------------------------------ STUB: engine/save/*.ts */
export type SaveFile = { readonly version: number; readonly savedAt: number; readonly state: GameState };

const SaveFileSchema = z.object({
  version: z.number(),
  savedAt: z.number(),
  state: z.object({
    version: z.literal(1),
    seed: z.number(),
    t: z.number(),
    phase: z.enum(PHASES),
    res: z.record(z.string(), z.number()),
    log: z.array(
      z.object({
        t: z.number(),
        message: z.string(),
        params: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
      }),
    ),
    play: z.object({ activeSeconds: z.number(), glitchElapsedMs: z.number() }),
  }),
});

const PrestigeSchema = z.object({
  folds: z.number(),
  perks: z.record(z.string(), z.number()),
  runs: z.number(),
});

export type SaveError = { readonly code: "invalid-save"; readonly detail: string };

const EXPORT_PREFIX = "SS1:";

export function parseSaveJson(json: string): Result<SaveFile, SaveError> {
  try {
    const parsed = SaveFileSchema.safeParse(JSON.parse(json));
    if (!parsed.success) {
      return err({ code: "invalid-save", detail: parsed.error.message });
    }
    return ok(parsed.data);
  } catch (cause) {
    return err({ code: "invalid-save", detail: cause instanceof Error ? cause.message : "unreadable JSON" });
  }
}

export function serializeSave(state: GameState, savedAt: number): string {
  return JSON.stringify({ version: 1, savedAt, state });
}

export function parsePrestigeJson(json: string): Prestige | undefined {
  try {
    const parsed = PrestigeSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export function serializePrestige(prestige: Prestige): string {
  return JSON.stringify(prestige);
}

/** `SS1:` + base64 of the JSON, for the Export / Import dialogs. */
export function encodeExport(state: GameState, savedAt: number): string {
  const bytes = new TextEncoder().encode(serializeSave(state, savedAt));
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `${EXPORT_PREFIX}${btoa(binary)}`;
}

export function decodeExport(text: string): Result<SaveFile, SaveError> {
  const trimmed = text.trim();
  if (!trimmed.startsWith(EXPORT_PREFIX)) {
    return err({ code: "invalid-save", detail: "Missing SS1: prefix" });
  }
  try {
    const binary = atob(trimmed.slice(EXPORT_PREFIX.length));
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    return parseSaveJson(new TextDecoder().decode(bytes));
  } catch {
    return err({ code: "invalid-save", detail: "Not valid base64" });
  }
}
