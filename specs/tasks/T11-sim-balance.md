# T11 Simulation and balance (Wave 4)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `01-game-design.md` §9, and `08-testing.md` §2
and §3.

## Owns
`tests/sim/**`, `tests/fixtures/make-fixtures.ts`, `e2e/fixtures/*.ss1`, and tuning edits to
`src/engine/constants.ts` and upgrade magnitudes in `src/engine/content/upgrades.ts` (numbers only).

## Do
1. Write the bot policy exactly as in §3. Write the pacing test for seeds 1 to 3, the softlock guard, and the
   `sim-report.json` output.
2. Tune constants until every stage meets its pacing target for all three seeds:
   - S1 10–20 min;
   - S2 30–60 min;
   - S3 45–75 min;
   - S4 45–90 min.
   Change numbers only, never formulas. Record each tuning step (constant, old, new, why) in the report.
3. Set the golden determinism hash for seed 42.
4. Generate the e2e fixtures (`desk`, `station`, `belt`, `beyond`, `last-fastening`), plus the near-gate variants that
   the Playwright suites need (`desk-rep99`, `desk-order-expiring`, `station-quarter-end`, `belt-pre-binding`). Commit
   them.

## Done when
- `pnpm -s sim` passes for all seeds within the time limit, and the pacing table is pasted in the report.
- `pnpm -s test` passes.
- `just fixtures` regenerates byte-identical fixtures.
