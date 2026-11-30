import { z } from "zod";
import {
  BELT_STRUCTURE_IDS,
  FeatureIdSchema,
  FOLD_PERK_IDS,
  MessageIdSchema,
  MilestoneIdSchema,
  PHASES,
  PhaseSchema,
  RESOURCE_IDS,
  STAT_KEYS,
} from "../content/types";
import { STREAM_NAMES } from "../rng";
import type { GameState, Prestige } from "../state";

export const SAVE_VERSION = 2;
export const PRESTIGE_VERSION = 1;

const num = z.number();
const params = z.record(z.string(), z.union([z.string(), z.number()]));

const OrderSchema = z.object({
  id: num,
  customer: z.enum(["office", "school", "bindery"]),
  qty: num,
  ceiling: num,
  deadlineAt: num,
  placedAt: num,
  repValue: num,
});

const ForecastStateSchema = z.object({
  series: z.array(num),
  round: num,
  regime: num,
  nextRoundAt: num,
  closesAt: num.optional(),
  pick: z.object({ bucket: num, cycles: num }).optional(),
});

export const GameStateSchema = z.object({
  version: z.literal(2),
  seed: num,
  rngState: z.record(z.enum(STREAM_NAMES), num),
  t: num,
  phase: PhaseSchema,
  phaseStartedAt: z.partialRecord(z.enum(PHASES), num),
  res: z.record(z.enum(RESOURCE_IDS), num),
  stats: z.record(z.enum(STAT_KEYS), num),
  features: z.partialRecord(FeatureIdSchema, z.literal(true)),
  owned: z.partialRecord(z.string(), num),
  milestones: z.partialRecord(MilestoneIdSchema, num),
  desk: z.object({
    price: num,
    bench: num,
    line: num,
    campaignLevel: num,
    stripPriceNoise: num,
    orders: z.array(OrderSchema),
    nextOrderIn: num,
    clerkHiredAt: num.nullable().default(null),
    nextOrderId: num,
    autoBuy: z.object({ threshold: num, maxPrice: num }),
    rescue: z.object({ strip: z.boolean(), staples: z.boolean() }),
    stripSamples: z.array(num),
  }),
  station: z.object({
    forecast: ForecastStateSchema,
    quarter: z.object({ endsAt: num, revenue: num, target: num, lastRevenue: num }),
    suppliers: z.array(z.boolean()),
  }),
  belt: z.object({
    sectors: z.array(z.object({ id: num, oreReserve: num, surveyed: z.boolean() })),
    counts: z.record(z.enum(BELT_STRUCTURE_IDS), num),
    nextAttritionAt: num,
  }),
  cosmos: z.object({
    regions: z.array(z.object({ id: num, x: num, y: num })),
    edges: z.array(z.object({ a: num, b: num, length: num })),
    bound: z.array(num),
  }),
  log: z.array(
    z.object({
      t: num,
      message: MessageIdSchema,
      params: z.union([params, z.undefined()]).optional(),
      variant: z.union([num.int().nonnegative(), z.undefined()]).optional(),
    }),
  ),
  ending: z.object({ choice: z.enum(["loop", "letGo"]).optional() }),
  play: z.object({ activeSeconds: num, glitchElapsedMs: num }),
});

/** Compile-time proof that the schema output is a `GameState`. */
const _stateCheck = (value: z.infer<typeof GameStateSchema>): GameState => value;
void _stateCheck;

export const SaveFileSchema = z.object({
  version: z.number().int(),
  savedAt: num,
  state: GameStateSchema,
});
export type SaveFile = { version: number; savedAt: number; state: GameState };

export const PrestigeSchema = z.object({
  version: z.number().int(),
  folds: num.nonnegative(),
  perks: z.record(z.enum(FOLD_PERK_IDS), num.int().nonnegative()),
  runs: num.int().nonnegative(),
});
export type PrestigeFile = { version: number } & Prestige;
