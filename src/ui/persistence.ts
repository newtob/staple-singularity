/** localStorage adapter. Every access is wrapped in try/catch; failures return `Result.err` and the game runs on. */
import { z } from "zod";
import {
  err,
  type GameState,
  ok,
  type Prestige,
  parsePrestige,
  parseSave,
  type Result,
  type SaveFile,
  serializePrestige,
  serializeSave,
} from "./engine-adapter";

export const SAVE_KEY = "staple-singularity:save";
export const PRESTIGE_KEY = "staple-singularity:prestige";
export const SETTINGS_KEY = "staple-singularity:settings";

export type StorageError = { readonly code: "storage-unavailable" | "invalid-save"; readonly detail: string };

const SettingsSchema = z.object({
  reduceMotion: z.boolean().optional(),
  numberFormat: z.enum(["short", "long"]).optional(),
});

export type Settings = {
  readonly reduceMotion: boolean;
  readonly numberFormat: "short" | "long";
};

function read(key: string): Result<string | undefined, StorageError> {
  try {
    return ok(window.localStorage.getItem(key) ?? undefined);
  } catch (cause) {
    return err({ code: "storage-unavailable", detail: cause instanceof Error ? cause.message : "storage blocked" });
  }
}

function write(key: string, value: string): Result<void, StorageError> {
  try {
    window.localStorage.setItem(key, value);
    return ok(undefined);
  } catch (cause) {
    return err({ code: "storage-unavailable", detail: cause instanceof Error ? cause.message : "storage blocked" });
  }
}

function remove(key: string): Result<void, StorageError> {
  try {
    window.localStorage.removeItem(key);
    return ok(undefined);
  } catch (cause) {
    return err({ code: "storage-unavailable", detail: cause instanceof Error ? cause.message : "storage blocked" });
  }
}

export function loadSave(): Result<SaveFile | undefined, StorageError> {
  const raw = read(SAVE_KEY);
  if (!raw.ok) {
    return raw;
  }
  if (raw.value === undefined) {
    return ok(undefined);
  }
  const parsed = parseSave(raw.value);
  return parsed.ok
    ? ok(parsed.value)
    : err({ code: "invalid-save", detail: parsed.error.detail ?? parsed.error.reason });
}

export function writeSave(state: GameState, savedAt: number): Result<void, StorageError> {
  return write(SAVE_KEY, serializeSave(state, savedAt));
}

export function loadPrestige(): Prestige | undefined {
  const raw = read(PRESTIGE_KEY);
  if (!raw.ok || raw.value === undefined) {
    return undefined;
  }
  const parsed = parsePrestige(raw.value);
  if (!parsed.ok) {
    // Keep the unreadable blob: the next autosave replaces the prestige key with a fresh one.
    write(`${PRESTIGE_KEY}:unreadable`, raw.value);
    return undefined;
  }
  return parsed.value;
}

export function writePrestige(prestige: Prestige): Result<void, StorageError> {
  return write(PRESTIGE_KEY, serializePrestige(prestige));
}

export function loadSettings(): Partial<Settings> {
  const raw = read(SETTINGS_KEY);
  if (!raw.ok || raw.value === undefined) {
    return {};
  }
  try {
    const parsed = SettingsSchema.safeParse(JSON.parse(raw.value));
    if (!parsed.success) {
      return {};
    }
    return {
      ...(parsed.data.reduceMotion === undefined ? {} : { reduceMotion: parsed.data.reduceMotion }),
      ...(parsed.data.numberFormat === undefined ? {} : { numberFormat: parsed.data.numberFormat }),
    };
  } catch {
    return {};
  }
}

export function writeSettings(settings: Settings): Result<void, StorageError> {
  return write(SETTINGS_KEY, JSON.stringify(settings));
}

export function clearSave(): Result<void, StorageError> {
  return remove(SAVE_KEY);
}

/** Wipe everything: save and prestige (settings are kept). */
export function clearAll(): Result<void, StorageError> {
  const a = remove(SAVE_KEY);
  const b = remove(PRESTIGE_KEY);
  return a.ok ? b : a;
}
