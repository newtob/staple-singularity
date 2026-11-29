# Contributing

## Setup

Install Node 26.13.1, pnpm 12.23.0 (through corepack), `just`, `prek`, and `gitleaks` or `betterleaks`. Then:

```bash
just sync
prek install
```

`prek install` sets up the git hooks, including the secret scan. Run `just ci` before opening a PR.

## Branches

Name branches `<type>/<short-description>`, where type is one of `feat`, `fix`, `docs`, `refactor`, `test`, `build`,
`ci`, `chore`, `perf` or `revert`. Example: `feat/belt-power-meter`.

## Commits and PRs

- Use Conventional Commits: `<type>(<scope>): <imperative summary>`, lowercase, no trailing period.
- Never commit to `main` directly. PRs are squash-merged, so the PR title must be a Conventional Commit.
- The PR template lists the checks: `just ci` is green, no new environment variables, and the originality check passes.
- Never bypass hooks (`--no-verify`, `SKIP=`).

## Originality rule

The game is original. Do not copy mechanics, formulas, names, text or assets from other games. Content comes from the
design specs in `specs/`.

`scripts/ci/originality-check.sh` (`just originality`) scans `src/`, `e2e/`, `tests/` and `specs/tasks/` for a list of
banned terms and fails on any match. The inspiration credit is the only exception, and it may appear only in
`README.md`, `CREDITS.md` and the two credit constants in `src/ui/about.ts`.

## Code conventions

- `src/engine/` is framework-free, deterministic TypeScript. It imports nothing from Svelte, the DOM or `src/ui/`.
- The UI changes state only by dispatching commands.
- Strict TypeScript: use `type` (not `interface`), no `enum`, no `any`, no `as` except `as const`, no non-null `!`.
- Game content and balance numbers live in data tables, not in code.
- Pin new dependencies to an exact version. The 7-day release-age cooldown applies.

## Secrets

Never commit `.env` files, tokens or `.vercel/`. The game needs no environment variables, and `VITE_*` values are
public. If a secret is committed, treat it as leaked: rotate it, then tell the maintainer.
