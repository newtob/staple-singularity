# T18 Panels UI: Orders moves, Cognition tab, Buy AI Agent (Refinements wave 2)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `01-game-design.md` §3.5 and §10, `04-ui.md` §3 and
§5, `08-testing.md` §5.3 and §5.4, and `design/component-map.md`. Runs after T15 has merged (the `buyAiAgent` command
exists).

Covers refinements sections B.6, B.7, D.9 (UI) and G.

## Refinements sections (copied from `specs/tasks/refinements.md`)

> **B.6** Move the price selector from Market to Orders and rename it **"Set price per staple"**.
> **B.7** Move **Campaign Level** from Market to Orders.
>
> **D.9** At the end of Stage 1, add a purchase called **"Buy AI Agent"** that costs **50 credits**. Buying it ends
> Stage 1 and starts Stage 2.
>
> **G.15** Combine the **Compute** and **Forecast** tabs into one, since they overlap. Keep every control from both.
> Decide the merged tab's name and layout in `specs/04-ui.md`, and migrate any badges, e2e tests and copy that reference
> the old tabs.

Decision already made in the specs: the merged tab is **Cognition** (`id: 'cognition'`, CPU icon). Its page stacks the
Compute card above the Forecast card (two columns from `xl`), keeps every control and `data-testid` of both, and a stored
`activePanel` of `compute` or `forecast` maps to `cognition`.

## Owns
`src/ui/panels/*` except `Log.svelte`, `src/ui/shell/panels.ts`, `src/ui/shell/PanelView.svelte`,
`src/ui/shell/ui-state.svelte.ts` and `src/ui/persistence.ts` (only for the `activePanel` mapping),
`e2e/support/game.ts`, `e2e/logic-stage1.spec.ts` (existing tests), `e2e/logic-stage2.spec.ts`,
`e2e/logic-stage3.spec.ts`, `e2e/logic-stage4-ending.spec.ts`, `e2e/persistence.spec.ts` and `e2e/deployed.spec.ts`.

**Do not touch** `Header.svelte`, `Sidebar.svelte`, `BottomNav.svelte`, `App.svelte`, `Log.svelte` or `app.css` (T17
owns them and runs in parallel). T17 also adds a new `describe` block to `logic-stage1.spec.ts`; keep your edits to the
existing tests so the merge is clean.

## Do
1. **Orders page:** move the price Input Group (label **"Set price per staple"**, keep `price-input`) and the Campaign
   Level control (keep `buy-campaign`) from Market (and Desk, if the price lives there) to Orders, above the table.
   Market keeps strip buying, the sparkline and auto-buy.
2. **Cognition:** replace the `compute` and `forecast` panel entries with `cognition`; a new
   `src/ui/panels/Cognition.svelte` composes the Compute and Forecast cards. Map a stored `compute`/`forecast`
   `activePanel` to `cognition`. Update the Research category label if it says "Cache".
3. **Buy AI Agent card** on the Desk once `reputation >= REP_GATE` in `desk`: a short pitch in TINE's voice (take the
   copy from the `msg-ai-agent-bought` message or a short line in the component), cost `50 cr` via `CostTag`, Button
   `data-testid="buy-ai-agent"` disabled when unaffordable, dispatching `buyAiAgent`. Before the gate, show reputation
   progress towards `REP_GATE`.
4. **e2e:** update every `openPanel("compute" | "forecast")` to `cognition`, the price and campaign tests to open
   Orders, the deployed smoke panel list, and the stage-1 gate test (`08-testing.md` §5.4: fill → `buy-ai-agent` →
   stage 2, Cognition unlocked).

## Rules (repeat of the ground rules)
- Read `specs/00-ground-rules.md` first.
- Strict TypeScript: `type` not `interface`; no `enum`, `any`, `as` (except `as const`) or `!`.
- The UI changes state only through commands (`dispatch`). Labels come from `labels.ts`.
- Never push. Never read or commit `.env*` or `.vercel/`. Conventional Commits. Branch named `feat/panels-refinements`.
- Run git only inside your worktree; never check out branches in the main repo.

## Done when
- `just check`, `just test`, `just build` and `just e2e` pass (if an e2e failure is clearly in T17's scope, report it).
- No horizontal scroll at 360 px; axe passes.
- Report: files changed, commands run with results, deviations.
