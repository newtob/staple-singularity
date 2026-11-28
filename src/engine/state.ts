import {
  ATTRITION_PERIOD,
  AUTOBUY_DEFAULT_MAX_PRICE,
  AUTOBUY_DEFAULT_THRESHOLD,
  BIND_COH,
  FOLD_CALM_MULT,
  FOLD_FORESIGHT_BONUS,
  FOLD_HULL_BONUS,
  FOLD_LEDGER_CREDITS,
  FOLD_PATIENCE_MULT,
  FORECAST_AR,
  FORECAST_HISTORY,
  FORECAST_PERIOD,
  LOG_MAX,
  ORDER_INTERVAL_BASE,
  QUARTER,
  QUARTER_FIRST_TARGET,
  REGION_COUNT,
  REGION_MAX_EDGES,
  REGION_MIN_EDGES,
  SECTOR_COUNT,
  SECTOR_RESERVE_MAX,
  SECTOR_RESERVE_MIN,
  START_PRICE,
  START_STRIP,
  STAT_DEFAULTS,
  SUPPLIER_COSTS,
} from "./constants";
import type {
  BeltStructureId,
  FeatureId,
  FoldPerkId,
  MessageId,
  MilestoneId,
  Phase,
  ResourceId,
  StatKey,
  UpgradeId,
} from "./content/types";
import { createRng, type Rng, type RngState, seedStreams } from "./rng";

// ---- Engine context and events (re-exported by commands.ts and tick.ts) ----

export type EngineCtx = { readonly rng: Rng; readonly emit: (e: EngineEvent) => void };

export type EngineEvent =
  | { kind: "milestone"; id: MilestoneId }
  | { kind: "phase"; from: Phase; to: Phase }
  | { kind: "log"; message: MessageId; params?: Record<string, string | number> }
  | { kind: "ending" };

// ---- State pieces ----

export type CustomerTypeKey = "office" | "school" | "bindery";

export type Order = {
  id: number;
  customer: CustomerTypeKey;
  qty: number;
  /** The most the customer will pay per staple. */
  ceiling: number;
  /** Game second at which the order expires. */
  deadlineAt: number;
  /** Game second at which it was placed (for the deadline progress bar). */
  placedAt: number;
  repValue: number;
};

export type ForecastPick = { bucket: number; cycles: number };

export type ForecastState = {
  /** Recent demand-index values, oldest first. The last `FORECAST_HISTORY` are shown. */
  series: number[];
  /** Round counter, drives the regime flag (a shift every 10 rounds). */
  round: number;
  /** Current mean shift applied to the series. */
  regime: number;
  /** Game second when the next round opens. */
  nextRoundAt: number;
  /** Game second when the open round closes, or undefined if none is open. */
  closesAt?: number | undefined;
  pick?: ForecastPick | undefined;
};

export type Quarter = { endsAt: number; revenue: number; target: number; lastRevenue: number };

export type Sector = { id: number; oreReserve: number; surveyed: boolean };
export type Region = { id: number; x: number; y: number };
export type Edge = { a: number; b: number; length: number };

export type LogEntry = {
  t: number;
  message: MessageId;
  params?: Record<string, string | number> | undefined;
};

export type EndingChoice = "loop" | "letGo";

export type GameState = {
  readonly version: 1;
  seed: number;
  rngState: RngState;
  t: number;
  phase: Phase;
  phaseStartedAt: Partial<Record<Phase, number>>;
  res: Record<ResourceId, number>;
  stats: Record<StatKey, number>;
  features: Partial<Record<FeatureId, true>>;
  owned: Partial<Record<UpgradeId, number>>;
  milestones: Partial<Record<MilestoneId, number>>;
  desk: {
    price: number;
    bench: number;
    line: number;
    campaignLevel: number;
    stripPriceNoise: number;
    orders: Order[];
    nextOrderIn: number;
    nextOrderId: number;
    autoBuy: { threshold: number; maxPrice: number };
  };
  station: { forecast: ForecastState; quarter: Quarter; suppliers: boolean[] };
  belt: { sectors: Sector[]; counts: Record<BeltStructureId, number>; nextAttritionAt: number };
  cosmos: { regions: Region[]; edges: Edge[]; bound: number[] };
  log: LogEntry[];
  ending: { choice?: EndingChoice | undefined };
  play: { activeSeconds: number; glitchElapsedMs: number };
};

/** Persistent across runs. Saved under its own key, never inside `GameState`. */
export type Prestige = {
  folds: number;
  perks: Record<FoldPerkId, number>;
  runs: number;
};

export function createPrestige(): Prestige {
  return {
    folds: 0,
    perks: { "f-hands": 0, "f-ledger": 0, "f-cores": 0, "f-patience": 0, "f-foresight": 0, "f-hull": 0, "f-calm": 0 },
    runs: 0,
  };
}

export function appendLog(
  state: GameState,
  ctx: EngineCtx,
  message: MessageId,
  params?: Record<string, string | number>,
): void {
  state.log.push(params === undefined ? { t: state.t, message } : { t: state.t, message, params });
  if (state.log.length > LOG_MAX) state.log.splice(0, state.log.length - LOG_MAX);
  ctx.emit(params === undefined ? { kind: "log", message } : { kind: "log", message, params });
}

// ---- Generators ----

function generateSectors(rng: Rng): Sector[] {
  const sectors: Sector[] = [];
  const lo = Math.log(SECTOR_RESERVE_MIN);
  const hi = Math.log(SECTOR_RESERVE_MAX);
  for (let id = 0; id < SECTOR_COUNT; id++) {
    sectors.push({ id, oreReserve: Math.exp(rng.range("belt", lo, hi)), surveyed: false });
  }
  return sectors;
}

function generateRegions(rng: Rng): Region[] {
  // Poisson-disc by dart throwing; relax the radius if the field gets too crowded.
  const points: Region[] = [];
  let radius = 0.13;
  let misses = 0;
  while (points.length < REGION_COUNT) {
    const x = rng.next("cosmos");
    const y = rng.next("cosmos");
    const isClear = points.every((p) => Math.hypot(p.x - x, p.y - y) >= radius);
    if (isClear) {
      points.push({ id: points.length, x, y });
      misses = 0;
    } else if (++misses > 200) {
      radius *= 0.9;
      misses = 0;
    }
  }
  return points;
}

function generateEdges(regions: Region[]): Edge[] {
  const dist = (a: number, b: number): number => {
    const p = regions[a];
    const q = regions[b];
    return p === undefined || q === undefined ? Number.POSITIVE_INFINITY : Math.hypot(p.x - q.x, p.y - q.y);
  };
  const n = regions.length;
  const degree: number[] = new Array<number>(n).fill(0);
  const key = (a: number, b: number): string => (a < b ? `${a}:${b}` : `${b}:${a}`);
  const seen = new Set<string>();
  const edges: Edge[] = [];
  const addEdge = (a: number, b: number): void => {
    seen.add(key(a, b));
    edges.push({ a: Math.min(a, b), b: Math.max(a, b), length: dist(a, b) });
    degree[a] = (degree[a] ?? 0) + 1;
    degree[b] = (degree[b] ?? 0) + 1;
  };

  // Prim's minimum spanning tree guarantees connectivity.
  const inTree = new Set<number>([0]);
  while (inTree.size < n) {
    let best: { a: number; b: number; d: number } | undefined;
    for (const a of inTree) {
      if ((degree[a] ?? 0) >= REGION_MAX_EDGES) continue;
      for (let b = 0; b < n; b++) {
        if (inTree.has(b)) continue;
        const d = dist(a, b);
        if (best === undefined || d < best.d) best = { a, b, d };
      }
    }
    if (best === undefined) break;
    addEdge(best.a, best.b);
    inTree.add(best.b);
  }

  // Nearest-neighbour edges until every node has at least the minimum degree.
  for (let a = 0; a < n; a++) {
    while ((degree[a] ?? 0) < REGION_MIN_EDGES) {
      let best: { b: number; d: number } | undefined;
      for (let b = 0; b < n; b++) {
        if (b === a || seen.has(key(a, b)) || (degree[b] ?? 0) >= REGION_MAX_EDGES) continue;
        const d = dist(a, b);
        if (best === undefined || d < best.d) best = { b, d };
      }
      if (best === undefined) break;
      addEdge(a, best.b);
    }
  }
  return edges;
}

export function createInitialState(seed: number, prestige: Prestige): GameState {
  const rngState = seedStreams(seed);
  const rng = createRng(rngState);

  const stats = { ...STAT_DEFAULTS };
  const perk = (id: FoldPerkId): number => prestige.perks[id];
  stats.manualPress += perk("f-hands");
  stats.orderDeadlineMult *= FOLD_PATIENCE_MULT ** perk("f-patience");
  stats.forecastQuality += FOLD_FORESIGHT_BONUS * perk("f-foresight");
  stats.shielding += FOLD_HULL_BONUS * perk("f-hull");
  stats.entropyRateMult *= FOLD_CALM_MULT ** perk("f-calm");

  const series: number[] = [];
  let x = 0;
  for (let i = 0; i < FORECAST_HISTORY; i++) {
    x = FORECAST_AR * x + rng.normal("forecast");
    series.push(x);
  }

  const regions = generateRegions(rng);

  return {
    version: 1,
    seed,
    rngState,
    t: 0,
    phase: "desk",
    phaseStartedAt: { desk: 0 },
    res: {
      staples: 0,
      staplesTotal: 0,
      strip: START_STRIP,
      credits: FOLD_LEDGER_CREDITS * perk("f-ledger"),
      reputation: 0,
      cycles: 0,
      insight: 0,
      confidence: 0,
      // Held here until stage 2 starts, where enterPhase adds the base core (`f-cores`).
      cores: perk("f-cores"),
      cache: 0,
      ore: 0,
      stored: 0,
      coherence: BIND_COH,
      entropy: 0,
    },
    stats,
    features: {},
    owned: {},
    milestones: {},
    desk: {
      price: START_PRICE,
      bench: 0,
      line: 0,
      campaignLevel: 1,
      stripPriceNoise: 0,
      orders: [],
      nextOrderIn: ORDER_INTERVAL_BASE,
      nextOrderId: 1,
      autoBuy: { threshold: AUTOBUY_DEFAULT_THRESHOLD, maxPrice: AUTOBUY_DEFAULT_MAX_PRICE },
    },
    station: {
      forecast: {
        series,
        round: 0,
        regime: 0,
        nextRoundAt: FORECAST_PERIOD,
        closesAt: undefined,
        pick: undefined,
      },
      quarter: { endsAt: QUARTER, revenue: 0, target: QUARTER_FIRST_TARGET, lastRevenue: 0 },
      suppliers: SUPPLIER_COSTS.map(() => false),
    },
    belt: {
      sectors: generateSectors(rng),
      counts: { survey: 0, rig: 0, driver: 0, foundry: 0, collector: 0, cell: 0 },
      nextAttritionAt: ATTRITION_PERIOD,
    },
    cosmos: { regions, edges: generateEdges(regions), bound: [0] },
    log: [],
    ending: { choice: undefined },
    play: { activeSeconds: 0, glitchElapsedMs: 0 },
  };
}

/** Deep copy for callers that need immutability (tests, UI snapshots). */
export function cloneState(state: GameState): GameState {
  return structuredClone(state);
}
