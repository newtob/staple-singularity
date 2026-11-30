# 02. Content schema

All content lives in `src/engine/content/` as typed, `readonly`, declarative data. Conditions and effects are **data**
interpreted by `src/engine/content/interpret.ts`, never inline functions. This keeps content serialisable and fuzzable, and
lets tests check the dependency graph.

## 1. Types (`src/engine/content/types.ts`)

```ts
export type ResourceId =
  | 'staples' | 'staplesTotal' | 'strip' | 'credits' | 'reputation'
  | 'cycles' | 'insight' | 'confidence' | 'cores' | 'cache'
  | 'ore' | 'stored' | 'coherence' | 'entropy';

export type Phase = 'desk' | 'station' | 'belt' | 'beyond' | 'epilogue';

/** Multiplicative or additive tunables the effects can touch. Every key has a default in constants.ts. */
export type StatKey =
  | 'manualPress' | 'benchRateMult' | 'lineRateMult' | 'stripLotMult' | 'orderSlots' | 'orderIntervalMult'
  | 'orderDeadlineMult' | 'repGainMult' | 'cycleRateMult' | 'cacheMult' | 'forecastQuality' | 'autoForecastCommit'
  | 'quarterTargetMult' | 'supplyMult' | 'surveyMult' | 'rigRateMult' | 'driverThroughputMult' | 'foundryRateMult'
  | 'collectorOutput' | 'shielding' | 'coherenceRegen' | 'entropyRateMult' | 'bindCostMult';

export type FeatureId =
  | 'line-press' | 'dispatch-clerk' | 'auto-forecaster' | 'strip-autobuy' | 'supply-chain'
  | 'belt-cells' | 'bulk-build';

export type Condition =
  | { readonly kind: 'phaseAtLeast'; readonly phase: Phase }
  | { readonly kind: 'resourceAtLeast'; readonly resource: ResourceId; readonly value: number }
  | { readonly kind: 'countAtLeast'; readonly structure: StructureId; readonly value: number }
  | { readonly kind: 'owned'; readonly id: UpgradeId }
  | { readonly kind: 'milestone'; readonly id: MilestoneId }
  | { readonly kind: 'all'; readonly of: readonly Condition[] }
  | { readonly kind: 'any'; readonly of: readonly Condition[] };

export type Effect =
  | { readonly kind: 'multiply'; readonly stat: StatKey; readonly by: number }
  | { readonly kind: 'add'; readonly stat: StatKey; readonly amount: number }
  | { readonly kind: 'unlock'; readonly feature: FeatureId }
  | { readonly kind: 'grant'; readonly resource: ResourceId; readonly amount: number }
  | { readonly kind: 'log'; readonly message: MessageId };

export type Cost = Readonly<Partial<Record<'credits' | 'cycles' | 'insight' | 'confidence' | 'staples', number>>>;

export type Upgrade = {
  readonly id: UpgradeId;                 // 'u-…' research/upgrades, 'r-…' research gates, 'm-…' mandates
  readonly category: 'production' | 'market' | 'compute' | 'supply' | 'autonomy' | 'belt' | 'cosmos';
  readonly title: string;                 // original, 2–4 words
  readonly description: string;           // one sentence, in the game's voice
  readonly cost: Cost;
  readonly visibleWhen: Condition;        // when the row appears
  readonly requires: readonly UpgradeId[];// hard prerequisites (also must be owned)
  readonly effects: readonly Effect[];
  readonly repeatable?: { readonly max: number; readonly costGrowth: number };
};

export type Milestone = { readonly id: MilestoneId; readonly when: Condition; readonly message: MessageId };
export type Label = { readonly long: string; readonly short: string };
export type Message = {
  readonly id: MessageId;
  readonly text: string;                    // variant 0
  readonly variants?: readonly string[];    // variants 1..n, same placeholders as `text`
  readonly speaker?: 'agent';               // TINE's voice (01-game-design.md §1.1); absent = house voice
  readonly tone: 'nominal' | 'advisory' | 'caution' | 'fault';
};
```

**Message variants.** A message's *pool* is `[text, ...variants]`.
- When the engine logs a message whose pool has more than one entry, `appendLog` picks an index with
  `ctx.rng.int('messages', 0, pool.length − 1)` and stores it as `LogEntry.variant`. A single-entry pool draws nothing.
- The renderer (`messageText(id, params, variant)`) uses `pool[variant ?? 0]`, so a saved log renders the same text
  after reload.
- Every variant uses exactly the same `{placeholders}` as `text`. A content test checks this.
- Every message the player can see more than once has a pool of **at least 5**. The forecast-miss line
  (`msg-forecast-missed`) and the glitch toast (`msg-glitch-advisory`) have **exactly 20**.
- Repeating messages, which all get pools: `msg-review-hit`, `msg-review-miss`, `msg-order-expired`,
  `msg-forecast-open`, `msg-forecast-correct`, `msg-forecast-missed`, `msg-supplier-acquired`, `msg-pricing-tolerance`,
  `msg-attrition`, `msg-region-bound`, `msg-unravel`, `msg-glitch-advisory`, `msg-away`, `msg-rescue-strip`,
  `msg-rescue-staples`. One-shot messages (milestones, cards, phase lines, the ending) keep a single entry.
- Copy for the pools is mostly AI, tech and IT puns, with metal puns as a secondary theme. Glitch variants are short
  (≤ 90 characters), funny and unhinged: a mad statement about losing grip on reality. Forecast-miss variants mean "the
  future refused to cooperate", and none uses the misspelling "copperate" unless the pun is deliberate.

**New message ids** (refinements): `msg-rescue-strip`, `msg-rescue-staples` (§3.6 of `01-game-design.md`),
`msg-ai-agent-bought` (TINE's purchase line), `msg-objective-station` (TINE introduces the stage-2 goal).

- `UpgradeId`, `MilestoneId`, `MessageId` and `StructureId` are string-literal unions derived from the content tables
  with `as const` and `typeof`, so a typo in a reference is a type error.
- Zod schemas (`UpgradeSchema` and the rest) mirror these types. The content test validates every table against them.

## 2. Interpreter rules

- `evaluate(cond, state)` is pure and total, and never throws.
- `apply(effect, state)` is the only way content changes state.
  - `multiply` and `add` change `state.stats[stat]`.
  - Systems read stats; they never hard-code upgrade ids.
- **Buying an upgrade:**
  1. Check `visibleWhen`, `requires` and affordability.
  2. Deduct the cost.
  3. Apply the effects in order.
  4. Record ownership, or increment the level if the upgrade is repeatable.
  5. Emit a `log` message if the upgrade has one.
- On failure the command returns `Result.err({ reason })`, where `reason` is `'locked' | 'unaffordable' | 'owned'`.
- Repeatable cost: `base × costGrowth^level`, rounded up.

## 3. Catalogue (authored in T08)

**Quotas:**

| Category | Count | Phase | Main currencies |
|---|---|---|---|
| production | 10 | desk to station | credits, cycles |
| market | 8 | desk to station | credits, insight |
| compute | 8 | station | cycles, insight |
| supply | 4 | station | credits, insight |
| autonomy | 6 | station | insight, cycles (includes `r-self-audit`) |
| belt | 14 | belt | staples, cycles, insight (includes shielding ×3, `r-binding-theory`) |
| cosmos | 8 | beyond | staples, insight |
| mandates | 5 | station | confidence (the table in `01-game-design.md` §4.3) |

**Required ids**, which systems or gates reference:

| Id | Purpose |
|---|---|
| `u-line-press` | Unlocks the Line Press |
| `u-dispatch-clerk` | Unlocks auto-fill of orders |
| `u-auto-forecaster` | Unlocks the auto-forecaster |
| `r-self-audit` | Prerequisite of `m-unsupervised` |
| `r-binding-theory` | Stage 3 exit research |
| `m-core`, `m-cache`, `m-delegated-purchasing`, `m-procurement`, `m-unsupervised` | Mandates |

**Authoring rules:**
- Titles and descriptions are original. They follow the clinical, calm voice in `design/DESIGN.md` ("Voice and copy").
- They pass `scripts/ci/originality-check.sh`.
- No pop-culture quotes.
- About 2 to 4 upgrades become visible per 5 minutes of play. Nothing is visible before its phase.
- Every upgrade is reachable: its `visibleWhen` and `requires` can be met from the phase start by buying other upgrades.
  The content-graph test checks this.
- Magnitudes stay modest: production multipliers ×1.25 to ×2, cost multipliers ×0.8 to ×0.95. T11 tunes them.
- **Messages:**
  - `messages.ts` holds every log and toast line: milestones, reviews, attrition, unravel, epilogue (5 lines), stage
    transitions, and the glitch advisory.
  - Toast titles use the design's status words: Nominal, Advisory, Caution, Fault, Working.
- **Labels:** `labels.ts` holds the resource table from `01-game-design.md` §2.
