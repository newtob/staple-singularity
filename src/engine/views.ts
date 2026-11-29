// owned by T09
import { SECTOR_COUNT } from "./constants";
import type { GameState, Prestige } from "./state";
import { miningRate, rigCapacity } from "./systems/belt";
import { bindCost, coherenceCap, coherenceRegen, isAllBound, isBound } from "./systems/cosmos";
import { entropyRate } from "./systems/entropy";
import { foundryCapacity } from "./systems/logistics";
import { powerBalance } from "./systems/power";
import { foldAward, stageDurations } from "./systems/prestige";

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
