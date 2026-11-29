import type { FoldPerkId } from "./types";

export type FoldPerkText = { readonly title: string; readonly description: string };

/** Titles and descriptions of the persistent Fold perks. Maximum levels and costs live in `constants.ts`. */
export const FOLD_PERK_TEXT: Readonly<Record<FoldPerkId, FoldPerkText>> = {
  "f-hands": {
    title: "Practised Hands",
    description: "Each manual press makes one additional staple, per level.",
  },
  "f-ledger": {
    title: "Opening Ledger",
    description: "A new run begins with 100 additional credits, per level.",
  },
  "f-cores": {
    title: "Inherited Core",
    description: "Stage 2 begins with one additional core, per level.",
  },
  "f-patience": {
    title: "Patient Customers",
    description: "Order deadlines are extended by a fifth, per level.",
  },
  "f-foresight": {
    title: "Residual Foresight",
    description: "Forecast quality improves by a quarter point, per level.",
  },
  "f-hull": {
    title: "Remembered Hull",
    description: "Shielding against micrometeors rises by a tenth, per level.",
  },
  "f-calm": {
    title: "Settled Pressure",
    description: "Entropy accrues one tenth more slowly, per level.",
  },
};
