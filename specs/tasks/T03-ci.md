# T03 GitHub Actions (Wave 2)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md` §4, and `06-ci-security.md` in full.

## Owns
`.github/workflows/{ci,sca,codeql,e2e-deployed}.yml`, `.github/actions/setup/action.yml`, `.github/dependabot.yml`,
`.github/rulesets/main.json`, `.github/pull_request_template.md`, `.github/CODEOWNERS`,
`scripts/ci/install-gitleaks.sh`, `scripts/ci/check-workflows.sh`.

## Do
1. Resolve each action's latest release (at least 7 days old) and its commit SHA live with `gh api`, then pin it as
   `uses: owner/repo@<sha> # vX.Y.Z`.
2. Write the workflows exactly as specified: permissions, timeouts, concurrency, `persist-credentials: false`, and no
   deploy steps.
3. Write `install-gitleaks.sh` with checksum verification, and `check-workflows.sh` with the pin, permissions, timeout
   and secrets checks.
4. Leave `e2e-deployed.yml` present but disabled (`if: false`, with a comment explaining how to enable it).
5. Write the ruleset JSON. Do **not** apply it, and do not call any `gh api` that changes state.

## Done when
- `actionlint` passes.
- `bash scripts/ci/check-workflows.sh` passes, and `shellcheck scripts/ci/*.sh` passes.
- `act -n` dry run passes, if `act` is installed. Otherwise note that it was skipped.
- The report lists every pinned action, its SHA and its version.
