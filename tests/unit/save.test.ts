import { describe, expect, it } from "vitest";
import { seedStreams } from "../../src/engine/rng";
import { MIGRATIONS, migrate } from "../../src/engine/save/migrate";
import { SAVE_VERSION } from "../../src/engine/save/schema";
import {
  EXPORT_PREFIX,
  exportSave,
  importSave,
  parse,
  parsePrestige,
  serialize,
  serializePrestige,
} from "../../src/engine/save/serialize";
import { createPrestige } from "../../src/engine/state";
import { tick } from "../../src/engine/tick";
import { makeEngine, setJsonPath } from "./helpers";

function evolvedState() {
  const engine = makeEngine(99);
  for (let i = 0; i < 50; i++) tick(engine.state, 0.1, engine.ctx);
  engine.state.log.push({ t: 1, message: "msg-away", params: { n: 3, s: "x" } });
  engine.state.owned["u-extra-bay"] = 2;
  engine.state.features["line-press"] = true;
  engine.state.milestones["ms-thousand"] = 12.5;
  return engine.state;
}

describe("save round trip", () => {
  it("serialises then parses back to an equal state", () => {
    const state = evolvedState();
    const result = parse(serialize(state, 1234));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.savedAt).toBe(1234);
    expect(result.value.version).toBe(SAVE_VERSION);
    expect(result.value.state).toEqual(state);
  });

  it("exports with the SS1 prefix and imports back", () => {
    const state = evolvedState();
    const text = exportSave(state, 5);
    expect(text.startsWith(EXPORT_PREFIX)).toBe(true);
    const result = importSave(`  ${text}\n`);
    expect(result.ok && result.value.state).toEqual(state);
  });

  it("round-trips non-ASCII log params", () => {
    const state = evolvedState();
    state.log.push({ t: 2, message: "msg-away", params: { who: "Zoë — 日本" } });
    const result = importSave(exportSave(state, 5));
    expect(result.ok && result.value.state.log.at(-1)?.params).toEqual({ who: "Zoë — 日本" });
  });
});

describe("import rejects bad input", () => {
  it("rejects a missing prefix", () => {
    expect(importSave("hello")).toMatchObject({ ok: false, error: { reason: "prefix" } });
  });

  it("rejects malformed base64", () => {
    expect(importSave("SS1:!!!not base64!!!")).toMatchObject({ ok: false, error: { reason: "malformed" } });
  });

  it("rejects base64 that is not JSON", () => {
    expect(importSave(`SS1:${btoa("not json")}`)).toMatchObject({ ok: false, error: { reason: "malformed" } });
  });

  it("rejects invalid UTF-8", () => {
    expect(importSave(`SS1:${btoa("\xff\xfe")}`)).toMatchObject({ ok: false, error: { reason: "malformed" } });
  });

  it("rejects a schema violation", () => {
    const state = evolvedState();
    const raw = setJsonPath(serialize(state, 1), ["state", "res", "credits"], "lots");
    expect(parse(raw)).toMatchObject({ ok: false, error: { reason: "schema" } });
    expect(parse(JSON.stringify({ version: SAVE_VERSION }))).toMatchObject({ ok: false, error: { reason: "schema" } });
    expect(parse("{}")).toMatchObject({ ok: false, error: { reason: "schema" } });
  });

  it("rejects a future version", () => {
    const raw = setJsonPath(serialize(evolvedState(), 1), ["version"], SAVE_VERSION + 1);
    expect(parse(raw)).toMatchObject({ ok: false, error: { reason: "future" } });
  });
});

describe("migrate", () => {
  it("has one migration per historical version", () => {
    expect(Object.keys(MIGRATIONS).map(Number)).toEqual(Array.from({ length: SAVE_VERSION }, (_, i) => i));
  });

  it("v0 -> v1 adds the play block from elapsed time", () => {
    const state = evolvedState();
    let raw = setJsonPath(serialize(state, 7), ["version"], 0);
    raw = setJsonPath(raw, ["state", "version"], 0);
    raw = setJsonPath(raw, ["state", "play"], undefined);
    const result = parse(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.version).toBe(SAVE_VERSION);
    expect(result.value.state.version).toBe(SAVE_VERSION);
    expect(result.value.state.play).toEqual({ activeSeconds: state.t, glitchElapsedMs: 0 });
  });

  it("v1 -> v2 adds the rescue flags, strip samples and the messages stream", () => {
    const state = evolvedState();
    let raw = setJsonPath(serialize(state, 7), ["version"], 1);
    raw = setJsonPath(raw, ["state", "version"], 1);
    raw = setJsonPath(raw, ["state", "desk", "rescue"], undefined);
    raw = setJsonPath(raw, ["state", "desk", "stripSamples"], undefined);
    raw = setJsonPath(raw, ["state", "rngState", "messages"], undefined);
    const result = parse(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.version).toBe(2);
    expect(result.value.state.version).toBe(2);
    expect(result.value.state.desk.rescue).toEqual({ strip: false, staples: false });
    expect(result.value.state.desk.stripSamples).toEqual([]);
    expect(result.value.state.rngState.messages).toBe(seedStreams(state.seed).messages);
    expect(result.value.state.rngState.orders).toBe(state.rngState.orders);
    expect(result.value.state.t).toBe(state.t);
  });

  it("v1 with a bad shape is a schema error", () => {
    expect(migrate({ version: 1, state: {} })).toMatchObject({ ok: false, error: { reason: "schema" } });
  });

  it("round-trips a log entry that carries a variant", () => {
    const state = evolvedState();
    state.log.push({ t: 2, message: "msg-rescue-strip", variant: 3 });
    const result = parse(serialize(state, 1));
    expect(result.ok && result.value.state.log.at(-1)).toEqual({ t: 2, message: "msg-rescue-strip", variant: 3 });
  });

  it("v0 with a bad shape is a schema error", () => {
    expect(migrate({ version: 0, state: {} })).toMatchObject({ ok: false, error: { reason: "schema" } });
  });

  it("leaves current saves alone and rejects unversioned data", () => {
    expect(migrate({ version: SAVE_VERSION, x: 1 })).toEqual({ ok: true, value: { version: SAVE_VERSION, x: 1 } });
    expect(migrate("nope")).toMatchObject({ ok: false });
  });
});

describe("prestige", () => {
  it("round-trips, separate from the game state", () => {
    const prestige = createPrestige();
    prestige.folds = 4;
    prestige.perks["f-hands"] = 2;
    prestige.runs = 3;
    const result = parsePrestige(serializePrestige(prestige));
    expect(result).toEqual({ ok: true, value: prestige });
  });

  it("rejects garbage, bad perks and future versions", () => {
    expect(parsePrestige("nope")).toMatchObject({ ok: false, error: { reason: "malformed" } });
    expect(parsePrestige("{}")).toMatchObject({ ok: false, error: { reason: "schema" } });
    const raw = setJsonPath(serializePrestige(createPrestige()), ["perks", "f-hands"], -1);
    expect(parsePrestige(raw)).toMatchObject({ ok: false, error: { reason: "schema" } });
    const future = setJsonPath(serializePrestige(createPrestige()), ["version"], 99);
    expect(parsePrestige(future)).toMatchObject({ ok: false, error: { reason: "future" } });
  });
});
