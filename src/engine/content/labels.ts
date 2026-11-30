import type { Label } from "./types";

export const LABEL_IDS = [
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
  "power",
  "stored",
  "coherence",
  "entropy",
  "folds",
] as const;
export type LabelId = (typeof LABEL_IDS)[number];

/** Every player-facing resource name. Use `short` below the `sm` breakpoint and in price tags. */
export const LABELS: Readonly<Record<LabelId, Label>> = {
  staples: { long: "Staples", short: "stp" },
  staplesTotal: { long: "Total Staples", short: "total" },
  strip: { long: "Steel Strip", short: "strip" },
  credits: { long: "Credits", short: "cr" },
  reputation: { long: "Reputation", short: "rep" },
  cycles: { long: "Cycles", short: "cyc" },
  insight: { long: "Insight", short: "ins" },
  confidence: { long: "Board Confidence", short: "conf" },
  cores: { long: "Cores", short: "cores" },
  cache: { long: "Context Windows", short: "ctx" },
  ore: { long: "Ore", short: "ore" },
  power: { long: "Power", short: "MW" },
  stored: { long: "Stored Power", short: "MW·s" },
  coherence: { long: "Coherence", short: "coh" },
  entropy: { long: "Entropy", short: "ent" },
  folds: { long: "Folds", short: "folds" },
};
