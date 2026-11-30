import { describe, expect, it, vi } from "vitest";
import { messagePool, messageText } from "../../src/engine/content/message-text";
import { MESSAGES } from "../../src/engine/content/messages";
import { STREAM_NAMES, seedStreams } from "../../src/engine/rng";
import { appendLog, createInitialState, createPrestige } from "../../src/engine/state";
import { makeEngine } from "./helpers";
import { reasonOf, send } from "./systems/stage12/helpers";

// Give two real messages a pool so the variant machinery has something to draw from.
vi.mock("../../src/engine/content/messages", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../src/engine/content/messages")>();
  return {
    ...original,
    MESSAGES: original.MESSAGES.map((m) =>
      m.id === "msg-rescue-strip" || m.id === "msg-glitch-advisory"
        ? { ...m, variants: [`${m.text} (b)`, `${m.text} (c)`, `${m.text} (d)`, `${m.text} (e)`] }
        : m,
    ),
  };
});

function draw(seed: number, count: number): (number | undefined)[] {
  const e = makeEngine(seed);
  for (let i = 0; i < count; i++) appendLog(e.state, e.ctx, "msg-rescue-strip");
  return e.state.log.map((entry) => entry.variant);
}

describe("message variants", () => {
  it("the pool is the text followed by the variants", () => {
    expect(messagePool("msg-rescue-strip")).toHaveLength(5);
    expect(messagePool("msg-rescue-strip")[0]).toBe("Steel strip sweeping producing results");
    expect(messagePool("msg-ms-thousand")).toHaveLength(1);
  });

  it("messageText renders pool[variant] and falls back to variant 0", () => {
    const pool = messagePool("msg-rescue-strip");
    expect(messageText("msg-rescue-strip")).toBe(pool[0]);
    expect(messageText("msg-rescue-strip", 3)).toBe(pool[3]);
    expect(messageText("msg-rescue-strip", 99)).toBe(pool[0]);
  });

  it("draws are deterministic for a seed and stored on the log entry", () => {
    const a = draw(5, 40);
    expect(a).toEqual(draw(5, 40));
    expect(a).not.toEqual(draw(6, 40));
    expect(a.every((v) => v !== undefined && Number.isInteger(v) && v >= 0 && v < 5)).toBe(true);
    expect(new Set(a).size).toBeGreaterThan(1);
  });

  it("emits the variant on the log event too", () => {
    const e = makeEngine(5);
    appendLog(e.state, e.ctx, "msg-rescue-strip");
    expect(e.events).toEqual([{ kind: "log", message: "msg-rescue-strip", variant: e.state.log[0]?.variant }]);
  });

  it("a single-entry pool draws nothing and stores no variant", () => {
    const e = makeEngine(5);
    const before = e.state.rngState.messages;
    appendLog(e.state, e.ctx, "msg-ms-thousand");
    expect(e.state.rngState.messages).toBe(before);
    expect(e.state.log[0]).not.toHaveProperty("variant");
  });

  it("the messages stream is the last one and leaves every other stream's seed alone", () => {
    expect(STREAM_NAMES.at(-1)).toBe("messages");
    const state = createInitialState(5, createPrestige());
    const e = makeEngine(5);
    const seeded = seedStreams(5);
    for (let i = 0; i < 25; i++) appendLog(e.state, e.ctx, "msg-rescue-strip");
    for (const name of STREAM_NAMES) {
      if (name === "messages") expect(e.state.rngState[name]).not.toBe(seeded[name]);
      else expect(e.state.rngState[name]).toBe(state.rngState[name]);
    }
  });

  it("noteGlitch logs msg-glitch-advisory with a stored variant", () => {
    const e = makeEngine();
    e.state.phase = "station";
    expect(send(e, { kind: "noteGlitch" }).ok).toBe(true);
    const entry = e.state.log.at(-1);
    expect(entry?.message).toBe("msg-glitch-advisory");
    expect(entry?.variant).toBeGreaterThanOrEqual(0);
    expect(entry?.variant).toBeLessThan(5);
    e.state.phase = "beyond";
    expect(reasonOf(send(e, { kind: "noteGlitch" }))).toBe("locked");
  });
});

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? "").sort();
}

describe("variant placeholders", () => {
  it("every variant uses exactly the placeholders of its message text", () => {
    for (const m of MESSAGES) {
      for (const variant of m.variants ?? []) expect(placeholders(variant), m.id).toEqual(placeholders(m.text));
    }
  });

  it("the placeholder extractor sees a mismatch", () => {
    expect(placeholders("a {x} {y}")).not.toEqual(placeholders("a {x}"));
  });
});
