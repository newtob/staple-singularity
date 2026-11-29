# 06. CI and security

Source: AgentSoul `GitHub_Actions_Standards.md`, `Secrets_Management.md`, `Git_Workflow_Conventions.md` and
`Dependency_Pinning.md`. The repo is **public** (`github.com/newtob/staple-singularity`), so CodeQL,
dependency-review, secret scanning and push protection are all free.

## 1. Workflow rules (all workflows)

- Start each workflow with a top-level `permissions: {}`, and give each job only the permissions it needs (usually
  `contents: read`).
- **Pin every `uses:`** to a full 40-character commit SHA, with a `# vX.Y.Z` comment, choosing a release at least 7 days
  old.
  - Resolve SHAs live with `gh api repos/<owner>/<repo>/git/ref/tags/<tag>`, and dereference annotated tags.
- Give every job `timeout-minutes` (10 by default; 20 for e2e).
- Every `actions/checkout` uses `persist-credentials: false`.
- **Never use `pull_request_target`.** Treat restored caches and downloaded artifacts as untrusted.
- Workflows call the repo's own commands (`just …`, `pnpm …`) and do not reimplement them in YAML. Any shell script
  longer than about 3 lines goes in `scripts/ci/*.sh`.
- **Shared setup** goes in a composite action, `.github/actions/setup/action.yml`. It runs:
  1. `pnpm/action-setup` (version from `packageManager`);
  2. `actions/setup-node` with `node-version-file: .nvmrc` and `cache: pnpm`;
  3. `pnpm install --frozen-lockfile`.
- **No deploy steps.** Vercel deploys through its Git integration (`07-vercel.md`).
- **Verify the workflows locally** before committing them:
  - `actionlint`;
  - `bash scripts/ci/check-workflows.sh`, which checks that every `uses:` is SHA-pinned, every job has `permissions`
    and `timeout-minutes`, and there are no `secrets.` references outside the allowed list (see §4).

## 2. `.github/workflows/ci.yml`

- **Triggers:** `pull_request`, and `push` to `main`.
- **Concurrency:** `group: ci-${{ github.workflow }}-${{ github.ref }}`, with
  `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`.

| Job | Steps | Needs |
|---|---|---|
| `quality` | setup → `SKIP=sca,secret-scan prek run --all-files --show-diff-on-failure`. Install prek with `pipx`/`uv tool install prek==<pinned>`. | |
| `typecheck` | setup → `pnpm -s check` | |
| `test` | setup → `pnpm -s test:cov` → upload the coverage artifact | |
| `sim` | setup → `pnpm -s sim` (long-run pacing, `08-testing.md` §3) | |
| `build` | setup → `pnpm -s build` → upload the `dist` artifact (retention 7 days) | |
| `e2e` | setup → `pnpm exec playwright install --with-deps chromium webkit` → `pnpm -s e2e` (local suites against `vite preview`) → always upload `playwright-report` | `build` |
| `sast` | `uvx semgrep==<pinned> …` through `just sast`. Install `just` with `extractions/setup-just` (SHA-pinned) or `uv tool install rust-just`. | |
| `secrets` | checkout with `fetch-depth: 0` → install gitleaks at a pinned version (§3) → `bash scripts/ci/secrets-full.sh` → download the `dist` artifact → `gitleaks dir dist --redact` | `build` |

All of these jobs are **required checks** in the ruleset (§6).

## 3. Layered secret detection

| Layer | Where | What |
|---|---|---|
| 1. Pre-commit | Developer machine and agents | `secret-scan` hook (betterleaks, else gitleaks), on staged changes, fail-closed |
| 2. CI history | `ci.yml` `secrets` job | gitleaks over **full** git history (`fetch-depth: 0`) |
| 3. CI bundle | `ci.yml` `secrets` job | `gitleaks dir dist`, so no secret reaches the public JS |
| 4. Platform | GitHub repo settings | Secret scanning plus **push protection**, which blocks a push with a recognised token before it lands |
| 5. Process | Specs, `.gitignore`, `.claude/settings.json` | No env vars needed; `.env*` ignored and unreadable by agents; no Vercel token in GitHub |

**Installing gitleaks in CI:**
- Download the release tarball for `linux_x64` at a pinned version, verify it with `sha256sum -c` against the release's
  checksums file, and put the binary on `PATH`.
- Use a script (`scripts/ci/install-gitleaks.sh`), not a third-party action. This avoids the gitleaks-action licence
  question.

**Enabling platform protection:** the orchestrator runs this once the user agrees:

```bash
gh api -X PATCH repos/newtob/staple-singularity \
  -F 'security_and_analysis[secret_scanning][status]=enabled' \
  -F 'security_and_analysis[secret_scanning_push_protection][status]=enabled'
gh api -X PUT repos/newtob/staple-singularity/private-vulnerability-reporting
gh api -X PUT repos/newtob/staple-singularity/vulnerability-alerts
```

**Proving it works** (`08-testing.md` §7):
1. On a throwaway branch, stage a fake AWS-style key in a file.
2. The commit must be blocked by the hook.
3. Force a commit with `SKIP=secret-scan`, on a local scratch clone only and never pushed. `just secrets` must then fail.
4. Delete the branch.

## 4. Other workflows

**`.github/workflows/sca.yml`:**
- **Triggers:** `pull_request`, filtered to the paths `pnpm-lock.yaml`, `package.json` and
  `.github/workflows/sca.yml`.
- **Job `audit`:** setup, then `just sca` (`pnpm audit --audit-level high`).
- **Job `dependency-review`:** `actions/dependency-review-action` with `fail-on-severity: high`. It needs
  `contents: read` and `pull-requests: write` only if comments are enabled; keep them off.
- **Ignores:** any advisory ignore lives in the `sca` recipe, one advisory id per ignore, with a reason and a review-by
  date 90 days out.
- **Not required:** it is path-filtered, so it reports no status on other PRs. Do not make it a required check (§6).

**`.github/workflows/codeql.yml`:**
- Language `javascript-typescript`.
- **Triggers:** `pull_request`, `push` to `main`, and a weekly `schedule`.
- **Permissions** for `analyze`: `actions: read`, `contents: read`, `security-events: write`.
- Semgrep is the primary SAST. CodeQL is a second opinion, allowed because the repo is public.

**`.github/workflows/e2e-deployed.yml`** (optional; see `08-testing.md` §5):
- **Trigger:** `deployment_status`, when `github.event.deployment_status.state == 'success'` and the environment is
  `Preview` or `Production`.
- It runs `just e2e-deployed URL=${{ github.event.deployment_status.environment_url }}`.
- `VERCEL_AUTOMATION_BYPASS_SECRET` comes from a **GitHub Environment** secret named `vercel-e2e`. This is the only
  secret any workflow may reference, and the environment is restricted to `main` plus PR deployments.
- Write it, but leave it disabled (`if: false`, with a comment) until the user chooses to use it.

**`.github/dependabot.yml`:**

```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule: { interval: weekly }
    cooldown: { default-days: 7 }
    groups:
      minor-and-patch: { update-types: [minor, patch] }
  - package-ecosystem: github-actions
    directory: /
    schedule: { interval: weekly }
    cooldown: { default-days: 7 }
    groups:
      actions: { patterns: ["*"] }
```

**[decision]** Dependabot rather than Renovate: it is native and needs no app install. It also keeps action SHAs and
their version comments up to date.

## 5. Repo files

- **`SECURITY.md`:** how to report (private vulnerability reporting), what is in scope (the static site only) and that
  there is no bounty.
- **`.github/pull_request_template.md`:** a checklist with these items:
  - Conventional Commit title;
  - `just ci` green;
  - no new env vars;
  - originality check passes.
- **`.github/CODEOWNERS`:** `* @newtob`.

## 6. Ruleset on `main`

The orchestrator creates it with `gh api` once the user agrees. Store the JSON in `.github/rulesets/main.json` for review.

**Rules:**
- No direct pushes; a PR is required.
- **Required approvals: 0 [decision].** This is a solo-maintainer exception to AgentSoul's "one non-author approval"
  rule. Raise it to 1 if a second maintainer joins.
- Every review thread must be resolved.
- **Required status checks:** `quality`, `typecheck`, `test`, `sim`, `build`, `e2e`, `sast`, `secrets` and CodeQL
  `analyze`.
  - Leave out `sca` and `dependency-review`, because they are path-filtered.
  - Also leave out the Vercel status: it is skipped on docs-only changes.
- Squash merge only, linear history, and no force pushes or deletions.
- Delete the head branch after merge (repository setting).
