# T08 Content (Wave 3)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md` §1, `01-game-design.md` in full,
`02-content-schema.md` in full, and `design/DESIGN.md` "Voice and copy".

## Owns
`src/engine/content/{upgrades,mandates,milestones,labels,messages,folds}.ts`, `tests/content/**`.

## Do
1. Write about 70 upgrades to the quotas in §3, including every required id.
   - Titles and descriptions are original, calm and clinical.
   - Use only the Condition and Effect kinds from the schema.
2. Write the mandates (§4.3), milestones (§8, using the exact ids), the labels table (§2) and the Fold perks (§7).
3. Write messages: every milestone line, the review memos (hit and miss), attrition, unravel, the stage-transition
   cards, the five epilogue lines, the glitch advisory and the "while you were away" line.
4. Write the content tests from `08-testing.md` §3: schema, unique ids, references, no cycles, reachability, required
   ids and evaluate fuzz.

## Done when
- `pnpm -s test --project content` passes.
- `bash scripts/ci/originality-check.sh` passes.
- The report includes a table of upgrade counts per category and phase.
