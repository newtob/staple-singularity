# T20 Gates: validate and fix (Refinements wave 4)

**Model:** Sonnet (latest), worktree on the integration branch after T19. **Read:** `00-ground-rules.md`,
`specs/tasks/refinements.md` in full, and `08-testing.md`.

## Do
1. Run `just sync`, `just ci`, `just e2e` and `bash scripts/ci/originality-check.sh`.
2. Fix any failure with the smallest change that keeps the spec intact. If a fix would change the specs' design
   decisions, stop and report instead.
3. Check the refinements acceptance list item by item (A–J) against the running app and the tests, and list any gap.
4. Return the **actual tail output** of each command (the summary lines showing pass counts), not a paraphrase.

## Rules (repeat of the ground rules)
- Strict TypeScript: `type` not `interface`; no `enum`, `any`, `as` (except `as const`) or `!`.
- Engine purity: no DOM or Svelte in `src/engine/`; deterministic; seeded RNG only.
- Never push. Never read or commit `.env*` or `.vercel/`. Conventional Commits. Branch named `fix/refinements-gates`.
- Run git only inside your worktree; never check out branches in the main repo.

## Done when
`just ci`, `just e2e` and the originality check all pass, with their output in the report.
