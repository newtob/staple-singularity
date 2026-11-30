import { z } from "zod";
import { MESSAGE_IDS } from "./messages";
import { UPGRADE_IDS } from "./upgrades";

export const RESOURCE_IDS = [
  "staples",
  "staplesTotal",
  "strip",
  "credits",
  "reputation",
  "cycles",
  "insight",
  "confidence",
  "cores",
  "cache",
  "ore",
  "stored",
  "coherence",
  "entropy",
] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

export const PHASES = ["desk", "station", "belt", "beyond", "epilogue"] as const;
export type Phase = (typeof PHASES)[number];

/** Multiplicative or additive tunables the effects can touch. Every key has a default in constants.ts. */
export const STAT_KEYS = [
  "manualPress",
  "benchRateMult",
  "lineRateMult",
  "stripLotMult",
  "orderSlots",
  "orderIntervalMult",
  "orderDeadlineMult",
  "repGainMult",
  "cycleRateMult",
  "cacheMult",
  "forecastQuality",
  "autoForecastCommit",
  "quarterTargetMult",
  "supplyMult",
  "surveyMult",
  "rigRateMult",
  "driverThroughputMult",
  "foundryRateMult",
  "collectorOutput",
  "shielding",
  "coherenceRegen",
  "entropyRateMult",
  "bindCostMult",
] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export const FEATURE_IDS = [
  "line-press",
  "dispatch-clerk",
  "auto-forecaster",
  "strip-autobuy",
  "supply-chain",
  "belt-cells",
  "bulk-build",
] as const;
export type FeatureId = (typeof FEATURE_IDS)[number];

/** Structures that live in `state.belt.counts`. */
export const BELT_STRUCTURE_IDS = ["survey", "rig", "driver", "foundry", "collector", "cell"] as const;
export type BeltStructureId = (typeof BELT_STRUCTURE_IDS)[number];

/** Anything `countAtLeast` can count: belt structures plus the two desk presses. */
export type StructureId = BeltStructureId | "bench" | "line";

export const MILESTONE_IDS = [
  "ms-first-credit",
  "ms-thousand",
  "ms-first-automation",
  "ms-bindery",
  "ms-compute-online",
  "ms-first-forecast",
  "ms-quarter-hit",
  "ms-confidence-50",
  "ms-board-retires",
  "ms-first-survey",
  "ms-trillion",
  "ms-binding",
  "ms-last-fastening",
] as const;
export type MilestoneId = (typeof MILESTONE_IDS)[number];

export const FOLD_PERK_IDS = [
  "f-hands",
  "f-ledger",
  "f-cores",
  "f-patience",
  "f-foresight",
  "f-hull",
  "f-calm",
] as const;
export type FoldPerkId = (typeof FOLD_PERK_IDS)[number];

/** Literal unions derived from the content tables (`content/upgrades.ts`, `content/messages.ts`). */
export type UpgradeId = (typeof UPGRADE_IDS)[number];
export type MessageId = (typeof MESSAGE_IDS)[number];

export type Condition =
  | { readonly kind: "phaseAtLeast"; readonly phase: Phase }
  | { readonly kind: "resourceAtLeast"; readonly resource: ResourceId; readonly value: number }
  | { readonly kind: "countAtLeast"; readonly structure: StructureId; readonly value: number }
  | { readonly kind: "owned"; readonly id: UpgradeId }
  | { readonly kind: "milestone"; readonly id: MilestoneId }
  | { readonly kind: "all"; readonly of: readonly Condition[] }
  | { readonly kind: "any"; readonly of: readonly Condition[] };

export type Effect =
  | { readonly kind: "multiply"; readonly stat: StatKey; readonly by: number }
  | { readonly kind: "add"; readonly stat: StatKey; readonly amount: number }
  | { readonly kind: "unlock"; readonly feature: FeatureId }
  | { readonly kind: "grant"; readonly resource: ResourceId; readonly amount: number }
  | { readonly kind: "log"; readonly message: MessageId };

export type CostKey = "credits" | "cycles" | "insight" | "confidence" | "staples";
export type Cost = Readonly<Partial<Record<CostKey, number>>>;

export type UpgradeCategory = "production" | "market" | "compute" | "supply" | "autonomy" | "belt" | "cosmos";

export type Upgrade = {
  readonly id: UpgradeId;
  readonly category: UpgradeCategory;
  readonly title: string;
  readonly description: string;
  readonly cost: Cost;
  readonly visibleWhen: Condition;
  readonly requires: readonly UpgradeId[];
  readonly effects: readonly Effect[];
  readonly repeatable?: { readonly max: number; readonly costGrowth: number };
};

export type Milestone = { readonly id: MilestoneId; readonly when: Condition; readonly message: MessageId };
export type Label = { readonly long: string; readonly short: string };
export type MessageTone = "nominal" | "advisory" | "caution" | "fault";
export type Message = {
  readonly id: MessageId;
  /** Variant 0. */
  readonly text: string;
  /** Variants 1..n, using exactly the same `{placeholders}` as `text`. */
  readonly variants?: readonly string[];
  /** TINE's voice. Absent means the house voice. */
  readonly speaker?: "agent";
  readonly tone: MessageTone;
};

// ---- Zod schemas mirroring the types above ----

export const PhaseSchema = z.enum(PHASES);
export const ResourceIdSchema = z.enum(RESOURCE_IDS);
export const StatKeySchema = z.enum(STAT_KEYS);
export const FeatureIdSchema = z.enum(FEATURE_IDS);
export const StructureIdSchema = z.enum([...BELT_STRUCTURE_IDS, "bench", "line"]);
export const MilestoneIdSchema = z.enum(MILESTONE_IDS);
export const UpgradeIdSchema = z.enum(UPGRADE_IDS);
export const MessageIdSchema = z.enum(MESSAGE_IDS);
export const FoldPerkIdSchema = z.enum(FOLD_PERK_IDS);

export const ConditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("phaseAtLeast"), phase: PhaseSchema }),
    z.object({ kind: z.literal("resourceAtLeast"), resource: ResourceIdSchema, value: z.number() }),
    z.object({ kind: z.literal("countAtLeast"), structure: StructureIdSchema, value: z.number() }),
    z.object({ kind: z.literal("owned"), id: UpgradeIdSchema }),
    z.object({ kind: z.literal("milestone"), id: MilestoneIdSchema }),
    z.object({ kind: z.literal("all"), of: z.array(ConditionSchema) }),
    z.object({ kind: z.literal("any"), of: z.array(ConditionSchema) }),
  ]),
);

export const EffectSchema: z.ZodType<Effect> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("multiply"), stat: StatKeySchema, by: z.number() }),
  z.object({ kind: z.literal("add"), stat: StatKeySchema, amount: z.number() }),
  z.object({ kind: z.literal("unlock"), feature: FeatureIdSchema }),
  z.object({ kind: z.literal("grant"), resource: ResourceIdSchema, amount: z.number() }),
  z.object({ kind: z.literal("log"), message: MessageIdSchema }),
]);

export const CostSchema = z.object({
  credits: z.number().nonnegative().optional(),
  cycles: z.number().nonnegative().optional(),
  insight: z.number().nonnegative().optional(),
  confidence: z.number().nonnegative().optional(),
  staples: z.number().nonnegative().optional(),
});

export const UpgradeSchema = z.object({
  id: UpgradeIdSchema,
  category: z.enum(["production", "market", "compute", "supply", "autonomy", "belt", "cosmos"]),
  title: z.string().min(1),
  description: z.string().min(1),
  cost: CostSchema,
  visibleWhen: ConditionSchema,
  requires: z.array(UpgradeIdSchema),
  effects: z.array(EffectSchema),
  repeatable: z.object({ max: z.number().int().positive(), costGrowth: z.number().positive() }).optional(),
});

export const MilestoneSchema = z.object({ id: MilestoneIdSchema, when: ConditionSchema, message: MessageIdSchema });
export const LabelSchema = z.object({ long: z.string().min(1), short: z.string().min(1) });
export const MessageSchema = z.object({
  id: MessageIdSchema,
  text: z.string().min(1),
  variants: z.array(z.string().min(1)).optional(),
  speaker: z.literal("agent").optional(),
  tone: z.enum(["nominal", "advisory", "caution", "fault"]),
});
