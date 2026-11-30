# 03. Architecture

## 1. Layout

```
staple-singularity/
  AGENTS.md  CLAUDE.md  README.md  CREDITS.md  SECURITY.md  CONTRIBUTING.md
  package.json  pnpm-lock.yaml  .npmrc  .nvmrc  justfile  prek.toml  biome.json
  tsconfig.json  tsconfig.build.json  vite.config.ts  vitest.config.ts  playwright.config.ts
  svelte.config.js  components.json  vercel.ts
  index.html
  public/                       # favicons only (WebP), see 07-vercel.md §6
  src/
    main.ts                     # mounts App.svelte
    app.css                     # Tailwind v4 + shadcn theme + stage tokens
    engine/                     # pure TS, no DOM/Svelte
      result.ts  errors.ts  rng.ts  constants.ts  phase.ts
      state.ts                  # GameState, createInitialState(seed, prestige)
      commands.ts               # Command union + dispatch(state, cmd, ctx): Result
      tick.ts                   # tick(state, dt, ctx) orchestrator
      hash.ts                   # stable state hash for determinism tests
      systems/
        production.ts market.ts orders.ts campaigns.ts          # stage 1
        compute.ts forecast.ts board.ts research.ts supply.ts   # stage 2
        belt.ts logistics.ts power.ts attrition.ts              # stage 3
        cosmos.ts entropy.ts                                    # stage 4
        milestones.ts ending.ts prestige.ts
      content/
        types.ts interpret.ts upgrades.ts mandates.ts milestones.ts labels.ts messages.ts folds.ts
      save/
        schema.ts serialize.ts migrate.ts
    ui/
      App.svelte
      game.svelte.ts            # runes store: loop, snapshot, dispatch
      loop.ts                   # rAF fixed-step driver + offline catch-up
      persistence.ts            # localStorage adapter (try/catch), autosave
      glitch.ts                 # port of design/glitch.js
      about.ts                  # BRAND, CREDITS_URL
      assets/images.ts          # Vercel Blob URL manifest (07-vercel.md §6)
      format/numbers.ts
      components/ui/…           # shadcn-svelte generated components
      panels/ Desk.svelte Market.svelte Orders.svelte Automation.svelte Compute.svelte Forecast.svelte
              Board.svelte Research.svelte Supply.svelte Belt.svelte Power.svelte Cosmos.svelte
              Log.svelte Ending.svelte Observatory.svelte Settings.svelte
      shell/ Sidebar.svelte Header.svelte Eye.svelte Backdrop.svelte
  tests/                        # Vitest: unit, content, sim, determinism, save
    sim/ fixtures/
  e2e/                          # Playwright
  scripts/ hooks/ ci/ vercel-ignore.sh blob-upload.sh
  specs/  design/
```

## 2. State

```ts
export type GameState = {
  readonly version: 1;
  seed: number;
  rngState: RngState;             // serialisable PRNG state (several named streams)
  t: number;                      // game seconds elapsed (tick count × 0.1)
  phase: Phase;
  phaseStartedAt: Record<Phase, number | undefined>;
  res: Record<ResourceId, number>;
  stats: Record<StatKey, number>; // defaults from constants.ts
  features: Partial<Record<FeatureId, true>>;
  owned: Partial<Record<UpgradeId, number>>;      // level (1 for one-shot)
  milestones: Partial<Record<MilestoneId, number>>; // t when fired
  desk: { price: number; bench: number; line: number; campaignLevel: number; stripPriceNoise: number;
          orders: Order[]; nextOrderIn: number; nextOrderId: number; autoBuy: { threshold: number; maxPrice: number } };
  station: { forecast: ForecastState; quarter: { endsAt: number; revenue: number; target: number; lastRevenue: number };
             suppliers: boolean[] };
  belt: { sectors: Sector[]; counts: Record<StructureId, number>; nextAttritionAt: number };
  cosmos: { regions: Region[]; edges: Edge[]; bound: number[] };
  log: LogEntry[];                // ring buffer, max 200
  ending: { choice: 'loop' | 'letGo' | undefined };
  play: { activeSeconds: number; glitchElapsedMs: number };
};
```

**Refinements additions (save version 2):**

```ts
desk: { …; rescue: { strip: boolean; staples: boolean }; stripSamples: number[] };
log: LogEntry[];   // LogEntry gains `variant?: number` (index into the message pool)
rngState: RngState; // STREAM_NAMES gains 'messages', appended LAST so the other streams keep their seeds
```

- `GameState.version` and `SAVE_VERSION` become `2`. `MIGRATIONS[1]` adds `desk.rescue = { strip: false, staples:
  false }`, `desk.stripSamples = []` and `rngState.messages` (derived from `seed` exactly as `seedStreams` would), and
  sets `version: 2`.
- `stripSamples` is pushed once per whole game second in the stage-1 systems (while the human market is open) and
  trimmed to `STRIP_SAMPLE_COUNT`.

- **Prestige** (`{ folds: number; perks: Record<FoldPerkId, number>; runs: number }`) is **not** part of `GameState`. It
  is passed into `createInitialState` and saved under its own key.
- **Mutation in the hot path:** `tick` and `dispatch` mutate the state they receive, for speed. Callers that need
  immutability (tests, UI snapshots) clone first. Everything else in the engine is pure.

## 3. Engine API

```ts
export type EngineCtx = { readonly rng: Rng; readonly emit: (e: EngineEvent) => void };
export function tick(state: GameState, dt: number, ctx: EngineCtx): void;          // dt is always TICK = 0.1
export function dispatch(state: GameState, cmd: Command, ctx: EngineCtx): Result<void, CommandError>;
export type EngineEvent =
  | { kind: 'milestone'; id: MilestoneId } | { kind: 'phase'; from: Phase; to: Phase }
  | { kind: 'log'; message: MessageId; params?: Record<string, string | number> } | { kind: 'ending' };
```

**Selectors** (pure, in `src/engine/views.ts`, read by the view model): `panelBadges(state)`
(`01-game-design.md` §10.1) and `stageObjective(state)` (§4.0).

**`tick` order:**
1. Stage 1 systems, if the phase is `desk` or `station` (the soft-lock rescue runs here, `desk` only).
2. Stage 2 systems, if the phase is `station` or later and the system is still running.
3. Belt systems.
4. Cosmos systems.
5. Milestones.
6. Phase transitions.
7. `t += dt`.

Systems early-return when their phase is inactive.

**Commands** form a discriminated union:
- `press`, `setPrice`, `buyStrip`, `setAutoBuy`, `fillOrder`, `buyCampaign`, `buyPress`, `buyAiAgent`;
- `noteGlitch`: the UI dispatches it after a glitch at stages 2 and 3. The engine appends `msg-glitch-advisory` (variant
  from the `messages` stream) and emits it as a `log` event; the UI shows that line as the Advisory toast. It returns
  `err({ reason: 'locked' })` outside `station` and `belt`;
- `commitForecast`, `buyUpgrade`, `buyMandate`, `acquireSupplier`;
- `build` (`structure`, `qty`), `bindRegion`;
- `chooseEnding`, `buyFoldPerk`, `beginAgain`.

## 4. Loop (`src/ui/loop.ts`)

- **Fixed step:** `TICK = 0.1` s of game time. The driver uses `requestAnimationFrame` with an accumulator and caps
  catch-up at 50 ticks per frame.
- **Offline catch-up:**
  - On load, and when `visibilitychange` makes the page visible, compute the elapsed wall time since `savedAt` or since
    the tab was hidden.
  - Simulate it in 1 s coarse steps (call `tick` 10× per step; it is pure maths), capped at 8 h.
  - Run it inside a chunked `while` loop that yields every 50 ms, while the Skeleton "Recalibrating…" shows.
  - Afterwards a toast reports "While you were away: +X staples".
- **Snapshot:** the UI reads a ≈10 Hz snapshot (`$state` holding a shallow view model built by `toView(state)`), never
  the live engine object.
- **Autosave:** every 25 s of game time, and on `visibilitychange: hidden` and `pagehide`.
- **Play time:** `play.activeSeconds` advances only while the tab is visible and not paused. The glitch cadence uses it
  (`04-ui.md` §4).

## 5. Canvas views

- Belt and Cosmos are drawn on a `<canvas>` from a render snapshot (`beltView(state)`, `cosmosView(state)`). There is no
  simulation code in the components.
- Each canvas has a text alternative: a visually hidden table of sectors or regions with the same data.

## 6. Save format

| Key | Contents |
|---|---|
| `staple-singularity:save` | `SaveFile = { version: number; savedAt: number; state: GameState }` |
| `staple-singularity:prestige` | `{ version: number; folds; perks; runs }` |

- Every `localStorage` access goes through `persistence.ts`, wrapped in try/catch. On a failure the game runs on, and a
  toast says saving is unavailable.
- **Schemas:**
  - `SaveFileSchema` (Zod) validates everything read from storage or imported.
  - `migrate(raw)` upgrades by `version`, and there is one test per migration.
- **Export and import:**
  - Format: base64 of the JSON with a `SS1:` prefix.
  - Import goes through the same schema and migration path. Invalid input returns `Result.err` and shows a Fault toast.
  - Import is also the fixture path for Playwright (`08-testing.md` §5).
- **Settings:**
  - Reset run: keeps prestige.
  - Wipe everything: clears both keys, behind an Alert Dialog confirmation.

## 7. Numbers (`src/ui/format/numbers.ts`)

- **Range:** doubles reach about 1e30 in normal play, so no big-number library is needed.
- **Formatting rules:**
  - Below 1e6: comma-grouped, with 2 decimals for credits.
  - From 1e6 up: short scale (`1.23 million` in long form, `1.23M` in short form) through decillion, then scientific
    notation.
- Unit tests cover the boundaries, negatives, `NaN` (shown as `—`) and `Infinity`.

## 8. Decisions on purpose

- **One phase union.** Systems check `phase`, never a set of booleans.
- **Content is data:** conditions and effects are declarative (`02-content-schema.md`).
- **Seeded RNG streams:** `orders`, `market`, `forecast`, `belt` and `cosmos`. Adding a draw to one system does not shift
  the others.
- **No timers in the engine.** All periodic behaviour uses `t` comparisons (`nextOrderIn`, `quarter.endsAt`,
  `nextAttritionAt`).
