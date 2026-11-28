# T07 Stage 1–2 systems (Wave 3)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `01-game-design.md` §3 and §4,
`02-content-schema.md` §2, `03-architecture.md` §2, §3 and §8, and `08-testing.md` §2.

## Owns
`src/engine/systems/{production,market,orders,campaigns,compute,forecast,board,research,supply,milestones}.ts`, the
matching command handlers in `commands.ts` (only the cases for these systems), and `tests/unit/systems/stage12/**`.

## Do
1. Implement every formula in §3 and §4 exactly, with constants from `constants.ts`, values from `stats` (no upgrade
   ids), and RNG streams `orders`, `market` and `forecast`.
2. Implement the stage exits: stage 1 to 2 at `REP_GATE`, and stage 2 to 3 on `m-unsupervised`, including the asset
   conversion and the market close.
3. Implement milestone evaluation, data-driven from `content/milestones.ts`. If T08 has not merged, use a local typed
   stub list and note it in the report.
4. Write table-driven tests for every formula and command error path.

## Done when
- `pnpm -s test` passes, and `pnpm -s lint` and `pnpm -s check` pass.
- Coverage of these files is at least 90 %.
