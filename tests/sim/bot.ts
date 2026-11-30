/**
 * Simulation bot: a deterministic "competent, not optimal" policy over `dispatch` (specs/08-testing.md §3).
 *
 * The spec policy is followed as written. Where it is silent, these gap rules apply (all recorded here and in the
 * T11 report):
 *
 * Stage 1 and 2
 * - Credit-only upgrades are bought in cost order with 20 % headroom (all upgrades, cost order, from stage 2).
 * - Strip: a lot is bought when the stock is below `max(5 lots, 60 s of press output)` and the price is under 1.05x
 *   the 5-minute average, or (emergency) when the stock is below `max(200, 10 s of press output)`.
 * - Price: the 60th percentile of open ceilings, clamped to `PRICE_CAP`. With the book empty for 20 s the price
 *   resets to `PRICE_RESET`, because the percentile rule alone ratchets the price up until nothing spawns.
 * - Presses: only the best value-for-credits press is considered (the bot waits for it rather than buying a
 *   worse one), and none are bought while a minute of output sits unsold.
 * - While saving for a press, only purchases costing up to `SAVING_SPEND_SHARE` of its cost go ahead.
 * - Forecast: 50 % of cycles to the AR(1)-likely bucket (the engine's own `autoBucket`, which uses only visible
 *   data). Once the Automatic Forecaster is owned the engine commits first.
 *
 * Stage 3 and 4
 * - Upgrades: shielding research first, then everything else in cost order. Staple costs are only paid while they
 *   are at most `UPGRADE_STAPLE_SHARE` of the staples on hand, and insight is held back for Binding Theory.
 * - Survey craft: `SURVEY_TARGET` of them while any sector is hidden.
 * - Power: collectors keep mean supply at 1.1x demand; cells hold 60 s of the wave-trough deficit.
 * - Stage 4: building continues only with staples above the next binding's staple cost. Bindings pick the adjacent
 *   region with the shortest edge, whenever coherence and staples allow.
 * - Ending: Close the Loop.
 */
import { type Command, dispatch } from "../../src/engine/commands";
import {
  AI_AGENT_COST,
  BELT_STRUCTURES,
  CAMPAIGN_BASE_COST,
  CAMPAIGN_COST_GROWTH,
  CELL_CAPACITY,
  POWER_WAVE_AMPLITUDE,
  POWER_WAVE_BASE,
  REP_GATE,
  SUPPLIER_COSTS,
  TICK,
} from "../../src/engine/constants";
import { canAfford, isOwnedOut, isUnlocked, upgradeCost } from "../../src/engine/content/interpret";
import type { BeltStructureId, MilestoneId, Phase, UpgradeId } from "../../src/engine/content/types";
import { ALL_UPGRADES, UPGRADE_BY_ID } from "../../src/engine/content/upgrades";
import { createRng } from "../../src/engine/rng";
import {
  createInitialState,
  createPrestige,
  type EngineCtx,
  type GameState,
  type Prestige,
} from "../../src/engine/state";
import { structureCost } from "../../src/engine/systems/belt";
import { bindCost, isAllBound } from "../../src/engine/systems/cosmos";
import { autoBucket } from "../../src/engine/systems/forecast";
import { stripLot, stripPrice } from "../../src/engine/systems/market";
import { pressCost, pressRate } from "../../src/engine/systems/production";
import { tick } from "../../src/engine/tick";

export type Bot = {
  readonly state: GameState;
  readonly ctx: EngineCtx;
  readonly prestige: Prestige;
  /** Ticks run so far. */
  ticks: number;
  /** Strip price samples, one per decision pass (1 s), newest last (at most 300). */
  readonly stripSamples: number[];
  /** Game second at which the order book was last non-empty. */
  lastBookAt: number;
  /** Game second each phase was entered. */
  readonly phaseAt: Partial<Record<Phase, number>>;
  /** Game second each milestone fired. */
  readonly milestoneAt: Partial<Record<MilestoneId, number>>;
  /** Game second the Last Fastening was reached, if it has been. */
  lastFasteningAt: number | undefined;
  /** Totals captured just before the ending resets the run. */
  finalStaplesTotal: number;
  /** Whether the ending has been chosen (the run is over). */
  isFinished: boolean;
  /** Refused-command counters (`kind:reason`), for debugging the policy. */
  readonly refused: Record<string, number>;
};

export const PRICE_RESET = 0.06;
export const PRICE_CAP = 0.09;
export const SURVEY_TARGET = 4;
const UPGRADE_STAPLE_SHARE = 0.2;
const STOCK_SECONDS = 60;
const SAVING_SPEND_SHARE = 0.25;
const RATIO = { rig: 8, driver: 3, foundry: 1 } as const;
const SHIELDING_ORDER: readonly UpgradeId[] = ["u-micrometeor-mesh", "u-deflector-array", "u-hull-lattice"];
/** Confidence spend order (specs/08-testing.md §3), then save for the exit mandate. */
const MANDATE_ORDER: readonly UpgradeId[] = ["m-core", "m-cache", "m-core", "m-delegated-purchasing", "m-procurement"];

export function createBot(seed: number, prestige: Prestige = createPrestige()): Bot {
  const state = createInitialState(seed, prestige);
  const phaseAt: Partial<Record<Phase, number>> = { desk: 0 };
  const milestoneAt: Partial<Record<MilestoneId, number>> = {};
  const ctx: EngineCtx = {
    rng: createRng(state.rngState),
    emit: (e) => {
      if (e.kind === "phase") phaseAt[e.to] = state.t;
      if (e.kind === "milestone") milestoneAt[e.id] = state.t;
    },
    prestige,
  };
  return {
    state,
    ctx,
    prestige,
    ticks: 0,
    stripSamples: [],
    lastBookAt: 0,
    phaseAt,
    milestoneAt,
    lastFasteningAt: undefined,
    finalStaplesTotal: 0,
    isFinished: false,
    refused: {},
  };
}

function send(bot: Bot, cmd: Command): boolean {
  const result = dispatch(bot.state, cmd, bot.ctx);
  if (!result.ok) {
    const key = `${cmd.kind}:${result.error.reason}`;
    bot.refused[key] = (bot.refused[key] ?? 0) + 1;
  }
  return result.ok;
}

// ---------------------------------------------------------------- stage 1 and 2: desk and station

function fillOrders(bot: Bot): void {
  const { state } = bot;
  const byDeadline = [...state.desk.orders].sort((a, b) => a.deadlineAt - b.deadlineAt);
  for (const order of byDeadline) {
    if (state.res.staples >= order.qty) send(bot, { kind: "fillOrder", orderId: order.id });
  }
}

function setPrice(bot: Bot): void {
  const { state } = bot;
  const { orders } = state.desk;
  if (orders.length > 0) bot.lastBookAt = state.t;
  if (orders.length === 0) {
    if (state.t - bot.lastBookAt >= 20 && state.desk.price !== PRICE_RESET) {
      send(bot, { kind: "setPrice", price: PRICE_RESET });
      bot.lastBookAt = state.t;
    }
    return;
  }
  const sorted = orders.map((o) => o.ceiling).sort((a, b) => a - b);
  const target = sorted[Math.floor(0.6 * (sorted.length - 1))] ?? state.desk.price;
  const price = Math.min(PRICE_CAP, Math.max(0.03, Math.floor(target * 10000) / 10000));
  if (price !== state.desk.price) send(bot, { kind: "setPrice", price });
}

function buyStrip(bot: Bot): void {
  const { state } = bot;
  const price = stripPrice(state);
  const samples = bot.stripSamples;
  samples.push(price);
  if (samples.length > 300) samples.shift();
  const average = samples.reduce((a, b) => a + b, 0) / samples.length;
  const lot = stripLot(state);
  const rate = pressRate(state);
  const stock = state.res.strip;
  const emergency = Math.max(200, 10 * rate);
  const target = Math.max(5 * lot, 60 * rate);
  let lots = 0;
  if (stock < emergency) lots = Math.max(1, Math.ceil((target - stock) / lot));
  else if (price < 1.05 * average && stock < target) lots = Math.max(1, Math.floor((target - stock) / lot));
  if (lots === 0) return;
  lots = Math.min(lots, Math.floor(state.res.credits / price));
  if (lots >= 1) send(bot, { kind: "buyStrip", lots });
}

function totalCost(cost: Readonly<Partial<Record<string, number>>>): number {
  return Object.values(cost).reduce<number>((a, b) => a + (b ?? 0), 0);
}

/** Unlocked, unowned, non-mandate upgrades, cheapest first. */
function availableUpgrades(state: GameState): typeof ALL_UPGRADES {
  return ALL_UPGRADES.filter((u) => !u.id.startsWith("m-") && !isOwnedOut(u, state) && isUnlocked(u, state)).sort(
    (a, b) => totalCost(upgradeCost(a, state.owned[a.id] ?? 0)) - totalCost(upgradeCost(b, state.owned[b.id] ?? 0)),
  );
}

type UpgradeOptions = {
  readonly headroom: number;
  readonly creditsOnly: boolean;
  readonly maxCredits?: number;
  readonly insightReserve?: number;
};

function buyUpgrades(bot: Bot, options: UpgradeOptions): void {
  const { state } = bot;
  for (const upgrade of availableUpgrades(state)) {
    const cost = upgradeCost(upgrade, state.owned[upgrade.id] ?? 0);
    if (options.creditsOnly && Object.keys(cost).some((k) => k !== "credits")) continue;
    const credits = cost.credits ?? 0;
    if (credits > (options.maxCredits ?? Number.POSITIVE_INFINITY)) continue;
    if (state.res.credits < credits * options.headroom) continue;
    const staples = cost.staples ?? 0;
    if (staples > 0 && staples > UPGRADE_STAPLE_SHARE * state.res.staples) continue;
    const insight = cost.insight ?? 0;
    const isExit = upgrade.id === "r-binding-theory";
    if (insight > 0 && !isExit && state.res.insight - insight < (options.insightReserve ?? 0)) continue;
    if (!canAfford(cost, state)) continue;
    send(bot, { kind: "buyUpgrade", id: upgrade.id });
  }
}

/** Buys presses; returns the cost of the press being saved for when the best one is not yet affordable. */
function buyPresses(bot: Bot): number | undefined {
  const { state } = bot;
  const rate = pressRate(state);
  if (rate > 0 && state.res.staples >= STOCK_SECONDS * rate) return undefined;
  for (let i = 0; i < 20; i++) {
    const candidates: { press: "bench" | "line"; score: number; cost: number }[] = [];
    if (state.milestones["ms-first-credit"] !== undefined) {
      const cost = pressCost(state, "bench");
      candidates.push({ press: "bench", cost, score: state.stats.benchRateMult / cost });
    }
    if (state.features["line-press"] === true) {
      const cost = pressCost(state, "line");
      candidates.push({ press: "line", cost, score: (40 * state.stats.lineRateMult) / cost });
    }
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];
    if (best === undefined) return undefined;
    if (state.res.credits < 1.2 * best.cost) return best.cost;
    if (!send(bot, { kind: "buyPress", press: best.press })) return undefined;
  }
  return undefined;
}

function runForecast(bot: Bot): void {
  const { state } = bot;
  const f = state.station.forecast;
  if (f.closesAt === undefined || f.pick !== undefined) return;
  const cycles = Math.floor(state.res.cycles * 0.5);
  if (cycles < 100) return;
  send(bot, { kind: "commitForecast", bucket: autoBucket(f.series), cycles });
}

function spendConfidence(bot: Bot): void {
  const { state } = bot;
  const wanted: Record<string, number> = {};
  for (const id of MANDATE_ORDER) {
    wanted[id] = (wanted[id] ?? 0) + 1;
    if ((state.owned[id] ?? 0) >= wanted[id]) continue;
    send(bot, { kind: "buyMandate", id });
    return;
  }
  send(bot, { kind: "buyMandate", id: "m-unsupervised" });
}

function acquireSuppliers(bot: Bot): void {
  const { state } = bot;
  if (state.features["supply-chain"] !== true) return;
  for (const [index, cost] of SUPPLIER_COSTS.entries()) {
    if (state.station.suppliers[index] === true) continue;
    if (state.res.credits >= 3 * cost) send(bot, { kind: "acquireSupplier", index });
    return;
  }
}

function deskDecisions(bot: Bot): void {
  const { state } = bot;
  // The AI Agent ends stage 1: buy it the moment the reputation gate is open and it is affordable.
  if (state.phase === "desk" && state.res.reputation >= REP_GATE && state.res.credits >= AI_AGENT_COST) {
    if (send(bot, { kind: "buyAiAgent" })) return;
  }
  setPrice(bot);
  buyStrip(bot);
  const saving = buyPresses(bot);
  const campaignCost = CAMPAIGN_BASE_COST * CAMPAIGN_COST_GROWTH ** (state.desk.campaignLevel - 1);
  const cap = saving === undefined ? Number.POSITIVE_INFINITY : SAVING_SPEND_SHARE * saving;
  if (state.res.credits >= 2 * campaignCost && campaignCost <= cap) send(bot, { kind: "buyCampaign" });
  buyUpgrades(bot, { headroom: 1.2, creditsOnly: state.phase === "desk", maxCredits: cap });
  if (state.phase === "station") {
    acquireSuppliers(bot);
    spendConfidence(bot);
  }
}

// ---------------------------------------------------------------- stage 3 and 4: belt and beyond

function maxAffordable(structure: BeltStructureId, owned: number, budget: number, cap: number): number {
  if (structureCost(structure, owned, 1) > budget) return 0;
  let lo = 1;
  let hi = cap;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (structureCost(structure, owned, mid) <= budget) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function powerDemand(state: GameState): number {
  const { counts } = state.belt;
  let total = 0;
  for (const id of ["rig", "driver", "foundry"] as const) total += counts[id] * BELT_STRUCTURES[id].power;
  return total;
}

/** Builds up to `qty` (one when bulk building is locked), within `budget`. Returns the staples spent. */
function tryBuild(bot: Bot, structure: BeltStructureId, qty: number, budget: number): number {
  const { state } = bot;
  if (qty < 1) return 0;
  const owned = state.belt.counts[structure];
  const isBulk = state.features["bulk-build"] === true;
  const n = isBulk
    ? maxAffordable(structure, owned, budget, Math.min(qty, 1000))
    : structureCost(structure, owned, 1) <= budget
      ? 1
      : 0;
  if (n < 1) return 0;
  const before = state.res.staples;
  send(bot, { kind: "build", structure, qty: n });
  return before - state.res.staples;
}

function buildBelt(bot: Bot, budgetStaples: number): void {
  const { state } = bot;
  const { counts, sectors } = state.belt;
  let budget = budgetStaples;
  const spend = (structure: BeltStructureId, qty: number): void => {
    budget -= tryBuild(bot, structure, qty, budget);
  };

  // Gap rule: a lost driver or rig stops all mining, so rebuilding one comes before everything else.
  for (const id of ["driver", "rig"] as const) if (counts[id] === 0) spend(id, 1);

  // Power next: collectors for 1.1x mean supply, cells for the wave trough.
  const wantCollectors = Math.ceil((1.1 * powerDemand(state)) / (POWER_WAVE_BASE * state.stats.collectorOutput));
  if (counts.collector < wantCollectors) spend("collector", wantCollectors - counts.collector);
  if (state.features["belt-cells"] === true) {
    const trough = (POWER_WAVE_BASE - POWER_WAVE_AMPLITUDE) * state.stats.collectorOutput * counts.collector;
    const wantCells = Math.ceil((Math.max(0, powerDemand(state) - trough) * 60) / CELL_CAPACITY);
    if (counts.cell < wantCells) spend("cell", wantCells - counts.cell);
  }

  if (sectors.some((s) => !s.surveyed) && counts.survey < SURVEY_TARGET) spend("survey", SURVEY_TARGET - counts.survey);

  // Keep rigs : drivers : foundries at 8 : 3 : 1, topping up whichever lags most.
  for (let i = 0; i < 40 && budget > 0; i++) {
    const unit = Math.min(counts.rig / RATIO.rig, counts.driver / RATIO.driver, counts.foundry / RATIO.foundry);
    let hasProgressed = false;
    for (const id of ["foundry", "driver", "rig"] as const) {
      const deficit = Math.ceil((unit + 1) * RATIO[id]) - counts[id];
      const spent = tryBuild(bot, id, state.features["bulk-build"] === true ? deficit : 1, budget);
      if (spent > 0) {
        budget -= spent;
        hasProgressed = true;
      }
    }
    if (!hasProgressed) break;
  }
}

function nextBindStaples(state: GameState): number {
  let best = Number.POSITIVE_INFINITY;
  for (const region of state.cosmos.regions) {
    const cost = bindCost(state, region.id);
    if (cost !== undefined && cost.staples < best) best = cost.staples;
  }
  return Number.isFinite(best) ? best : 0;
}

function beltDecisions(bot: Bot): void {
  const { state } = bot;
  for (const id of SHIELDING_ORDER) {
    if ((state.owned[id] ?? 0) > 0) continue;
    const upgrade = UPGRADE_BY_ID.get(id);
    if (upgrade !== undefined && isUnlocked(upgrade, state) && canAfford(upgrade.cost, state)) {
      send(bot, { kind: "buyUpgrade", id });
    }
    break;
  }
  const theory = UPGRADE_BY_ID.get("r-binding-theory");
  const isTheoryOwned = (state.owned["r-binding-theory"] ?? 0) > 0;
  const insightReserve = isTheoryOwned || theory === undefined ? 0 : (theory.cost.insight ?? 0);
  buyUpgrades(bot, { headroom: 1, creditsOnly: false, insightReserve });
  const budget = state.phase === "beyond" ? Math.max(0, state.res.staples - nextBindStaples(state)) : state.res.staples;
  buildBelt(bot, budget);
}

function bindDecisions(bot: Bot): void {
  const { state } = bot;
  for (let i = 0; i < 10; i++) {
    let best: { region: number; edge: number } | undefined;
    for (const region of state.cosmos.regions) {
      const cost = bindCost(state, region.id);
      if (cost === undefined) continue;
      if (state.res.coherence < cost.coherence || state.res.staples < cost.staples) continue;
      if (best === undefined || cost.edgeLength < best.edge) best = { region: region.id, edge: cost.edgeLength };
    }
    if (best === undefined || !send(bot, { kind: "bindRegion", region: best.region })) return;
  }
}

// ---------------------------------------------------------------- driver

/** Runs one bot decision pass, then one engine tick. The Last Fastening ends the run before the reset. */
export function stepBot(bot: Bot): void {
  const { state } = bot;
  const n = bot.ticks;
  if (!bot.isFinished) {
    if (state.phase === "desk" || state.phase === "station") {
      fillOrders(bot);
      if (state.phase === "desk" && state.desk.bench === 0 && n % 2 === 0) send(bot, { kind: "press" });
      if (state.phase === "station") runForecast(bot);
      if (n % 10 === 0) deskDecisions(bot);
    } else if (state.phase === "belt" || state.phase === "beyond") {
      runForecast(bot);
      if (n % 10 === 0) {
        beltDecisions(bot);
        if (state.phase === "beyond") bindDecisions(bot);
      }
      if (state.phase === "beyond" && isAllBound(state)) {
        bot.lastFasteningAt = state.t;
        bot.finalStaplesTotal = state.res.staplesTotal;
        bot.isFinished = true;
      }
    }
  }
  tick(state, TICK, bot.ctx);
  bot.ticks += 1;
}

/** The ending policy: Close the Loop. Returns the Folds awarded, or undefined when the choice was refused. */
export function closeTheLoop(bot: Bot): number | undefined {
  const before = bot.prestige.folds;
  return send(bot, { kind: "chooseEnding", choice: "loop" }) ? bot.prestige.folds - before : undefined;
}
