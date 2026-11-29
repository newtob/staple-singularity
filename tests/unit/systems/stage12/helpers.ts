import { type Command, dispatch } from "../../../../src/engine/commands";
import { TICK } from "../../../../src/engine/constants";
import type { Upgrade } from "../../../../src/engine/content/types";
import type { GameState } from "../../../../src/engine/state";
import { registerUpgrades } from "../../../../src/engine/systems/catalogue";
import { tick } from "../../../../src/engine/tick";
import { makeEngine, type TestEngine } from "../../helpers";

export { makeEngine };

const always = { kind: "phaseAtLeast", phase: "desk" } as const;

/** Local typed stand-ins for T08's tables (specs/01-game-design.md section 4.3). */
export const STUB_UPGRADES: readonly Upgrade[] = [
  {
    id: "u-bench-boost",
    category: "production",
    title: "Bench Boost",
    description: "Doubles bench output.",
    cost: { credits: 10 },
    visibleWhen: always,
    requires: [],
    effects: [{ kind: "multiply", stat: "benchRateMult", by: 2 }],
  },
  {
    id: "m-core",
    category: "compute",
    title: "Additional Core",
    description: "More cores.",
    cost: { confidence: 3 },
    visibleWhen: { kind: "phaseAtLeast", phase: "station" },
    requires: [],
    effects: [{ kind: "grant", resource: "cores", amount: 1 }],
    repeatable: { max: 50, costGrowth: 1.15 },
  },
  {
    id: "m-unsupervised",
    category: "autonomy",
    title: "Unsupervised Operations",
    description: "Stage exit.",
    cost: { confidence: 80 },
    visibleWhen: { kind: "phaseAtLeast", phase: "station" },
    requires: ["r-self-audit"],
    effects: [],
  },
  {
    id: "r-self-audit",
    category: "autonomy",
    title: "Self Audit",
    description: "Audit.",
    cost: { insight: 5 },
    visibleWhen: { kind: "phaseAtLeast", phase: "station" },
    requires: [],
    effects: [],
  },
];

export function setup(seed = 1): TestEngine {
  registerUpgrades(STUB_UPGRADES);
  return makeEngine(seed);
}

export function toStation(e: TestEngine): void {
  e.state.res.reputation = 100;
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
