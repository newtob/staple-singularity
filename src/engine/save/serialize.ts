import { err, ok, type Result } from "../result";
import type { GameState, Prestige } from "../state";
import { migrate, type SaveError } from "./migrate";
import {
  PRESTIGE_VERSION,
  type PrestigeFile,
  PrestigeSchema,
  SAVE_VERSION,
  type SaveFile,
  SaveFileSchema,
} from "./schema";

export const EXPORT_PREFIX = "SS1:";

function parseJson(text: string): Result<unknown, SaveError> {
  try {
    return ok(JSON.parse(text));
  } catch (cause) {
    return err({ reason: "malformed", detail: cause instanceof Error ? cause.message : "invalid JSON" });
  }
}

export function serialize(state: GameState, savedAt: number): string {
  const file: SaveFile = { version: SAVE_VERSION, savedAt, state };
  return JSON.stringify(file);
}

/** Parses, migrates and validates stored JSON text. */
export function parse(text: string): Result<SaveFile, SaveError> {
  const json = parseJson(text);
  if (!json.ok) return json;
  const migrated = migrate(json.value);
  if (!migrated.ok) return migrated;
  const checked = SaveFileSchema.safeParse(migrated.value);
  if (!checked.success) return err({ reason: "schema", detail: checked.error.message });
  return ok(checked.data);
}

function toBase64(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(encoded: string): Result<string, SaveError> {
  try {
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    return ok(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (cause) {
    return err({ reason: "malformed", detail: cause instanceof Error ? cause.message : "invalid base64" });
  }
}

/** `SS1:` followed by the base64 of the save JSON. */
export function exportSave(state: GameState, savedAt: number): string {
  return `${EXPORT_PREFIX}${toBase64(serialize(state, savedAt))}`;
}

export function importSave(text: string): Result<SaveFile, SaveError> {
  const trimmed = text.trim();
  if (!trimmed.startsWith(EXPORT_PREFIX)) return err({ reason: "prefix", detail: `expected ${EXPORT_PREFIX}` });
  const decoded = fromBase64(trimmed.slice(EXPORT_PREFIX.length));
  if (!decoded.ok) return decoded;
  return parse(decoded.value);
}

// ---- Prestige (separate storage key) ----

export function serializePrestige(prestige: Prestige): string {
  const file: PrestigeFile = { version: PRESTIGE_VERSION, ...prestige };
  return JSON.stringify(file);
}

export function parsePrestige(text: string): Result<Prestige, SaveError> {
  const json = parseJson(text);
  if (!json.ok) return json;
  const checked = PrestigeSchema.safeParse(json.value);
  if (!checked.success) return err({ reason: "schema", detail: checked.error.message });
  if (checked.data.version > PRESTIGE_VERSION) {
    return err({ reason: "future", detail: `prestige version ${checked.data.version}` });
  }
  const { folds, perks, runs } = checked.data;
  return ok({ folds, perks, runs });
}
