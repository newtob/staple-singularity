# T01 Scaffold (Wave 1)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `03-architecture.md` §1, and
`05-repo-tooling.md` §1–§6 and §9.

## Owns
`package.json`, `pnpm-lock.yaml`, `.npmrc`, `.nvmrc`, `.gitignore`, `biome.json`, `tsconfig*.json`, `vite.config.ts`,
`vitest.config.ts`, `svelte.config.js`, `index.html`, `src/main.ts`, `src/App.svelte` (placeholder), `src/reset.d.ts`,
`src/engine/result.ts`, `src/engine/errors.ts`, `justfile`, `tests/unit/smoke.test.ts`.

## Do
1. Write `.gitignore` **first** (§9), before installing anything.
2. Look up every version live (`pnpm view <pkg> version`; the Node LTS from nodejs.org), choosing releases at least
   3 days old. Pin exact versions. Set `packageManager`.
3. Scaffold a plain Vite + Svelte 5 + TS app (not SvelteKit). Configure:
   - the `$lib` alias pointing at `src/ui`;
   - the Tailwind v4 plugin, installed only, with no styling yet;
   - Vitest projects `unit`, `content` and `sim` (`08-testing.md` §1).
4. Write the tsconfig flags and Biome config exactly as in §4–§5, including the engine-isolation override.
5. Add `Result<T, E>` (`ok`, `err`, `isOk`) and `AppError` (with `cause`).
6. Add the `justfile` from §6. Recipes whose scripts arrive in later tasks (`originality`, `engine-purity`, `secrets`)
   must fail with a clear "not yet implemented" message, never pass silently.
7. Write a smoke test that imports `Result`.

## Done when
- `pnpm install --frozen-lockfile` succeeds.
- `pnpm -s lint`, `pnpm -s check`, `pnpm -s test` and `pnpm -s build` pass.
- `just --list` and `just --fmt --check --unstable` pass.
- `git status --porcelain` shows no `node_modules`, `dist` or `.env`.
- `grep -E '"[\^~]' package.json` finds nothing.
