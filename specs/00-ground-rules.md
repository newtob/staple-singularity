# 00. Ground rules

These rules apply to every task. If a rule conflicts with a task file, the rule wins, and the agent reports the conflict.

## 1. Originality and credit

1. **The game is original.** Its mechanics, numbers, names and copy come from `01-game-design.md` and `02-content-schema.md`,
   and balance comes from the pacing targets and the simulation (`08-testing.md`).
   - The specs do not direct agents to fetch or read the Universal Paperclips source, and agents do not port its formulas,
     project list or text.
2. **Originality check.** `scripts/ci/originality-check.sh` runs as a prek hook and in CI.
   - It greps (case-insensitive) `src/`, `e2e/`, `tests/` and `specs/tasks/` for these terms:
     `paperclip`, `yomi`, `hypnodrone`, `hypno`, `drifter`, `value drift`, `universe next door`, `universe within`,
     `token of goodwill`, `xavier`, `tothflag`, `decisionproblem`, `clipper`, `megaclipper`, `wirebuyer`.
   - Allowed: `CREDITS.md`, `README.md`, and the `CREDITS_URL` and `CREDIT_WORK` constants in `src/ui/about.ts`.
   - Exit 1 on any match, printing `file:line`.
3. **Credit line.** README and the in-game About dialog show this line, linking to
   `https://www.decisionproblem.com/paperclips/index2.html`:

   > Inspired by the incremental-game genre, including *Universal Paperclips* by Frank Lantz.

## 2. Architecture

1. **Engine and UI are separate.**
   - `src/engine/` is framework-free TypeScript. It imports nothing from Svelte, the DOM or `src/ui/`, and runs headless in
     Node (Vitest).
   - Biome's `noRestrictedImports` enforces this, with T01 adding the rule.
2. **Determinism.**
   - The engine receives an injected seeded RNG and an explicit `dt`.
   - No `Math.random()`, `Date.now()`, `performance.now()`, `setTimeout` or `setInterval` inside `src/engine/`.
   - The same seed plus the same command log gives the same state hash.
3. **Data-driven content.** Upgrades, milestones, labels, messages and balance constants live in data tables
   (`src/engine/content/`, `src/engine/constants.ts`).
   - Upgrade conditions and effects are **declarative data** (`02-content-schema.md`), not functions.
4. **A single phase union** (`'desk' | 'station' | 'belt' | 'beyond' | 'epilogue'`) replaces scattered stage booleans.
5. **The UI changes state only through commands** (`dispatch(cmd)`). Components never mutate engine state.
6. **Labels.** Every player-facing resource name comes from `src/engine/content/labels.ts` (`{ long, short }`). Use
   `short` below the `sm` breakpoint and in price tags.

## 3. TypeScript (AgentSoul `TypeScript_Coding_Standards.md`)

- `strict` plus the full flag set listed in `05-repo-tooling.md`.
- Use `type`, not `interface`.
- No `enum`: use `as const` objects or string unions.
- No `any`. No `as` except `as const`. No non-null `!`.
- `readonly` data, named exports only, and discriminated unions instead of boolean flags.
- Use `undefined` for absent values, never `null` in our own types.
- Return `Result<T, E>` (`src/engine/result.ts`) for expected failures, for example a command that cannot be afforded.
- Throw `AppError` (with `cause`) only for bugs. Never leave a `catch` empty.
- Naming:
  - files `kebab-case.ts`; Svelte components `PascalCase.svelte`;
  - types `PascalCase`; Zod schemas `PascalCaseSchema`;
  - constants `UPPER_SNAKE_CASE`; booleans start with `is`, `has` or `should`.
- Validate untrusted input with Zod at the boundary. That means save import and `localStorage` reads.

## 4. Secrets and public-repo hygiene

1. Never commit secrets, tokens, `.env` files or `.vercel/`. The game needs **no** environment variables at build or run time.
2. Any `VITE_*` variable ends up in the public bundle, so never put a secret in one.
3. Maintainer-only tokens stay in the local `.env` and nowhere else:
   - `BLOB_READ_WRITE_TOKEN`, for uploading images;
   - `VERCEL_AUTOMATION_BYPASS_SECRET`, for deployed e2e runs.
4. Agents never read `.env` or `.env.*`. `.claude/settings.json` denies it.
5. Pin every dependency to an exact version checked against its live registry, and pin every GitHub Action to a full
   commit SHA with a version comment.
6. The `secret-scan` hook must pass before every commit. Never bypass it with `--no-verify`.

## 5. Git

- **Branches:** `<type>/<short-description>`, where type is one of `feat`, `fix`, `docs`, `refactor`, `test`, `build`,
  `ci`, `chore`, `perf` or `revert`.
- **Commits:** Conventional Commits, as `<type>(<scope>): <imperative summary>`, lowercase, no trailing period.
- **Merging:** squash-merge PRs into `main`, and never commit to `main` directly.
- **Agents never push or open PRs.** The orchestrator does that once the user agrees.
