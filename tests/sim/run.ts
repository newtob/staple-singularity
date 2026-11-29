import { MILESTONE_IDS, type MilestoneId, type Phase } from "../../src/engine/content/types";
import type { GameState } from "../../src/engine/state";
import { type Bot, closeTheLoop, createBot, stepBot } from "./bot";

export type Stage = "desk" | "station" | "belt" | "beyond";
export const STAGES: readonly Stage[] = ["desk", "station", "belt", "beyond"];

/** Pacing targets in game minutes (specs/01-game-design.md §9). */
export const PACING: Readonly<Record<Stage, { readonly min: number; readonly max: number }>> = {
  desk: { min: 10, max: 20 },
  station: { min: 30, max: 60 },
  belt: { min: 45, max: 75 },
  beyond: { min: 45, max: 90 },
};

/** The run must end within this much game time, or the guard fails it. */
export const MAX_GAME_SECONDS = 8 * 3600;
/** No progress metric may stand still for this long. */
export const SOFTLOCK_SECONDS = 10 * 60;

export type SimResult = {
  readonly seed: number;
  /** Minutes of game time spent in each stage. */
  readonly stageMinutes: Readonly<Record<Stage, number>>;
  readonly totalMinutes: number;
  readonly milestoneMinutes: Readonly<Partial<Record<MilestoneId, number>>>;
  readonly staplesTotal: number;
  readonly folds: number;
  readonly wallMs: number;
  readonly refused: Readonly<Record<string, number>>;
};

export class SimError extends Error {}

function progressKey(state: GameState): string {
  const owned = Object.values(state.owned).reduce<number>((a, b) => a + (b ?? 0), 0);
  return [Math.floor(state.res.staplesTotal), state.res.reputation, owned, state.phase, state.cosmos.bound.length].join(
    "|",
  );
}

/** A readable snapshot of the state, for softlock and overrun failures. */
export function describeState(state: GameState): string {
  const r = state.res;
  const fmt = (n: number): string => (Math.abs(n) >= 1e4 ? n.toExponential(3) : n.toFixed(1));
  return [
    `phase=${state.phase} t=${(state.t / 60).toFixed(1)}min`,
    `staples=${fmt(r.staples)} total=${fmt(r.staplesTotal)} strip=${fmt(r.strip)} credits=${fmt(r.credits)}`,
    `rep=${fmt(r.reputation)} cycles=${fmt(r.cycles)} insight=${fmt(r.insight)} conf=${fmt(r.confidence)}`,
    `cores=${r.cores} cache=${r.cache} ore=${fmt(r.ore)} stored=${fmt(r.stored)}`,
    `desk=${state.desk.bench}b/${state.desk.line}l camp=${state.desk.campaignLevel} orders=${state.desk.orders.length}`,
    `belt=${JSON.stringify(state.belt.counts)} bound=${state.cosmos.bound.length} coh=${fmt(r.coherence)} ent=${fmt(r.entropy)}`,
    `owned=${Object.keys(state.owned).length}`,
  ].join("; ");
}

/** Stage durations in minutes from phase entry times; `end` is when the Last Fastening was reached. */
export function stageMinutes(phaseAt: Partial<Record<Phase, number>>, end: number): Record<Stage, number> {
  const at = (phase: Phase, fallback: number): number => phaseAt[phase] ?? fallback;
  const station = at("station", end);
  const belt = at("belt", end);
  const beyond = at("beyond", end);
  return {
    desk: station / 60,
    station: (belt - station) / 60,
    belt: (beyond - belt) / 60,
    beyond: (end - beyond) / 60,
  };
}

/** Runs the bot until the Last Fastening, with the softlock guard on. The bot is left at the Last Fastening. */
export function playToLastFastening(seed: number, onTick?: (bot: Bot) => void): Bot {
  const bot = createBot(seed);
  const { state } = bot;
  let lastKey = progressKey(state);
  let lastMoveAt = 0;
  while (!bot.isFinished) {
    stepBot(bot);
    onTick?.(bot);
    if (bot.ticks % 100 === 0) {
      const key = progressKey(state);
      if (key !== lastKey) {
        lastKey = key;
        lastMoveAt = state.t;
      } else if (state.t - lastMoveAt >= SOFTLOCK_SECONDS) {
        throw new SimError(`softlock (seed ${seed}): no progress in 10 game minutes. ${describeState(state)}`);
      }
    }
    if (state.t > MAX_GAME_SECONDS) {
      throw new SimError(`run did not end (seed ${seed}) within 8 game hours. ${describeState(state)}`);
    }
  }
  return bot;
}

/** Plays a whole run for `seed` and picks Close the Loop. */
export function runSeed(seed: number): SimResult {
  const started = performance.now();
  const bot = playToLastFastening(seed);
  const end = bot.lastFasteningAt ?? bot.state.t;
  const folds = closeTheLoop(bot) ?? 0;
  const milestoneMinutes: Partial<Record<MilestoneId, number>> = {};
  for (const id of MILESTONE_IDS) {
    const t = bot.milestoneAt[id];
    if (t !== undefined) milestoneMinutes[id] = t / 60;
  }
  return {
    seed,
    stageMinutes: stageMinutes(bot.phaseAt, end),
    totalMinutes: end / 60,
    milestoneMinutes,
    staplesTotal: bot.finalStaplesTotal,
    folds,
    wallMs: Math.round(performance.now() - started),
    refused: bot.refused,
  };
}
