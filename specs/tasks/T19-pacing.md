# T19 Pacing retune (Refinements wave 3)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `01-game-design.md` §9 (and the sections for the
costs you change), and `08-testing.md` §3. Runs after T15 to T18 have merged.

Covers refinements section J.

## Refinements section (copied from `specs/tasks/refinements.md`)

> **J.19** The game plays for too long. Shorten every play-time expectation by 30%, mainly by retuning costs. Update the
> pacing targets in the specs, retune the content data, and make `just sim` pass against the new targets.

The spec targets are already updated (`01-game-design.md` §9): S1 7–14, S2 21–42, S3 31–53, S4 31–63 game minutes.

## Owns
`src/engine/constants.ts` (numbers only), costs and effect magnitudes in `src/engine/content/upgrades.ts`,
`tests/sim/run.ts` (`PACING`), `tests/sim/pacing.test.ts` if needed, `e2e/fixtures/*` (regenerated), and any unit or
e2e assertion that hard-codes a retuned number. If you change a constant whose value appears in `specs/01-game-design.md`
(for example a cost formula's base), update that number in the spec too.

## Do
1. Set `PACING` in `tests/sim/run.ts` to the new targets.
2. Retune, **mainly through costs** (press, campaign, supplier, mandate, research, belt structure and bind costs), aiming
   for the middle of each band on seeds 1, 2 and 3. Do not change formulas in `src/engine/systems/`. Do not change
   `AI_AGENT_COST`, `RESCUE_*` or `REP_GATE`.
3. Run `just sim` until every seed passes with margin. Then `just fixtures` and fix any e2e or unit test that depended on
   an old number.
4. Put the before/after pacing table in your report.

## Rules (repeat of the ground rules)
- Read `specs/00-ground-rules.md` first.
- Strict TypeScript: `type` not `interface`; no `enum`, `any`, `as` (except `as const`) or `!`.
- Engine purity: no DOM or Svelte in `src/engine/`; deterministic; seeded RNG only.
- Never push. Never read or commit `.env*` or `.vercel/`. Conventional Commits. Branch named `perf/pacing-retune`
  (or `feat/pacing-retune`).
- Run git only inside your worktree; never check out branches in the main repo.

## Done when
- `just ci` passes (including `just sim` against the new targets) and `just e2e` passes.
- Report: files changed, commands run with results, the pacing table, deviations.
