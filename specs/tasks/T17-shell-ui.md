# T17 Shell UI: top bar, badges, layout, objective, glitch toast (Refinements wave 2)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `04-ui.md` §3 and §4, `01-game-design.md` §1.1,
§4.0 and §10.1, `08-testing.md` §5.3 and §5.4, and `design/DESIGN.md`. Runs after T15 has merged (the selectors
`panelBadges`, `stageObjective` and the `noteGlitch` command exist).

Covers refinements sections A (UI), B.5, C, H (objective UI) and I (glitch toast wiring).

## Refinements sections (copied from `specs/tasks/refinements.md`)

> **A. Tab badges (left nav)**
> 1. Show a count badge such as `(1)` on a tab when it needs attention, and hide it at zero.
> 2. Market: show `(1)` when steel strips are projected to run out in 60 seconds or less. Use the net rate averaged
>    over about the last 10 seconds.
> 3. Orders: show how many open orders can be fulfilled right now from current staple stock.
> 4. Derive badge counts from engine state through a pure selector, with no separate badge state.
>
> **B.5** Show Money in the top bar, to the right of "ALL SYSTEMS NOMINAL". Use the existing currency format, in compact
> form for large values.
>
> **C.8** The log appears on every page and fills the remaining height. On short pages it sits at the bottom of the
> viewport (sticky-footer behaviour, e.g. `margin-top: auto`). On pages with a lot of content it sits below the content,
> and the player scrolls down to it.
>
> **H.16** Show [the Stage 2 goal] in the UI (for example a visible objective with progress).
>
> **I.18** The glitch toast uses 20 variants chosen deterministically with the seeded RNG.

## Owns
`src/ui/shell/Header.svelte`, `src/ui/shell/Sidebar.svelte`, `src/ui/shell/BottomNav.svelte`, `src/ui/App.svelte`,
`src/ui/panels/Log.svelte`, a new `src/ui/shell/Objective.svelte`, `src/app.css` (layout rules only),
`src/ui/view-model.ts` (shell fields only, if T15 did not already expose them), and the e2e specs `design.spec.ts`,
`a11y.spec.ts` and the new shell tests in `logic-stage1.spec.ts` (badges, top bar, log-on-every-page).

**Do not touch** `src/ui/shell/panels.ts`, `src/ui/shell/PanelView.svelte`, `src/ui/panels/*` other than `Log.svelte`,
or `e2e/support/game.ts` — T18 owns them and runs in parallel. Badge rendering keys off panel ids `market` and
`orders`, which do not change.

## Do
1. **Top bar money** (`04-ui.md` §3): `data-testid="topbar-credits"`, compact currency format via the existing
   formatter, right of the clock, fits at 360 px with no horizontal scroll.
2. **Badges** in Sidebar and BottomNav from `panelBadges` via the view model: `(n)`, `data-testid="badge-<panel>"`,
   hidden at 0, count in the accessible name.
3. **Layout:** the Log is rendered once in the shell below the panel content on every page and fills the remaining
   height (sticky footer, `margin-top: auto`). On long pages it follows the content. Keep `role="log"` and
   `aria-live="polite"`. Render `TINE ›` before lines whose message has `speaker: 'agent'`.
4. **Objective bar** (`data-testid="objective"`) from `stageObjective`, shown above panel content while defined: title,
   steps with a check or small Progress and `n / target`.
5. **Glitch toast:** remove the hard-coded `ADVISORY` string in `App.svelte`. After a glitch at stages 2 and 3 dispatch
   `noteGlitch` and toast the text of the logged line. Stage 4 stays silent. Keep the existing design test for the toast
   passing.
6. **e2e:** add the shell tests listed in `08-testing.md` §5.4 for `logic-stage1.spec.ts` (badges, top bar, log on every
   page) in a new `describe` block, using the existing helpers. Navigate with `page.getByTestId("sidebar-<id>")` if a
   helper you need is in `e2e/support/game.ts` (owned by T18).

## Rules (repeat of the ground rules)
- Read `specs/00-ground-rules.md` first.
- Strict TypeScript: `type` not `interface`; no `enum`, `any`, `as` (except `as const`) or `!`.
- The UI changes state only through commands (`dispatch`). No engine logic in components.
- Never push. Never read or commit `.env*` or `.vercel/`. Conventional Commits. Branch named `feat/shell-refinements`.
- Run git only inside your worktree; never check out branches in the main repo.

## Done when
- `just check`, `just test`, `just build` and `just e2e` pass (if an e2e failure is clearly in T18's scope, for example a
  moved control, report it rather than fixing T18's files).
- No horizontal scroll at 360 px; axe passes.
- Report: files changed, commands run with results, deviations.
