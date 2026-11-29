/**
 * Runs the headless engine on a fixture to learn what the browser must show. The engine is seeded and deterministic,
 * so a forecast or a quarterly review resolves the same way in the page as it does here.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type Command, dispatch } from "../../src/engine/commands";
import { TICK } from "../../src/engine/constants";
import { createRng } from "../../src/engine/rng";
import { importSave } from "../../src/engine/save/serialize";
import { createPrestige, type EngineCtx, type GameState } from "../../src/engine/state";
import { tick } from "../../src/engine/tick";
import type { FixtureName } from "./game";

type Engine = { readonly state: GameState; readonly ctx: EngineCtx };

function load(name: FixtureName): Engine {
  const text = readFileSync(fileURLToPath(new URL(`../fixtures/${name}.ss1`, import.meta.url)), "utf8");
  const parsed = importSave(text);
  if (!parsed.ok) {
    throw new Error(`fixture ${name}: ${parsed.error.reason}`);
  }
  const { state } = parsed.value;
  return { state, ctx: { rng: createRng(state.rngState), emit: () => undefined, prestige: createPrestige() } };
}

function run(engine: Engine, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / TICK); i++) {
    tick(engine.state, TICK, engine.ctx);
  }
}

export type ForecastOutcome = {
  readonly bucket: number;
  readonly isHit: boolean;
  /** Insight once the round has resolved. */
  readonly insight: number;
};

/** Commits `cycles` to each bucket of the open round and runs it to its close. */
export function forecastOutcomes(name: FixtureName, cycles: number): readonly ForecastOutcome[] {
  const outcomes: ForecastOutcome[] = [];
  for (const bucket of [0, 1, 2, 3]) {
    const engine = load(name);
    const startInsight = engine.state.res.insight;
    const command: Command = { kind: "commitForecast", bucket, cycles };
    if (!dispatch(engine.state, command, engine.ctx).ok) {
      throw new Error(`could not commit to bucket ${bucket} on ${name}`);
    }
    const closesAt = engine.state.station.forecast.closesAt;
    if (closesAt === undefined) {
      throw new Error(`${name} has no open forecast round`);
    }
    run(engine, closesAt - engine.state.t + 0.5);
    outcomes.push({ bucket, isHit: engine.state.res.insight > startInsight, insight: engine.state.res.insight });
  }
  return outcomes;
}

/** Board confidence after `seconds` of play from the fixture. */
export function confidenceAfter(
  name: FixtureName,
  seconds: number,
): { readonly before: number; readonly after: number } {
  const engine = load(name);
  const before = engine.state.res.confidence;
  run(engine, seconds);
  return { before, after: engine.state.res.confidence };
}
