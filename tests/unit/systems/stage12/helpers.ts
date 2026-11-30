import { type Command, dispatch } from "../../../../src/engine/commands";
import { AI_AGENT_COST, TICK } from "../../../../src/engine/constants";
import type { GameState } from "../../../../src/engine/state";
import { tick } from "../../../../src/engine/tick";
import { makeEngine, type TestEngine } from "../../helpers";

export { makeEngine };

export function setup(seed = 1): TestEngine {
  return makeEngine(seed);
}

export function toStation(e: TestEngine): void {
  e.state.res.reputation = 100;
  e.state.res.credits += AI_AGENT_COST;
  dispatch(e.state, { kind: "buyAiAgent" }, e.ctx);
  tick(e.state, TICK, e.ctx);
}

export function run(e: TestEngine, seconds: number): void {
  const ticks = Math.round(seconds / TICK);
  for (let i = 0; i < ticks; i++) tick(e.state, TICK, e.ctx);
}

export function send(e: TestEngine, cmd: Command): ReturnType<typeof dispatch> {
  return dispatch(e.state, cmd, e.ctx);
}

export function reasonOf(r: ReturnType<typeof dispatch>): string | undefined {
  return r.ok ? undefined : r.error.reason;
}

export function snapshot(state: GameState): string {
  return JSON.stringify(state);
}
