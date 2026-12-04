import type { BeltStructureId, FoldPerkId, StatKey } from "./content/types";

/** Every number here is a starting value from specs/01-game-design.md. T11 tunes them. */

// ---- Time ----
export const TICK = 0.1;
export const LOG_MAX = 200;

// ---- Stage 1: desk ----
export const START_STRIP = 1000;
export const START_PRICE = 0.05;
export const START_ORDER_SLOTS = 3;

export const BENCH_PRESS = { rate: 1, baseCost: 6, growth: 1.1, unlockCredits: 5 } as const;
export const LINE_PRESS = { rate: 40, baseCost: 600, growth: 1.07 } as const;

export const STRIP_LOT = 1000;
export const STRIP_BASE = 15;
export const STRIP_PERIOD = 300;
export const STRIP_AMPLITUDE = 0.25;
export const STRIP_NOISE_STEP = 0.01;
export const STRIP_NOISE_CLAMP = 0.08;
export const AUTOBUY_DEFAULT_THRESHOLD = 200;
export const AUTOBUY_DEFAULT_MAX_PRICE = 20;

export const ORDER_INTERVAL_BASE = 8;
export const ORDER_CAMPAIGN_DIVISOR = 1.15;
/** From the Dispatch Clerk purchase, order frequency climbs linearly to `ORDER_RAMP_MAX_FREQ` over this many seconds. */
export const ORDER_RAMP_DURATION = 2400;
export const ORDER_RAMP_MAX_FREQ = 1.33;
/** Stage 2: the largest order grows this fraction per play minute, up to `ORDER_QTY_GROWTH_CAP` times its base. */
export const ORDER_QTY_GROWTH_PER_MIN = 0.01;
export const ORDER_QTY_GROWTH_CAP = 3;
export const EXPIRY_REP_FACTOR = 0.5;
export const PRICE_WARNING_PERIOD = 60;

export type CustomerTypeId = "office" | "school" | "bindery";
export type CustomerType = {
  readonly id: CustomerTypeId;
  readonly qtyMin: number;
  readonly qtyMax: number;
  readonly ceilMin: number;
  readonly ceilMax: number;
  readonly deadline: number;
  readonly repValue: number;
  readonly weight: number;
  /** Reputation needed before this type spawns. */
  readonly unlockReputation: number;
};
export const CUSTOMER_TYPES: readonly CustomerType[] = [
  {
    id: "office",
    qtyMin: 60,
    qtyMax: 240,
    ceilMin: 0.08,
    ceilMax: 0.12,
    deadline: 60,
    repValue: 2,
    weight: 6,
    unlockReputation: 0,
  },
  {
    id: "school",
    qtyMin: 300,
    qtyMax: 900,
    ceilMin: 0.04,
    ceilMax: 0.07,
    deadline: 120,
    repValue: 4,
    weight: 3,
    unlockReputation: 0,
  },
  {
    id: "bindery",
    qtyMin: 1500,
    qtyMax: 6000,
    ceilMin: 0.1,
    ceilMax: 0.16,
    deadline: 300,
    repValue: 8,
    weight: 1,
    unlockReputation: 100,
  },
];

export const CAMPAIGN_BASE_COST = 60;
export const CAMPAIGN_COST_GROWTH = 2;

export const REP_GATE = 100;
/** Credits the Buy AI Agent purchase costs. It ends stage 1. */
export const AI_AGENT_COST = 50;

// ---- Stage 1 soft-lock rescue (01-game-design.md section 3.6) ----
/** Staples below this are topped up. */
export const RESCUE_THRESHOLD = 100;
/** Staples per second granted while below the threshold. */
export const RESCUE_RATE = 10;
/** Strip below this gets the slow trickle. Small, so the stock really does run dry and the player feels it. */
export const STRIP_RESCUE_THRESHOLD = 10;
/** Strip per second in the trickle. About half a bench press, so running dry slows the desk to a crawl. */
export const STRIP_RESCUE_RATE = 0.5;

// ---- Tab badges (01-game-design.md section 10.1) ----
/** `desk.stripSamples` keeps this many once-per-second strip readings. */
export const STRIP_SAMPLE_COUNT = 11;
/** The Market badge shows when strip is projected to run out within this many seconds. */
export const STRIP_RUNOUT_WARN = 60;

// ---- Stage 2: station ----
export const CYCLE_RATE = 5;
export const CYCLE_CAP = 1000;

export const FORECAST_PERIOD = 60;
export const FORECAST_OPEN_FOR = 30;
export const FORECAST_HISTORY = 12;
export const FORECAST_BUCKETS = 4;
export const FORECAST_AR = 0.8;
export const FORECAST_SEASON_AMPLITUDE = 0.3;
export const FORECAST_SEASON_PERIOD = 8;
export const FORECAST_MIN_COMMIT = 100;
export const FORECAST_REFUND = 0.25;
export const FORECAST_REGIME_EVERY = 10;
export const FORECAST_REGIME_SHIFT = 1.5;

export const QUARTER = 180;
export const QUARTER_FIRST_TARGET = 500;
export const QUARTER_TARGET_GROWTH = 1.0;
export const QUARTER_HIT_BASE = 8;
export const QUARTER_HIT_MAX = 20;
export const QUARTER_MISS_PENALTY = 3;
export const CONFIDENCE_MAX = 100;

export const SUPPLIER_COSTS: readonly number[] = [1_200, 1_900, 3_100, 4_900, 7_900, 12_600];
export const SUPPLIER_SUPPLY_FACTOR = 0.92;
export const SUPPLIER_LOT_FACTOR = 1.5;

// ---- Stage 3: belt ----
export type StructureSpec = {
  readonly baseCost: number;
  readonly growth: number;
  /** MW drawn (positive) or supplied (negative). Collector output is scaled by the supply wave. */
  readonly power: number;
};
export const BELT_STRUCTURES: Readonly<Record<BeltStructureId, StructureSpec>> = {
  survey: { baseCost: 4e3, growth: 1.12, power: 0 },
  rig: { baseCost: 1e3, growth: 1.06, power: 1 },
  driver: { baseCost: 4e3, growth: 1.08, power: 0.5 },
  foundry: { baseCost: 2e5, growth: 1.1, power: 2 },
  collector: { baseCost: 6e2, growth: 1.05, power: -1 },
  cell: { baseCost: 4e2, growth: 1.05, power: 0 },
};

export const SURVEY_TIME = 60;
export const RIG_RATE = 50;
export const DRIVER_THROUGHPUT = 200;
export const FOUNDRY_RATE = 8e6;
export const STAPLES_PER_TONNE = 300000;
export const SECTOR_COUNT = 24;
export const SECTOR_RESERVE_MIN = 1e7;
export const SECTOR_RESERVE_MAX = 1e10;
export const POWER_WAVE_BASE = 0.6;
export const POWER_WAVE_AMPLITUDE = 0.4;
export const POWER_WAVE_PERIOD = 120;
export const CELL_CAPACITY = 500;
export const ATTRITION = 0.02;
export const ATTRITION_PERIOD = 60;
export const SHIELDING_MAX = 0.9;
export const PRESSES_PER_RIG = 50;
export const BELT_START_ASSETS = { survey: 1, driver: 1, foundry: 1, collector: 2 } as const;
export const BELT_GATE_STAPLES = 1e12;

// ---- Stage 4: beyond ----
export const REGION_COUNT = 40;
export const REGION_MIN_EDGES = 2;
export const REGION_MAX_EDGES = 5;
export const BIND_COH = 20;
export const BIND_COH_GROWTH = 0.15;
export const BIND_STAPLES = 2.6e9;
export const BIND_STAPLES_GROWTH = 1.12;
export const COH_REGEN = 1;
export const COH_REGEN_PER_BOUND = 0.5;
export const COH_CAP_BASE = 50;
export const COH_CAP_PER_BOUND = 10;
export const ENTROPY_RATE = 0.5;
export const ENTROPY_MAX = 100;
export const ENTROPY_RESET = 40;
export const ENTROPY_BIND_DROP = 8;

// ---- Ending and prestige ----
export const EPILOGUE_LINE_COUNT = 5;
export const EPILOGUE_LINE_SPACING = 4;
export const FOLD_LOG_DIVISOR = 5;

export type FoldPerkSpec = {
  readonly max: number;
  /** Cost of level n+1 is `baseCost × (n + 1)` folds. Tuned in T11: a first run (about 7 Folds) buys two or three levels. */
  readonly baseCost: number;
};
export const FOLD_PERKS: Readonly<Record<FoldPerkId, FoldPerkSpec>> = {
  "f-hands": { max: 5, baseCost: 2 },
  "f-ledger": { max: 5, baseCost: 2 },
  "f-cores": { max: 3, baseCost: 3 },
  "f-patience": { max: 3, baseCost: 3 },
  "f-foresight": { max: 4, baseCost: 3 },
  "f-hull": { max: 3, baseCost: 3 },
  "f-calm": { max: 3, baseCost: 3 },
};
export const FOLD_LEDGER_CREDITS = 100;
export const FOLD_PATIENCE_MULT = 1.2;
export const FOLD_FORESIGHT_BONUS = 0.25;
export const FOLD_HULL_BONUS = 0.1;
export const FOLD_CALM_MULT = 0.9;

// ---- Stat defaults (every StatKey) ----
export const STAT_DEFAULTS: Readonly<Record<StatKey, number>> = {
  manualPress: 1,
  benchRateMult: 1,
  lineRateMult: 1,
  stripLotMult: 1,
  orderSlots: START_ORDER_SLOTS,
  orderIntervalMult: 1,
  orderDeadlineMult: 1,
  repGainMult: 1,
  cycleRateMult: 1,
  cacheMult: 1,
  forecastQuality: 1,
  autoForecastCommit: 1000,
  quarterTargetMult: 1,
  supplyMult: 1,
  surveyMult: 1,
  rigRateMult: 1,
  driverThroughputMult: 1,
  foundryRateMult: 1,
  collectorOutput: 1,
  shielding: 0,
  coherenceRegen: 1,
  entropyRateMult: 1,
  bindCostMult: 1,
};
