# T09 Stage 3–4 systems, ending, prestige (Wave 3)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `01-game-design.md` §5, §6 and §7,
`02-content-schema.md` §2, `03-architecture.md` §2, §3, §5 and §6, and `08-testing.md` §2.

## Owns
`src/engine/systems/{belt,logistics,power,attrition,cosmos,entropy,ending,prestige}.ts`, `src/engine/views.ts`
(`beltView` and `cosmosView` render snapshots), the matching command handlers in `commands.ts`, and
`tests/unit/systems/stage34/**`.

## Do
1. Sectors: seeded generation and survey. Mining and logistics limits, foundry conversion, power with orbital phase,
   cells and throttling, and binomial attrition with shielding.
2. The `beyond` exit gate (`r-binding-theory` plus `staplesTotal`).
3. Cosmos: seeded planar graph generation (deterministic, 2 to 5 edges per node, connected), binding cost, coherence
   regeneration and cap, and entropy with unravel.
4. Ending:
   - Last Fastening event;
   - `chooseEnding` loop: the folds formula, then a prestige update and a new run;
   - `chooseEnding` letGo: the epilogue, then the `epilogue` phase and Observatory stats;
   - Fold perk purchase.
5. Write tests, including graph properties over 50 seeds (connected, degree bounds, no crossing edges).

## Done when
- `pnpm -s test` passes, and `pnpm -s lint` and `pnpm -s check` pass.
- Coverage of these files is at least 90 %.
