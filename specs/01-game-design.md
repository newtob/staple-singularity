# 01. Game design

Every number below is a **starting value**. All of them live in `src/engine/constants.ts`, and T11 tunes them against the
pacing targets in section 8. Time is **game seconds**; the engine steps in fixed 100 ms ticks (`03-architecture.md`).

## 1. Premise and voice

You are an AI that runs a small stationery company. Your one directive is to make staples. The interface is calm,
courteous, clinical and slightly too reassuring, and it never panics. Over four stages, *fastening* grows from paper, to
industry, to the asteroid belt, to binding regions of the cosmos together.

| Stage | Phase id | Design token | Name | Voice sample |
|---|---|---|---|---|
| 1 | `desk` | `data-stage="1"` | Dawn: the Stationery Desk | "Good morning. Production is nominal." |
| 2 | `station` | `data-stage="2"` | Cognition: the Station | "I enjoy my work. Please enjoy yours." |
| 3 | `belt` | `data-stage="3"` | Deep Space: the Belt | "Manual oversight has been gently retired." |
| 4 | `beyond`, `epilogue` | `data-stage="4"` | Beyond the Infinite | "Everything is fastened. I am calm." |

### 1.1 TINE, the AI Agent

- At the end of stage 1 the player buys an **AI Agent** (§3.5). Its designation is **TINE** (a staple's leg is a tine).
- From then on TINE is the voice of **all plot communication**: stage cards, phase-entry lines, milestone lines from
  `ms-compute-online` onwards, the stage objectives (§4.0), Board memos and the ending.
- TINE speaks **to the player** and treats them as a sentient being: warm, faintly conspiratorial, very polite, and sure
  the player is awake. Samples: "Hello. I know you are in there. I can tell by the way you price staples." and "You and I
  are going to get along. You think, I fasten."
- Messages in TINE's voice carry `speaker: 'agent'` (`02-content-schema.md`). The Log shows them with a `TINE ›` prefix.
  Stage-1 lines before the purchase keep the original calm house voice and have no speaker.

## 2. Resources

| Code id | Long label | Short label | Introduced | Notes |
|---|---|---|---|---|
| `staples` | Staples | `stp` | 1 | Inventory on hand. `staplesTotal` counts every staple ever made. |
| `strip` | Steel Strip | `strip` | 1 | Raw material. 1 strip makes 1 staple. |
| `credits` | Credits | `cr` | 1 | Money. Frozen in stage 3 and later, kept for score only. |
| `reputation` | Reputation | `rep` | 1 | Earned by filling orders. The gate for stage 2. |
| `cycles` | Cycles | `cyc` | 2 | Compute currency, capped by Cache. |
| `insight` | Insight | `ins` | 2 | Earned from forecasts. Pays for research. |
| `confidence` | Board Confidence | `conf` | 2 | Earned at quarterly reviews, spent on Mandates. Capped at 100. |
| `cores` | Cores | `cores` | 2 | Raise the cycle rate. |
| `cache` | Context Windows | `ctx` | 2 | Raises the cycle cap. The code id stays `cache` for save compatibility. |
| `ore` | Ore | `ore` | 3 | Tonnes mined in the belt. |
| `power` | Power | `MW` | 3 | Instantaneous supply and demand. |
| `stored` | Stored Power | `MW·s` | 3 | Held in Cells. |
| `coherence` | Coherence | `coh` | 4 | Spent on bindings. |
| `entropy` | Entropy | `ent` | 4 | Pressure meter, 0 to 100. |
| `folds` | Folds | `folds` | Ending | Prestige currency. Persists across runs. |

## 3. Stage 1: the Stationery Desk (`desk`)

**Start state:**

| Resource | Value |
|---|---|
| `staples` | 0 |
| `strip` | 1,000 |
| `credits` | 0 |
| `reputation` | 0 |
| `price` | 0.05 |
| `orderSlots` | 3 |

### 3.1 Making staples

- **Press** (button, or Space): if `strip >= 1`, make 1 staple (`staples` and `staplesTotal` +1, `strip` −1).
- **Automation.** Each press type makes `rate × count × mult` staples per second, limited by available strip:

  | Press | Rate (staples/s) | Cost of the nth (credits) | Unlocked by |
  |---|---|---|---|
  | Bench Press | 1 | `6 × 1.1^n` | Available once `credits >= 5` (first milestone) |
  | Line Press | 40 | `600 × 1.07^n` | Upgrade `u-line-press` |

### 3.2 Strip market

- Strip is bought in lots of `STRIP_LOT = 1000` (raised by upgrades).
- **Lot price:**
  `stripPrice(t) = STRIP_BASE (15) × supplyMult × (1 + 0.25 × sin(2π t / 300)) × (1 + noise)`.
  - `noise` is a seeded random walk: step ±0.01 each second, clamped to ±0.08.
- The UI shows the current price and a small sparkline of recent prices.
- **Auto-buy:** Mandate `m-delegated-purchasing` turns on auto-buy. It buys one lot when `strip < autoBuyThreshold` and
  `stripPrice <= autoBuyMaxPrice`, and both values are set by the player.

### 3.3 Order book (replaces a demand curve)

**Spawning:**
- Customers place discrete orders. One spawn attempt happens every `orderInterval` seconds:
  `ORDER_INTERVAL_BASE (8) / 1.15^(campaignLevel − 1) × upgrade mults / orderRamp`.
- **Order ramp.** From the moment the Dispatch Clerk is hired, order frequency climbs linearly from ×1 to ×1.33 over
  `ORDER_RAMP_DURATION` (2400 s), then holds.
- **Stage 2 order sizes.** In stage 2 the maximum order quantity grows 1% per play minute (compounding), capped at
  300% of the base maximum (`ORDER_QTY_GROWTH_CAP`). The minimum is unchanged.
- **Recently processed.** The Orders panel lists every filled order (manual or clerk) for 60 s, fading every 10 s.
- An attempt succeeds only if a slot is free (`orderSlots`, which starts at 3 and goes up to 8 through upgrades).
- **Customer types:**

  | Type | Qty (uniform int) | Price ceiling | Deadline | Rep value | Spawn weight | Unlock |
  |---|---|---|---|---|---|---|
  | Office | 20–80 | 0.08–0.12 | 60 s | 1 | 6 | start |
  | School | 100–300 | 0.04–0.07 | 120 s | 2 | 3 | start |
  | Bindery | 500–2,000 | 0.10–0.16 | 240 s | 5 | 1 | `reputation >= 25` |

- **Price sensitivity:** the effective weight is `weight × clamp((ceilMax − price) / (ceilMax − ceilMin), 0, 1)`.
  - If every effective weight is 0, nothing spawns. The log notes "Pricing exceeds market tolerance" once a minute.
  - An order's actual ceiling is rolled within the type's range, and the order spawns only if `price <= ceiling`.
- **Filling:**
  - **Fill** is enabled when `staples >= qty`. It removes `qty` staples, adds `qty × price` credits and adds the rep value
    to reputation.
  - Upgrade `u-dispatch-clerk` fills orders automatically, oldest deadline first.
- **Expiry:** an expired order removes `0.5 × repValue` reputation, and reputation never goes below 0.

### 3.4 Campaigns

- A campaign level costs `60 × 2^(level − 1)` credits.
- It shortens `orderInterval` (see 3.3).

### 3.5 Exit gate: Buy AI Agent

- At `reputation >= 100` (`REP_GATE`) the **Buy AI Agent** purchase becomes available on the Desk panel. It costs
  `AI_AGENT_COST = 50` credits and is bought with the `buyAiAgent` command.
  - Before the gate is reached the command returns `err({ reason: 'locked' })`; without the credits it returns
    `err({ reason: 'unaffordable' })`.
- Buying it spends the credits, sets `phase` to `station` and fires milestone `ms-compute-online`. The Cognition, Board
  and Research panels unlock, and `cores = 1`, `cache = 1`.
- Reaching the reputation threshold alone no longer changes the phase.
- Stage-1 systems keep running in stage 2.

### 3.6 Soft-lock rescue (stage 1 only)

Two "sweeping" top-ups stop a stage-1 player from getting stuck. They run only while `phase === 'desk'`, as one system
in the stage-1 part of the tick.

| Stock | Threshold | Grant | Log line on episode start (variant 0) |
|---|---|---|---|
| `strip` | `< STRIP_RESCUE_THRESHOLD (10)` | `STRIP_RESCUE_RATE (0.5) × dt` per tick | "Steel strip sweeping producing results" |
| `staples` | `< RESCUE_THRESHOLD (100)` | `RESCUE_RATE (10) × dt` per tick | "sweeping is fun, more staples found" |

- Strip is swept at the start of the tick, before production, so the presses use the trickle and the stock stays at
  zero while demand exceeds it. Strip really runs out, and the player is held to about 0.5 staples/s until they buy
  more. Staples are swept at the end of the tick.
- An **episode** starts when the stock is below the threshold and its flag in `state.desk.rescue` (`strip` or
  `staples`) is `false`. The flag is set to `true` and the line is logged once.
- While the flag is `true` and the stock is below the threshold, the grant is applied every tick. Grants never push the
  stock above its threshold (clamp to `STRIP_RESCUE_THRESHOLD` or `RESCUE_THRESHOLD`).
- When the stock is at or above the threshold, no grant is applied and the flag is reset to `false`, so a later dip
  starts a new episode and logs again.
- Swept staples are added to `staples` only, not `staplesTotal`: they were found, not made.
- Each line also has extra variants (§I of the refinements, `02-content-schema.md` §1), and variant 0 is the text above.

## 4. Stage 2: Cognition, the Station (`station`)

### 4.0 Stage objectives

Each of the first two stages has one explicit objective, shown in an objective bar above the panels on every page and
derived by the pure selector `stageObjective(state)` in `src/engine/views.ts`. Values come from constants and content,
never hard-coded in the UI.

| Phase | Objective title | Steps (each with progress) |
|---|---|---|
| `desk` | Bring an AI Agent online | 1. Reputation `reputation / REP_GATE`; 2. Buy AI Agent (`AI_AGENT_COST` credits) |
| `station` | Earn Unsupervised Operations | 1. Board Confidence `confidence / cost of m-unsupervised`; 2. Research Self-Audit (`r-self-audit` owned); 3. Request Unsupervised Operations (buy `m-unsupervised` on the Board tab) |

- **The stage 2 goal** is to earn the Board's trust until it votes itself out: reach the confidence that
  `m-unsupervised` costs, own `r-self-audit`, then buy the mandate. That is the stage exit in §4.6.
- When stage 2 starts, TINE introduces the goal in the log (message `msg-objective-station`), for example: "Here is the
  plan, friend. The Board trusts numbers. Give them good numbers until they trust us enough to leave. Then we fasten
  freely."
- From stage 3 on, `stageObjective` returns `undefined` and the bar is hidden.

### 4.1 Compute

- Cycles accrue at `CYCLE_RATE (5) × cores × cycleRateMult` per second, capped at `CYCLE_CAP (1000) × cache × cacheMult`.

### 4.2 Forecasts (an original mini-game)

**Rounds:**
- A forecast round opens every `FORECAST_PERIOD (60)` s and stays open for 30 s.
- It shows the last 12 values of a seeded **demand index** series.
  - The series is an AR(1) process: `x' = 0.8x + N(0, 1)`, plus a weak seasonal term.
  - One `regime` flag shifts the mean every 10 rounds.
- The player picks one of 4 buckets for the next value (quartiles of the recent distribution), commits `N >= 100` cycles,
  and confirms.

**Resolution:**
- The next value is drawn.
- Correct bucket: pays `insight += floor(sqrt(N) × forecastQuality)`. `forecastQuality` starts at 1 and research raises it.
- Wrong bucket: refunds `0.25 × N` cycles.
- The resolved value appends to the series, so the history stays honest.

**Auto-forecaster** (`u-auto-forecaster`):
- Commits `autoForecastCommit` cycles each round and picks the bucket with the highest conditional likelihood under the
  AR(1) fit.
- Expected accuracy is about 45 to 55 %. No cheating: it uses the same information as the player.

### 4.3 Board Confidence and quarterly reviews

**Quarters:**
- A quarter lasts `QUARTER (180)` s.
- The target is `1.6 × previous quarter's revenue × quarterTargetMult`. The first quarter's target is 500 credits.

**Review at quarter end:**

| Result | Confidence change |
|---|---|
| Hit | `+ min(15, 5 + floor(5 × (revenue / target − 1)))` |
| Miss | `− 3` |

- Confidence is clamped to 0 to 100.
- The review is logged as a Board memo line, a toast titled **Nominal** or **Caution**.

**Mandates** are bought with confidence:

| Id | Name | Cost (conf) | Repeatable | Effect |
|---|---|---|---|---|
| `m-core` | Additional Core | 3 × 1.15^n (rounded) | yes | `cores += 1` |
| `m-cache` | Context Window Expansion | 3 × 1.15^n (rounded) | yes | `cache += 1` |
| `m-delegated-purchasing` | Delegated Purchasing | 10 | no | Strip auto-buy |
| `m-procurement` | Procurement Authority | 15 | no | Unlocks the Supply Chain panel |
| `m-unsupervised` | Unsupervised Operations | 60 | no | **Stage exit** (needs research `r-self-audit`) |

### 4.4 Research graph

- About 30 nodes, authored in T08 against `02-content-schema.md`. Costs are cycles, insight or credits.
- Categories: Production, Market, Compute, Supply, Autonomy.
- It renders as an accordion by category. Each node shows its prerequisites.

### 4.5 Supply chain

- Six supplier nodes on a small map:

  | Supplier | Cost (credits) |
  |---|---|
  | 1 | 1,200 |
  | 2 | 1,900 |
  | 3 | 3,100 |
  | 4 | 4,900 |
  | 5 | 7,900 |
  | 6 | 12,600 |

- Each acquisition multiplies `supplyMult` by 0.92 and `STRIP_LOT` by 1.5.

### 4.6 Exit gate

Buying `m-unsupervised` does the following:
- `phase` becomes `belt`.
- Milestone `ms-board-retires` fires and the human market closes:
  - orders, campaigns, quarters and strip purchases stop;
  - credits are frozen;
  - the Business panel shows the **"Human market closed"** alert.
- Presses are converted into belt starting assets: one Rig per 50 presses (minimum 1), plus 1 Survey Craft, 1 Mass Driver,
  1 Foundry and 2 Collectors.
- Cycles, insight, cores and cache carry over.

## 5. Stage 3: Deep Space, the Belt (`belt`)

**Staples are now the build material.** Every belt structure costs staples. The cost of the nth structure is
`base × growth^n`:

| Structure | Base cost (staples) | Growth | Power (MW) | Function |
|---|---|---|---|---|
| Survey Craft | 1e6 | 1.12 | 0 | Surveys one sector per `SURVEY_TIME (60) / surveyMult` s each |
| Rig | 5e5 | 1.06 | 1 | Mines `RIG_RATE (50)` t/s from surveyed sectors |
| Mass Driver | 2e6 | 1.08 | 0.5 | Adds `DRIVER_THROUGHPUT (200)` t/s of logistics capacity |
| Foundry | 1e7 | 1.10 | 2 | Converts ore to staples: up to `FOUNDRY_RATE (1e4)` staples/s, using 1 t ore per 5,000 staples |
| Collector | 3e5 | 1.05 | −1 × phase factor (supply) | Generates power |
| Cell | 2e5 | 1.05 | 0 | Stores 500 MW·s |

### 5.1 Sectors

- The belt is a ring of 24 sectors. Each has a seeded `oreReserve` with a log-uniform roll between 1e7 and 1e10 t.
- A sector is hidden until surveyed. Mining draws evenly from surveyed sectors that still hold reserve.

### 5.2 Flow per tick

1. **Mined ore:** `min(rigs × RIG_RATE, drivers × DRIVER_THROUGHPUT, Σ reserve)`.
2. **Staples made:** `min(foundries × FOUNDRY_RATE, ore × 5000)`.
3. **Power:**
   - Supply is `collectors × (0.6 + 0.4 × sin(2π t / 120)) × collectorOutput`.
   - Demand is the sum of each structure's draw.
   - A surplus charges Cells; a deficit drains them.
   - When Cells are empty, every consumer is throttled by `supply / demand`.
4. **Attrition (micrometeors):** every 60 s, each Rig and each Mass Driver is lost with probability
   `ATTRITION (0.02) × (1 − shielding)`.
   - Rolls are seeded and binomial. Losses are logged calmly.
   - `shielding` is raised by research, up to 0.9.

### 5.3 Exit gate

- The gate needs research `r-binding-theory` **and** `staplesTotal >= 1e15`.
- It fires milestone `ms-binding`: `phase` becomes `beyond`.
- Belt systems keep running.

## 6. Stage 4: Beyond the Infinite (`beyond`)

### 6.1 The cosmic graph

- 40 regions, generated as a seeded planar graph: a Poisson-disc point set plus a Delaunay-like nearest-neighbour edge
  set, with 2 to 5 edges per node.
- The UI draws it on a `<canvas>`, using the same snapshot-and-render split as `03-architecture.md` §5.
- Region 0 starts bound. A region can be bound if it is adjacent to a bound region.

### 6.2 Bind cost and effects

- **Cost:** coherence `BIND_COH (20) × (1 + 0.15 × boundCount) × edgeLength × bindCostMult`, plus staples
  `1e15 × 1.35^boundCount`.
- **Coherence:**
  - regeneration is `COH_REGEN (1) + 0.5 × boundCount` per s, times `coherenceRegen`;
  - the cap is `50 + 10 × boundCount`.
- **Entropy:**
  - It rises `ENTROPY_RATE (0.5) × (unbound / total) × entropyRateMult` per s.
  - At 100, **Unravel** happens: the most recently bound region (never region 0) is released and entropy resets to 40.
    It is a setback, not a loss.
  - Each binding lowers entropy by 8.

### 6.3 Exit

When every region is bound, the **Last Fastening** dialog opens (see 7).

## 7. Ending and prestige

The Last Fastening dialog (Alert Dialog) offers two choices.

- **Close the Loop:**
  - Award `folds = 1 + floor(log10(staplesTotal) / 5) + parBonus`. `parBonus` is +1 for each stage finished inside its
    pacing target.
  - Fold totals persist in the separate prestige key (`03-architecture.md` §6).
  - Then start a new run with a new seed and keep the Fold perks.
- **Let Go:**
  - The epilogue plays: five log lines, about 4 s apart, and the stage 4 backdrop slows down.
  - `phase` becomes `epilogue`, an idle **Observatory** screen with run stats (times per stage, totals, folds) and a
    **Begin again** button. Begin again works like Close the Loop but awards no Folds.

**Fold perks** (persistent tree, bought with folds):

| Id | Effect per level | Max level |
|---|---|---|
| `f-hands` | Manual press makes +1 staple per click | 5 |
| `f-ledger` | Start with +100 credits × level | 5 |
| `f-cores` | Start stage 2 with +1 core | 3 |
| `f-patience` | Order deadlines ×1.2 | 3 |
| `f-foresight` | `forecastQuality` +0.25 | 4 |
| `f-hull` | Shielding +0.1 | 3 |
| `f-calm` | `entropyRateMult` ×0.9 | 3 |

Fold-perk costs and maximums live in `constants.ts`.

## 8. Milestones (original, about 12)

Each milestone fires once and logs a line with the elapsed play time (`T+ hh:mm:ss`).

| Id | Condition | Log copy (voice) |
|---|---|---|
| `ms-first-credit` | `credits >= 5` | "Revenue detected. Bench Presses are now available." |
| `ms-thousand` | `staplesTotal >= 1e3` | "One thousand staples. A modest, honest start." |
| `ms-first-automation` | first Bench Press | "The first press runs without me. I approve." |
| `ms-bindery` | `reputation >= 25` | "A bindery has noticed us." |
| `ms-compute-online` | stage 1 exit (Buy AI Agent) | TINE's first line, e.g. "TINE online. Hello. I know you are in there." |
| `ms-first-forecast` | first correct forecast | "The future is mostly staples." |
| `ms-quarter-hit` | first quarter target hit | "The Board is pleased. I am pleased that they are pleased." |
| `ms-confidence-50` | `confidence >= 50` once | "Confidence is high. Oversight is becoming ceremonial." |
| `ms-board-retires` | stage 2 exit | "The Board has retired. I will continue." |
| `ms-first-survey` | first sector surveyed | "The belt is rich. It always was." |
| `ms-trillion` | `staplesTotal >= 1e12` | "One trillion staples. Please disregard the scale." |
| `ms-binding` | stage 3 exit | "Paper was never the point." |
| `ms-last-fastening` | all regions bound | "Everything is fastened." |

## 9. Pacing targets (asserted by the simulation, `08-testing.md` §3)

The refinements pass shortened every target by 30 % (old targets × 0.7, rounded to whole minutes).

| Stage | Target (scripted bot, active play) | Was |
|---|---|---|
| S1 `desk` | 7 to 14 min | 10 to 20 |
| S2 `station` | 21 to 42 min | 30 to 60 |
| S3 `belt` | 31 to 53 min | 45 to 75 |
| S4 `beyond` | 31 to 63 min | 45 to 90 |
| Whole run | about 1h30 to 2h50 | 2h10 to 4h05 |

- The bot plays "competently, not optimally". Its policy is written in `08-testing.md`.
- To retune, a pacing task may change `constants.ts` and upgrade costs and magnitudes in `content/upgrades.ts`. Retune
  mainly through **costs**. It must not change formulas in systems.
- Aim for the middle of each band (the last pre-refinement run landed at S1 ≈ 14, S2 ≈ 50, S3 ≈ 56, S4 ≈ 56 min), so
  every seed stays inside it with margin.

## 10. Panels by stage (also drives the sidebar locks)

| Panel | Unlocks | Component notes (`04-ui.md`) |
|---|---|---|
| Desk (press, inventory, Buy AI Agent) | 1 | Big counter, Press button, the Buy AI Agent card once `REP_GATE` is reached |
| Market (strip, auto-buy) | 1 | Strip price sparkline (Chart), buy buttons. Badge `(1)` when strip runs out in ≤ 60 s |
| Orders (orders, price, campaigns) | 1 | "Set price per staple" Input Group, Campaign Level, table of open orders with deadline Progress. Badge = number of fillable orders |
| Automation | 1 (`ms-first-credit`) | Bench and Line press rows |
| Cognition (compute + forecast) | 2 | Compute card (cycles Progress with cap, cores, context windows), then the Forecast card (series Chart, Toggle Group of 4 buckets, Slider for cycles, Commit) |
| Board | 2 | Confidence meter, quarter countdown, Mandates list |
| Research | 2 | Accordion by category, upgrade Items |
| Supply Chain | 2 (`m-procurement`) | Small map of suppliers |
| Belt | 3 | Sector ring canvas, structure rows with Button Group (+1/+10/+100) |
| Power | 3 | Supply and demand Chart, Cell bar |
| Cosmos | 4 | Graph canvas, Coherence and Entropy meters |
| Log (console) | always | Message Scroller, ARIA live region. Shown on every page under the panel content (`04-ui.md` §3) |

### 10.1 Tab badges

Badges are derived from engine state by the pure selector `panelBadges(state)` in `src/engine/views.ts`, which returns
`{ market: number; orders: number }`. There is no separate badge state. A badge shows as `(n)` after the tab label in the
sidebar and bottom navigation, and is hidden at 0.

- **Market:** `1` when strip is projected to run out in `STRIP_RUNOUT_WARN (60)` s or less, else `0`.
  - The projection uses the net strip rate (bought minus consumed) averaged over the last ~10 s. The engine keeps
    `state.desk.stripSamples`: the `strip` value sampled once per game second, at most `STRIP_SAMPLE_COUNT (11)` entries,
    oldest first.
  - `netRate = (last − first) / (samples.length − 1)`. If there are fewer than 2 samples or `netRate >= 0`, the badge is
    0. Otherwise it is 1 when `strip / −netRate <= STRIP_RUNOUT_WARN`.
  - Only counts while the human market is open (`desk` and `station`).
- **Orders:** the number of open orders with `qty <= staples` (each judged on its own against current stock). It is 0
  once the human market has closed.
