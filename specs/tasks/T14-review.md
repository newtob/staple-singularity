# T14 Review (Wave 5, last)

**Model:** Sonnet (latest), worktree. **Read:** every spec.

## Owns
Fixes for review findings, anywhere. Keep each fix minimal, and note any file owned by another task in the report.

## Do
1. Run the `code-review` skill at **high** on the full branch diff against `main`, then the `security-review` skill.
2. Fix confirmed findings. Re-run `just ci` and `just e2e`.
3. Run the security verification in `08-testing.md` §7 and paste the outputs.
4. Check every spec "Done when" line across T01 to T13, and list any that are not met.

## Done when
- `just ci` passes, and `just e2e` passes.
- The report lists findings: fixed, skipped with reason, or not needing a change.
