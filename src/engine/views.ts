// owned by T09
import { AI_AGENT_COST, REP_GATE, SECTOR_COUNT, STRIP_RUNOUT_WARN } from "./constants";
import { OBJECTIVE_TEXT } from "./content/objectives";
import { UPGRADE_BY_ID } from "./content/upgrades";
import type { GameState, Prestige } from "./state";
import { miningRate, rigCapacity } from "./systems/belt";
import { bindCost, coherenceCap, coherenceRegen, isAllBound, isBound } from "./systems/cosmos";
import { entropyRate } from "./systems/entropy";
import { foundryCapacity } from "./systems/logistics";
import { powerBalance } from "./systems/power";
import { foldAward, stageDurations } from "./systems/prestige";
import { isMarketOpen } from "./systems/production";

// ---- Belt ----

export type SectorView = {
  readonly id: number;
  /** Position on the ring, radians clockwise from the top. */
  readonly angle: number;
  readonly isSurveyed: boolean;
  /** Reserve left in tonnes. Undefined while the sector is hidden. */
  readonly oreReserve: number | undefined;
};

export type BeltView = {
  readonly sectors: readonly SectorView[];
  readonly counts: Readonly<GameState["belt"]["counts"]>;
  readonly surveyedCount: number;
  readonly ore: number;
  /** Tonnes per second the belt is mining now (power throttle included). */
  readonly miningRate: number;
  readonly rigCapacity: number;
  readonly foundryCapacity: number;
  readonly power: {
    readonly supply: number;
    readonly demand: number;
    readonly throttle: number;
    readonly stored: number;
    readonly capacity: number;
  };
};

/** Render snapshot for the belt canvas and its text table. Never exposes hidden reserves. */
export function beltView(state: GameState, dt = 0.1): BeltView {
  const balance = powerBalance(state, dt);
  const sectors = state.belt.sectors.map(
    (s): SectorView => ({
      id: s.id,
      angle: (2 * Math.PI * s.id) / SECTOR_COUNT,
      isSurveyed: s.surveyed,
      oreReserve: s.surveyed ? s.oreReserve : undefined,
    }),
  );
  return {
    sectors,
    counts: { ...state.belt.counts },
    surveyedCount: sectors.filter((s) => s.isSurveyed).length,
    ore: state.res.ore,
    miningRate: miningRate(state, dt) * balance.throttle,
    rigCapacity: rigCapacity(state),
    foundryCapacity: foundryCapacity(state),
    power: {
      supply: balance.supply,
      demand: balance.demand,
      throttle: balance.throttle,
      stored: state.res.stored,
      capacity: balance.capacity,
    },
  };
}

// ---- Cosmos ----

export type RegionView = {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly isBound: boolean;
  /** Adjacent to a bound region and not bound itself. */
  readonly isBindable: boolean;
  /** What binding costs now (undefined unless bindable). */
  readonly cost: { readonly coherence: number; readonly staples: number } | undefined;
};

export type EdgeView = { readonly a: number; readonly b: number; readonly length: number; readonly isBound: boolean };

export type CosmosView = {
  readonly regions: readonly RegionView[];
  readonly edges: readonly EdgeView[];
  readonly boundCount: number;
  readonly total: number;
  readonly coherence: number;
  readonly coherenceCap: number;
  readonly coherenceRegen: number;
  readonly entropy: number;
  readonly entropyRate: number;
  readonly isComplete: boolean;
};

/** Render snapshot for the cosmos canvas and its text table. */
export function cosmosView(state: GameState): CosmosView {
  const regions = state.cosmos.regions.map((r): RegionView => {
    const cost = bindCost(state, r.id);
    return {
      id: r.id,
      x: r.x,
      y: r.y,
      isBound: isBound(state, r.id),
      isBindable: cost !== undefined,
      cost: cost === undefined ? undefined : { coherence: cost.coherence, staples: cost.staples },
    };
  });
  return {
    regions,
    edges: state.cosmos.edges.map((e) => ({
      a: e.a,
      b: e.b,
      length: e.length,
      isBound: isBound(state, e.a) && isBound(state, e.b),
    })),
    boundCount: state.cosmos.bound.length,
    total: state.cosmos.regions.length,
    coherence: state.res.coherence,
    coherenceCap: coherenceCap(state),
    coherenceRegen: coherenceRegen(state),
    entropy: state.res.entropy,
    entropyRate: entropyRate(state),
    isComplete: isAllBound(state),
  };
}

// ---- Observatory ----

export type ObservatoryView = {
  readonly stageSeconds: ReturnType<typeof stageDurations>;
  readonly totalSeconds: number;
  readonly staplesTotal: number;
  readonly folds: number;
  /** What Close the Loop would award for this run. */
  readonly foldAward: number;
  readonly runs: number;
};

export function observatoryView(state: GameState, prestige: Prestige): ObservatoryView {
  return {
    stageSeconds: stageDurations(state),
    totalSeconds: state.t,
    staplesTotal: state.res.staplesTotal,
    folds: prestige.folds,
    foldAward: foldAward(state),
    runs: prestige.runs,
  };
}

// ---- Tab badges (01-game-design.md section 10.1) ----

export type PanelBadges = { readonly market: number; readonly orders: number };

/** Projected from the once-per-second strip samples: 1 when strip runs out within `STRIP_RUNOUT_WARN` seconds. */
function marketBadge(state: GameState): number {
  const samples = state.desk.stripSamples;
  const first = samples[0];
  const last = samples.at(-1);
  if (first === undefined || last === undefined || samples.length < 2) return 0;
  const netRate = (last - first) / (samples.length - 1);
  if (netRate >= 0) return 0;
  return state.res.strip / -netRate <= STRIP_RUNOUT_WARN ? 1 : 0;
}

/** Badge counts, derived from the state each call. There is no separate badge state. */
export function panelBadges(state: GameState): PanelBadges {
  if (!isMarketOpen(state)) return { market: 0, orders: 0 };
  return {
    market: marketBadge(state),
    orders: state.desk.orders.filter((order) => order.qty <= state.res.staples).length,
  };
}

// ---- Stage objectives (01-game-design.md section 4.0) ----

export type ObjectiveStep = {
  readonly label: string;
  readonly current: number;
  readonly target: number;
  readonly done: boolean;
};

export type StageObjective = { readonly title: string; readonly steps: readonly ObjectiveStep[] };

function step(label: string, current: number, target: number, isDone = current >= target): ObjectiveStep {
  return { label, current: Math.min(current, target), target, done: isDone };
}

function ownedLevel(state: GameState, id: "r-self-audit" | "m-unsupervised"): number {
  return Math.min(1, state.owned[id] ?? 0);
}

/** The goal for the first two stages, or undefined from stage 3 on. */
export function stageObjective(state: GameState): StageObjective | undefined {
  if (state.phase === "desk") {
    const text = OBJECTIVE_TEXT.desk;
    return {
      title: text.title,
      steps: [
        step(text.reputation, state.res.reputation, REP_GATE),
        step(text.buy, state.res.credits, AI_AGENT_COST, false),
      ],
    };
  }
  if (state.phase === "station") {
    const text = OBJECTIVE_TEXT.station;
    const mandateCost = UPGRADE_BY_ID.get("m-unsupervised")?.cost.confidence ?? 0;
    const isMandateOwned = ownedLevel(state, "m-unsupervised") >= 1;
    return {
      title: text.title,
      steps: [
        step(text.confidence, state.res.confidence, mandateCost, isMandateOwned || state.res.confidence >= mandateCost),
        step(text.audit, ownedLevel(state, "r-self-audit"), 1),
        step(text.mandate, ownedLevel(state, "m-unsupervised"), 1),
      ],
    };
  }
  return undefined;
}
