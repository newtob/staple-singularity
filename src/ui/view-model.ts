/**
 * The panel view model: plain, readonly data derived from the engine state about ten times a second. Panels read
 * this and dispatch commands; they never touch `GameState`. Everything engine-shaped arrives through the adapter.
 */

import { AI_AGENT_COST } from "../engine/constants";
import {
  ALL_UPGRADES,
  attritionChance,
  BELT_STRUCTURE_IDS,
  BELT_STRUCTURES,
  BENCH_PRESS,
  type BeltStructureId,
  type BeltView,
  beltView,
  bucketCuts,
  type CosmosView,
  type Cost,
  type CostKey,
  campaignCost,
  canAfford,
  cosmosView,
  cycleCap,
  cycleRate,
  evaluate,
  FOLD_PERK_IDS,
  FOLD_PERK_TEXT,
  FOLD_PERKS,
  FORECAST_MIN_COMMIT,
  type FoldPerkId,
  foldPerkCost,
  type GameState,
  isOwnedOut,
  type ObservatoryView,
  observatoryView,
  type PanelBadges,
  type Phase,
  type Prestige,
  panelBadges,
  pressCost,
  pressRate,
  REP_GATE,
  type StageObjective,
  SUPPLIER_COSTS,
  stageObjective,
  stripLot,
  stripPrice,
  structureCost,
  UPGRADE_BY_ID,
  type Upgrade,
  type UpgradeCategory,
  type UpgradeId,
  upgradeCost,
} from "./engine-adapter";

export const BUILD_QUANTITIES = [1, 10, 100] as const;
export type BuildQuantity = (typeof BUILD_QUANTITIES)[number];

export type CostPart = { readonly key: CostKey; readonly amount: number; readonly have: number };

export type UpgradeRow = {
  readonly id: UpgradeId;
  readonly title: string;
  readonly description: string;
  readonly category: UpgradeCategory;
  readonly level: number;
  /** Highest level that can be bought (1 for one-off upgrades). */
  readonly max: number;
  readonly isOwnedOut: boolean;
  /** Visible but a prerequisite is still missing. */
  readonly missing: readonly string[];
  readonly cost: readonly CostPart[];
  readonly isAffordable: boolean;
};

export type OrderRow = {
  readonly id: number;
  readonly customer: string;
  readonly qty: number;
  readonly value: number;
  readonly secondsLeft: number;
  readonly fraction: number;
  readonly isFillable: boolean;
};

export type SupplierRow = { readonly n: number; readonly cost: number; readonly isOwned: boolean };

export type StructureRow = {
  readonly id: BeltStructureId;
  readonly count: number;
  /** MW drawn (positive) or supplied (negative) by one. */
  readonly power: number;
  readonly isLocked: boolean;
  /** Staples needed for +1, +10 and +100. */
  readonly costs: readonly [number, number, number];
};

export type PerkRow = {
  readonly id: FoldPerkId;
  readonly title: string;
  readonly description: string;
  readonly level: number;
  readonly max: number;
  readonly cost: number | undefined;
  readonly isAffordable: boolean;
};

export type History = {
  readonly strip: readonly number[];
  readonly supply: readonly number[];
  readonly demand: readonly number[];
};

export const EMPTY_HISTORY: History = { strip: [], supply: [], demand: [] };

export type PanelModel = {
  readonly phase: Phase;
  readonly t: number;
  readonly res: Readonly<GameState["res"]>;
  readonly market: {
    readonly isOpen: boolean;
    readonly price: number;
    readonly stripPrice: number;
    readonly stripLot: number;
    readonly manualPress: number;
    readonly bench: number;
    readonly line: number;
    readonly benchCost: number;
    readonly lineCost: number;
    readonly isBenchUnlocked: boolean;
    readonly isLineUnlocked: boolean;
    readonly pressRate: number;
    readonly campaignLevel: number;
    readonly campaignCost: number;
    readonly orderSlots: number;
    readonly orders: readonly OrderRow[];
    readonly isDispatchClerk: boolean;
    readonly autoBuy: { readonly isUnlocked: boolean; readonly threshold: number; readonly maxPrice: number };
    readonly repGate: number;
  };
  /** The Buy AI Agent card on the Desk (the stage 1 exit). */
  readonly aiAgent: {
    readonly cost: number;
    readonly gate: number;
    readonly reputation: number;
    readonly isGateReached: boolean;
    readonly isAffordable: boolean;
  };
  readonly compute: {
    readonly cycles: number;
    readonly cap: number;
    readonly rate: number;
    readonly cores: number;
    readonly cache: number;
    readonly insight: number;
  };
  readonly forecast: {
    readonly isOpen: boolean;
    readonly secondsLeft: number;
    readonly secondsToNext: number;
    readonly series: readonly number[];
    readonly cuts: readonly [number, number, number];
    readonly pick: { readonly bucket: number; readonly cycles: number } | undefined;
    readonly minCommit: number;
    readonly quality: number;
    readonly isAuto: boolean;
    readonly autoCommit: number;
    readonly round: number;
  };
  readonly board: {
    readonly confidence: number;
    readonly secondsLeft: number;
    readonly revenue: number;
    readonly target: number;
    readonly lastRevenue: number;
    readonly mandates: readonly UpgradeRow[];
  };
  readonly research: readonly UpgradeRow[];
  readonly supply: {
    readonly isUnlocked: boolean;
    readonly suppliers: readonly SupplierRow[];
    readonly supplyMult: number;
    readonly lotMult: number;
  };
  readonly belt: BeltView & {
    readonly structures: readonly StructureRow[];
    readonly isBulk: boolean;
    /** Per-structure loss probability for one attrition roll (0 to 1). */
    readonly attritionRisk: number;
    readonly foundryDraw: number;
  };
  readonly cosmos: CosmosView;
  readonly ending: { readonly isPending: boolean; readonly choice: GameState["ending"]["choice"] };
  readonly observatory: ObservatoryView;
  readonly prestige: { readonly folds: number; readonly runs: number; readonly perks: readonly PerkRow[] };
  readonly history: History;
  /** Tab badge counts, derived from the engine state. Hidden at 0. */
  readonly badges: PanelBadges;
  /** The stage objective bar for stages 1 and 2. Undefined from stage 3 on. */
  readonly objective: StageObjective | undefined;
};

const COST_KEYS: readonly CostKey[] = ["credits", "cycles", "insight", "confidence", "staples"];

function toParts(cost: Cost, state: GameState): readonly CostPart[] {
  const parts: CostPart[] = [];
  for (const key of COST_KEYS) {
    const amount = cost[key];
    if (amount !== undefined && amount > 0) {
      parts.push({ key, amount, have: state.res[key] });
    }
  }
  return parts;
}

function toRow(upgrade: Upgrade, state: GameState): UpgradeRow {
  const level = state.owned[upgrade.id] ?? 0;
  const cost = upgradeCost(upgrade, level);
  const missing = upgrade.requires
    .filter((id) => (state.owned[id] ?? 0) <= 0)
    .map((id) => UPGRADE_BY_ID.get(id)?.title ?? id);
  return {
    id: upgrade.id,
    title: upgrade.title,
    description: upgrade.description,
    category: upgrade.category,
    level,
    max: upgrade.repeatable?.max ?? 1,
    isOwnedOut: isOwnedOut(upgrade, state),
    missing,
    cost: toParts(cost, state),
    isAffordable: canAfford(cost, state),
  };
}

function isShown(upgrade: Upgrade, state: GameState): boolean {
  return (state.owned[upgrade.id] ?? 0) > 0 || evaluate(upgrade.visibleWhen, state);
}

const CUSTOMER_NAMES: Readonly<Record<string, string>> = { office: "Office", school: "School", bindery: "Bindery" };

function perkRows(prestige: Prestige): readonly PerkRow[] {
  return FOLD_PERK_IDS.map((id): PerkRow => {
    const cost = foldPerkCost(prestige, id);
    return {
      id,
      title: FOLD_PERK_TEXT[id].title,
      description: FOLD_PERK_TEXT[id].description,
      level: prestige.perks[id],
      max: FOLD_PERKS[id].max,
      cost,
      isAffordable: cost !== undefined && prestige.folds >= cost,
    };
  });
}

function structureRows(state: GameState): readonly StructureRow[] {
  return BELT_STRUCTURE_IDS.map((id): StructureRow => {
    const count = state.belt.counts[id];
    return {
      id,
      count,
      power: BELT_STRUCTURES[id].power,
      isLocked: id === "cell" && state.features["belt-cells"] === undefined,
      costs: [structureCost(id, count, 1), structureCost(id, count, 10), structureCost(id, count, 100)],
    };
  });
}

export function buildModel(state: GameState, prestige: Prestige, history: History): PanelModel {
  const { desk } = state;
  const { forecast, quarter } = state.station;
  const belt = beltView(state);
  const cosmos = cosmosView(state);
  const isMarketOpen = state.phase === "desk" || state.phase === "station";
  const price = desk.price;

  const orders = desk.orders.map((o): OrderRow => {
    const span = Math.max(1, o.deadlineAt - o.placedAt);
    const secondsLeft = Math.max(0, o.deadlineAt - state.t);
    return {
      id: o.id,
      customer: CUSTOMER_NAMES[o.customer] ?? o.customer,
      qty: o.qty,
      value: o.qty * price,
      secondsLeft,
      fraction: Math.min(1, secondsLeft / span),
      isFillable: state.res.staples >= o.qty,
    };
  });

  const mandates = ALL_UPGRADES.filter((u) => u.id.startsWith("m-") && isShown(u, state)).map((u) => toRow(u, state));
  const research = ALL_UPGRADES.filter((u) => !u.id.startsWith("m-") && isShown(u, state)).map((u) => toRow(u, state));

  return {
    phase: state.phase,
    t: state.t,
    res: { ...state.res },
    market: {
      isOpen: isMarketOpen,
      price,
      stripPrice: stripPrice(state),
      stripLot: stripLot(state),
      manualPress: state.stats.manualPress,
      bench: desk.bench,
      line: desk.line,
      benchCost: pressCost(state, "bench"),
      lineCost: pressCost(state, "line"),
      isBenchUnlocked:
        state.milestones["ms-first-credit"] !== undefined || state.res.credits >= BENCH_PRESS.unlockCredits,
      isLineUnlocked: state.features["line-press"] === true,
      pressRate: pressRate(state),
      campaignLevel: desk.campaignLevel,
      campaignCost: campaignCost(state),
      orderSlots: state.stats.orderSlots,
      orders,
      isDispatchClerk: state.features["dispatch-clerk"] === true,
      autoBuy: {
        isUnlocked: state.features["strip-autobuy"] === true,
        threshold: desk.autoBuy.threshold,
        maxPrice: desk.autoBuy.maxPrice,
      },
      repGate: REP_GATE,
    },
    aiAgent: {
      cost: AI_AGENT_COST,
      gate: REP_GATE,
      reputation: state.res.reputation,
      isGateReached: state.res.reputation >= REP_GATE,
      isAffordable: state.res.credits >= AI_AGENT_COST,
    },
    compute: {
      cycles: state.res.cycles,
      cap: cycleCap(state),
      rate: cycleRate(state),
      cores: state.res.cores,
      cache: state.res.cache,
      insight: state.res.insight,
    },
    forecast: {
      isOpen: forecast.closesAt !== undefined,
      secondsLeft: forecast.closesAt === undefined ? 0 : Math.max(0, forecast.closesAt - state.t),
      secondsToNext: Math.max(0, forecast.nextRoundAt - state.t),
      series: forecast.series.slice(-12),
      cuts: bucketCuts(forecast.series),
      pick: forecast.pick === undefined ? undefined : { ...forecast.pick },
      minCommit: FORECAST_MIN_COMMIT,
      quality: state.stats.forecastQuality,
      isAuto: state.features["auto-forecaster"] === true,
      autoCommit: state.stats.autoForecastCommit,
      round: forecast.round,
    },
    board: {
      confidence: state.res.confidence,
      secondsLeft: Math.max(0, quarter.endsAt - state.t),
      revenue: quarter.revenue,
      target: quarter.target,
      lastRevenue: quarter.lastRevenue,
      mandates,
    },
    research,
    supply: {
      isUnlocked: state.features["supply-chain"] === true,
      suppliers: SUPPLIER_COSTS.map(
        (cost, i): SupplierRow => ({
          n: i + 1,
          cost,
          isOwned: state.station.suppliers[i] === true,
        }),
      ),
      supplyMult: state.stats.supplyMult,
      lotMult: state.stats.stripLotMult,
    },
    belt: {
      ...belt,
      structures: structureRows(state),
      isBulk: state.features["bulk-build"] === true,
      attritionRisk: attritionChance(state),
      foundryDraw: state.belt.counts.foundry * BELT_STRUCTURES.foundry.power,
    },
    cosmos,
    ending: {
      isPending: state.phase === "beyond" && state.ending.choice === undefined && cosmos.isComplete,
      choice: state.ending.choice,
    },
    observatory: observatoryView(state, prestige),
    prestige: { folds: prestige.folds, runs: prestige.runs, perks: perkRows(prestige) },
    history,
    badges: panelBadges(state),
    objective: stageObjective(state),
  };
}

/** Appends one sample to a bounded series. */
export function pushSample(series: readonly number[], value: number, max: number): readonly number[] {
  const next = [...series, value];
  return next.length > max ? next.slice(next.length - max) : next;
}
