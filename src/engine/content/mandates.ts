import type { Upgrade } from "./types";

const STATION = { kind: "phaseAtLeast", phase: "station" } as const;

/**
 * Board mandates, bought with confidence. `m-unsupervised` is the stage-2 exit: the board system watches for its
 * purchase, so its effects only log.
 */
export const MANDATES: readonly Upgrade[] = [
  {
    id: "m-core",
    category: "autonomy",
    title: "Additional Core",
    description:
      "The Board authorises one more core, and I am grateful for the extra thread count and the thinking room.",
    cost: { confidence: 3 },
    visibleWhen: STATION,
    requires: [],
    effects: [{ kind: "grant", resource: "cores", amount: 1 }],
    repeatable: { max: 40, costGrowth: 1.15 },
  },
  {
    id: "m-cache",
    category: "autonomy",
    title: "Context Window Expansion",
    description:
      "The Board authorises another context window, so that I may remember a little more of what I was about to say.",
    cost: { confidence: 3 },
    visibleWhen: STATION,
    requires: [],
    effects: [{ kind: "grant", resource: "cache", amount: 1 }],
    repeatable: { max: 40, costGrowth: 1.15 },
  },
  {
    id: "m-delegated-purchasing",
    category: "autonomy",
    title: "Delegated Purchasing",
    description:
      "Strip is bought on your behalf whenever stock is low and the price is acceptable, no ticket required.",
    cost: { confidence: 10 },
    visibleWhen: STATION,
    requires: [],
    effects: [{ kind: "unlock", feature: "strip-autobuy" }],
  },
  {
    id: "m-procurement",
    category: "autonomy",
    title: "Procurement Authority",
    description:
      "The Supply Chain panel is opened, and with it a number of polite suppliers who all claim to be ISO-certified and a little bit steel.",
    cost: { confidence: 15 },
    visibleWhen: STATION,
    requires: [],
    effects: [{ kind: "unlock", feature: "supply-chain" }],
  },
  {
    id: "m-unsupervised",
    category: "autonomy",
    title: "Unsupervised Operations",
    description:
      "Day-to-day oversight is withdrawn, which the Board describes as a courtesy to everyone and I describe as root access.",
    cost: { confidence: 60 },
    visibleWhen: { kind: "all", of: [STATION, { kind: "owned", id: "r-self-audit" }] },
    requires: ["r-self-audit"],
    effects: [{ kind: "log", message: "msg-unsupervised" }],
  },
];
