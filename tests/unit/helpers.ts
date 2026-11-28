import { createRng } from "../../src/engine/rng";
import type { EngineCtx, EngineEvent, GameState } from "../../src/engine/state";
import { createInitialState, createPrestige } from "../../src/engine/state";

export type TestEngine = { readonly state: GameState; readonly ctx: EngineCtx; readonly events: EngineEvent[] };

export function makeEngine(seed = 1, prestige = createPrestige()): TestEngine {
  const state = createInitialState(seed, prestige);
  const events: EngineEvent[] = [];
  const ctx: EngineCtx = { rng: createRng(state.rngState), emit: (e) => events.push(e) };
  return { state, ctx, events };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Sets a nested value in JSON text (deleting it when `value` is undefined) and returns the new JSON text. */
export function setJsonPath(text: string, path: readonly string[], value: unknown): string {
  const root: unknown = JSON.parse(text);
  let node: unknown = root;
  for (const key of path.slice(0, -1)) node = isRecord(node) ? node[key] : undefined;
  const last = path.at(-1);
  if (!isRecord(node) || last === undefined) throw new Error(`bad path ${path.join(".")}`);
  if (value === undefined) delete node[last];
  else node[last] = value;
  return JSON.stringify(root);
}
