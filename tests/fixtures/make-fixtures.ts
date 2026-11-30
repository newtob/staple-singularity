/**
 * Writes the Playwright save fixtures to `e2e/fixtures/*.ss1` (`just fixtures`).
 *
 * The balance bot plays seed 7 and the save is captured at the start of each phase (specs/08-testing.md §3), then
 * the near-gate variants are derived from those captures. Output is deterministic: the engine is seeded and
 * `savedAt` is a fixed instant far in the future (2100-01-01), so the loader never runs an offline catch-up.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { AI_AGENT_COST, BELT_GATE_STAPLES, BIND_STAPLES } from "../../src/engine/constants";
import { canAfford, isUnlocked } from "../../src/engine/content/interpret";
import { UPGRADE_BY_ID } from "../../src/engine/content/upgrades";
import { exportSave } from "../../src/engine/save/serialize";
import { cloneState, type GameState } from "../../src/engine/state";
import { coherenceCap } from "../../src/engine/systems/cosmos";
import type { Bot } from "../sim/bot";
import { playToLastFastening } from "../sim/run";

export const FIXTURE_SEED = 7;
/** 2100-01-01T00:00:00Z. A saved-at in the future means "no time away", whatever the wall clock says. */
export const SAVED_AT = 4_102_444_800_000;

type Name = "desk" | "station" | "station-quarter-end" | "belt" | "belt-pre-binding" | "beyond" | "last-fastening";

/** True on the first tick the capture rule matches, once per name. */
function isReadyFor(name: Name, bot: Bot): boolean {
  const { state } = bot;
  const f = state.station.forecast;
  switch (name) {
    case "desk":
      return state.phase === "desk" && state.desk.bench >= 1 && state.desk.orders.length > 0;
    case "station":
      // A forecast round that is open with time left, and cycles to commit.
      return (
        state.phase === "station" &&
        f.closesAt !== undefined &&
        f.pick === undefined &&
        f.closesAt - state.t >= 20 &&
        state.res.cycles >= 300
      );
    case "station-quarter-end": {
      // Two seconds before a quarter that is already a hit, so the review outcome is certain.
      const q = state.station.quarter;
      return state.phase === "station" && state.t >= q.endsAt - 2 && state.t < q.endsAt - 1.8 && q.revenue >= q.target;
    }
    case "belt":
      return state.phase === "belt";
    case "belt-pre-binding": {
      const theory = UPGRADE_BY_ID.get("r-binding-theory");
      return (
        state.phase === "belt" &&
        theory !== undefined &&
        (state.owned["r-binding-theory"] ?? 0) === 0 &&
        isUnlocked(theory, state) &&
        canAfford(theory.cost, state)
      );
    }
    case "beyond":
      return state.phase === "beyond";
    case "last-fastening":
      return bot.isFinished;
  }
}

const NAMES: readonly Name[] = [
  "desk",
  "station",
  "station-quarter-end",
  "belt",
  "belt-pre-binding",
  "beyond",
  "last-fastening",
];

type Run = { readonly [K in Name]: GameState };

export function captureRun(): Run {
  const found = new Map<Name, GameState>();
  playToLastFastening(FIXTURE_SEED, (bot) => {
    for (const name of NAMES) {
      if (!found.has(name) && isReadyFor(name, bot)) found.set(name, cloneState(bot.state));
    }
  });
  const need = (name: Name): GameState => {
    const state = found.get(name);
    if (state === undefined) throw new Error(`fixture "${name}" was never reached by the seed ${FIXTURE_SEED} run`);
    return state;
  };
  return {
    desk: need("desk"),
    station: need("station"),
    "station-quarter-end": need("station-quarter-end"),
    belt: need("belt"),
    "belt-pre-binding": need("belt-pre-binding"),
    beyond: need("beyond"),
    "last-fastening": need("last-fastening"),
  };
}

// ---- Derived and adjusted fixtures ----

/** The `station` fixture also carries a little confidence and insight, so the Board and Research panels have something to spend. */
function withStationSpend(state: GameState): GameState {
  const s = cloneState(state);
  s.res.confidence = Math.max(s.res.confidence, 10);
  s.res.insight = Math.max(s.res.insight, 20);
  return s;
}

/** The `belt` fixture holds enough staples and insight to build, research shielding and survey straight away. */
function withBeltStock(state: GameState): GameState {
  const s = cloneState(state);
  s.res.staples = Math.max(s.res.staples, 5e7);
  s.res.insight = Math.max(s.res.insight, 500);
  return s;
}

/** The `beyond` fixture holds full coherence and enough staples to bind an adjacent region straight away. */
function withBindStock(state: GameState): GameState {
  const s = cloneState(state);
  s.res.coherence = Math.max(s.res.coherence, coherenceCap(s));
  s.res.staples = Math.max(s.res.staples, BIND_STAPLES * 10);
  return s;
}

/** Reputation 99, 50+ credits and a fillable order: filling it opens the gate, and Buy AI Agent then starts stage 2. */
function deskRep99(desk: GameState): GameState {
  const s = cloneState(desk);
  s.res.reputation = 99;
  s.res.credits = Math.max(s.res.credits, AI_AGENT_COST);
  s.res.staples = Math.max(s.res.staples, 5000);
  const hasFillable = s.desk.orders.some((o) => o.qty <= s.res.staples);
  if (!hasFillable) {
    s.desk.orders.push({
      id: s.desk.nextOrderId++,
      customer: "office",
      qty: 50,
      ceiling: 0.12,
      placedAt: s.t,
      deadlineAt: s.t + 600,
      repValue: 2,
    });
  }
  return s;
}

/** A single order, 500 staples against a stock of 10, due to expire about 1 s after the save. Reputation 10. */
function deskOrderExpiring(desk: GameState): GameState {
  const s = cloneState(desk);
  s.res.reputation = 10;
  s.res.staples = 10;
  s.desk.nextOrderIn = 600;
  s.desk.orders = [
    {
      id: s.desk.nextOrderId++,
      customer: "office",
      qty: 500,
      ceiling: 0.12,
      placedAt: s.t - 59,
      deadlineAt: s.t + 1,
      repValue: 2,
    },
  ];
  return s;
}

export function buildFixtures(): Record<string, GameState> {
  const run = captureRun();
  return {
    desk: run.desk,
    "desk-rep99": deskRep99(run.desk),
    "desk-order-expiring": deskOrderExpiring(run.desk),
    station: withStationSpend(run.station),
    "station-quarter-end": run["station-quarter-end"],
    belt: withBeltStock(run.belt),
    "belt-pre-binding": run["belt-pre-binding"],
    beyond: withBindStock(run.beyond),
    "last-fastening": run["last-fastening"],
  };
}

function main(): void {
  const dir = fileURLToPath(new URL("../../e2e/fixtures/", import.meta.url));
  mkdirSync(dir, { recursive: true });
  for (const [name, state] of Object.entries(buildFixtures())) {
    writeFileSync(`${dir}${name}.ss1`, `${exportSave(state, SAVED_AT)}\n`);
    console.info(`wrote ${name}.ss1 (${state.phase}, t=${state.t.toFixed(1)} s)`);
  }
  console.info(`belt gate is ${BELT_GATE_STAPLES.toExponential(0)} staples`);
}

main();
