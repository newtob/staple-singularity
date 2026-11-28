# T02 Hooks and secret scanning (Wave 2)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md` §1 and §4, `05-repo-tooling.md` §7, §8, §10
and §11, and `06-ci-security.md` §3.

## Owns
`prek.toml`, `scripts/hooks/secret-scan.sh`, `scripts/hooks/secret-scan.bat`, `scripts/hooks/svelte-check.sh`,
`scripts/ci/secrets-full.sh`, `scripts/ci/originality-check.sh`, `scripts/ci/engine-purity.sh`, `.claude/settings.json`,
`.env.template`, `tests/scripts/*.bats` (except `vercel-ignore.bats`).

## Do
1. Copy the vault scripts from `~/Ai/AgentSoul/AgentSoul/scripts/` and apply **all four fixes** in §8. Confirm the
   betterleaks and gitleaks flags with `--help`.
2. Write `secrets-full.sh`: a full-history git scan, plus `dir dist` when `dist/` exists. It exits non-zero on a
   finding, and exits 127 when no scanner is installed.
3. Write `originality-check.sh`, using the term list and the allowed files from `00-ground-rules.md` §1.
   `engine-purity.sh` greps `src/engine` for the banned globals and imports.
4. Write `prek.toml` and check its syntax against the installed prek. Then run `prek install`.
5. Write `.claude/settings.json`. Check the hook event name with the `claude-code-guide` agent and report what you
   chose. Write `.env.template` as in §9.
6. Write bats tests. The secret scan blocks a staged fake key, using a temporary repo. The originality check flags a
   planted term and passes when there is none.

## Done when
- `bash -n` and `shellcheck` pass on every script.
- `bats tests/scripts` passes.
- `prek run -a -q` passes.
- The manual leak test in `08-testing.md` §7 steps 2 and 3 is run, with its output pasted in the report.
- `prek run sca --files pnpm-lock.yaml` runs the audit, and `prek run sca --files README.md` shows `Skipped`.
