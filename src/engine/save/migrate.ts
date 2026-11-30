import { z } from "zod";
import { err, ok, type Result } from "../result";
import { seedStreams } from "../rng";
import { SAVE_VERSION } from "./schema";

export type SaveErrorReason = "malformed" | "prefix" | "schema" | "future";
export type SaveError = { readonly reason: SaveErrorReason; readonly detail?: string };

const VersionedSchema = z.looseObject({ version: z.number().int().nonnegative() });

/** Saves written before `play` existed (version 0). Play time starts at the elapsed game time. */
const V0Schema = z.looseObject({
  version: z.literal(0),
  state: z.looseObject({ t: z.number() }),
});

function migrateV0(raw: unknown): Result<unknown, SaveError> {
  const parsed = V0Schema.safeParse(raw);
  if (!parsed.success) return err({ reason: "schema", detail: parsed.error.message });
  const file = parsed.data;
  return ok({
    ...file,
    version: 1,
    state: { ...file.state, version: 1, play: { activeSeconds: file.state.t, glitchElapsedMs: 0 } },
  });
}

const V1Schema = z.looseObject({
  version: z.literal(1),
  state: z.looseObject({
    seed: z.number(),
    rngState: z.looseObject({}),
    desk: z.looseObject({}),
  }),
});

/** Version 2 adds the soft-lock rescue flags, the strip samples and the `messages` RNG stream. */
function migrateV1(raw: unknown): Result<unknown, SaveError> {
  const parsed = V1Schema.safeParse(raw);
  if (!parsed.success) return err({ reason: "schema", detail: parsed.error.message });
  const file = parsed.data;
  const { state } = file;
  return ok({
    ...file,
    version: 2,
    state: {
      ...state,
      version: 2,
      rngState: { ...state.rngState, messages: seedStreams(state.seed).messages },
      desk: { ...state.desk, rescue: { strip: false, staples: false }, stripSamples: [] },
    },
  });
}

/** One entry per historical version: takes a version-N save and returns a version-N+1 save. */
export const MIGRATIONS: Readonly<Record<number, (raw: unknown) => Result<unknown, SaveError>>> = {
  0: migrateV0,
  1: migrateV1,
};

/** Upgrades raw save data to `SAVE_VERSION`. The result still needs `SaveFileSchema` validation. */
export function migrate(raw: unknown): Result<unknown, SaveError> {
  const head = VersionedSchema.safeParse(raw);
  if (!head.success) return err({ reason: "schema", detail: "missing version" });
  let current: unknown = raw;
  for (let version = head.data.version; version < SAVE_VERSION; version++) {
    const step = MIGRATIONS[version];
    if (step === undefined) return err({ reason: "schema", detail: `no migration from version ${version}` });
    const next = step(current);
    if (!next.ok) return next;
    current = next.value;
  }
  if (head.data.version > SAVE_VERSION) {
    return err({ reason: "future", detail: `save version ${head.data.version} is newer than ${SAVE_VERSION}` });
  }
  return ok(current);
}
