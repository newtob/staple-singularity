# 05. Repo tooling

These rules come from AgentSoul (`~/Ai/AgentSoul/AgentSoul/`):
- `TypeScript_Coding_Standards.md`
- `Dependency_Pinning.md`
- `Pre_Commit_Hooks.md`
- `Justfile_Usage.md`
- `Ignore_File_Policy.md`
- `Env_File_Usage.md`
- `Polyglot_TypeScript_and_Python_Repository.md`

Where the vault is wrong or vague, this spec decides, and the decision is marked **[decision]**.

## 1. Versions and pinning

- **Look every version up live; never take one from memory.** Use the `update-version` skill or `pnpm view <pkg> version`,
  and `gh api repos/<o>/<r>/releases/latest` for binaries and actions.
- **Pick releases at least 7 days old.** This is the release-age cooldown (raised from AgentSoul's 3 days to satisfy Semgrep's supply-chain rules) [decision].
- **Pin exactly** in `package.json`: no `^` or `~`. Commit `pnpm-lock.yaml`, and CI installs with
  `pnpm install --frozen-lockfile`.
- **Node:** the current Active LTS. Pin it in `.nvmrc`, set `engines.node` to `>=<major>`, and set the same version in
  CI's `setup-node`. (The maintainer machine runs Node 26.)
- **pnpm:** pin with `"packageManager": "pnpm@<x.y.z>"`, enabled through corepack. Vercel honours `packageManager`.
- **`.npmrc`:**
  ```
  strict-peer-dependencies=true
  engine-strict=true
  min-release-age=7          # days (npm); pnpm uses minimumReleaseAge: 10080 in pnpm-workspace.yaml
  ```
  pnpm 12 reads these settings from `pnpm-workspace.yaml` (`strictPeerDependencies`, `engineStrict`,
  `minimumReleaseAge: 10080`). `.npmrc` keeps them for npm-era tooling only. Any `minimumReleaseAgeExclude` entry is
  exact-version, dated, and removed by its expiry date.

## 2. Dependencies

**Runtime:**
- `svelte`, `bits-ui`, plus whatever `shadcn-svelte` adds;
- `zod`;
- `@fontsource/jost`;
- a Remix Icon Svelte package (or inline SVGs).

**Dev:**
- `vite`, `@sveltejs/vite-plugin-svelte`, `typescript` (6.x), `svelte-check`;
- `@biomejs/biome` (2.x);
- `vitest`, `@vitest/coverage-v8`;
- `@playwright/test`, `@axe-core/playwright`;
- `tailwindcss`, `@tailwindcss/vite`, `tw-animate-css`, `tailwind-variants`, `cn` (shadcn-svelte utils);
- `@total-typescript/ts-reset`, `@types/node`;
- `@vercel/config` (for `vercel.ts`).

**[decision] No ESLint and no Prettier.** Biome is the only linter and formatter. `svelte-check` does the type-checking
of `.svelte` files, because `tsc` skips them. Biome's Svelte support is partial, so enable it for `<script>` blocks
(`html.experimentalFullSupportEnabled` if available) and leave the rest to `svelte-check`.

## 3. `package.json` scripts

```json
{
  "dev": "vite",
  "build": "vite build",
  "preview": "vite preview --port 4173 --strictPort",
  "check": "svelte-check --tsconfig ./tsconfig.json --fail-on-warnings",
  "lint": "biome check .",
  "fix": "biome check --write .",
  "test": "vitest run --passWithNoTests",
  "test:cov": "vitest run --coverage",
  "sim": "vitest run --project sim",
  "e2e": "playwright test",
  "fixtures": "vite-node tests/fixtures/make-fixtures.ts"
}
```

T01 picks `vite-node` or `tsx` for `fixtures`, pinned.

## 4. TypeScript

`tsconfig.json`, for the app and tests together:

```jsonc
{
  "compilerOptions": {
    "target": "ES2025", "module": "ESNext", "moduleResolution": "Bundler", "lib": ["ES2025", "DOM", "DOM.Iterable"],
    "strict": true, "noUncheckedIndexedAccess": true, "exactOptionalPropertyTypes": true,
    "verbatimModuleSyntax": true, "erasableSyntaxOnly": true, "noImplicitOverride": true, "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true, "forceConsistentCasingInFileNames": true, "isolatedModules": true,
    "skipLibCheck": true, "noEmit": true, "resolveJsonModule": true,
    "types": ["node", "svelte", "vite/client"],
    "paths": { "$lib": ["./src/ui"], "$lib/*": ["./src/ui/*"] }
  },
  "include": ["src", "tests", "e2e", "*.ts"]
}
```

- `tsconfig.build.json` extends it and excludes `tests` and `e2e`.
- Add `src/reset.d.ts` with `import "@total-typescript/ts-reset";`.
- `erasableSyntaxOnly` bans enums and parameter properties, which is the intent.

## 5. Biome (`biome.json`)

- Use the v2 schema, with `"root": true` and `assist.actions.source.organizeImports: "on"`.
- Ignore `dist/`, `coverage/`, `playwright-report/`, `test-results/`, `src/ui/components/ui/**` (generated) and
  `design/**`.
- Domains: `project: "recommended"`, `test: "recommended"`, `types: "all"`.
- Rules at error level:
  - `noUnusedVariables`, `noUnusedImports`, `noExplicitAny`, `noArrayIndexKey`, `noNonNullAssertion`, `useConst`;
  - `performance.noAccumulatingSpread`;
  - `nursery.noFloatingPromises`, `nursery.noMisusedPromises`. Check the rule group names against the pinned Biome
    version.
- **Engine isolation:** an override for `src/engine/**` sets `style.noRestrictedImports` to forbid `svelte`,
  `svelte/*`, `$lib`, `$lib/*` and `../ui/*`, and `style.noRestrictedGlobals` (or a grep in `just check`) to forbid
  `Math.random`, `Date`, `performance`, `setTimeout`, `setInterval`, `window` and `document`.

## 6. `justfile`

Write it with quiet flags. `check` and `ci` never write files. `sca` is not part of `ci`.

```just
set shell := ["bash", "-euo", "pipefail", "-c"]

default:
    @just --list

sync:
    pnpm install --frozen-lockfile --silent

dev:
    pnpm dev

fix:
    pnpm -s fix

check:
    pnpm -s lint
    pnpm -s check
    bash scripts/ci/originality-check.sh
    bash scripts/ci/engine-purity.sh

test:
    pnpm -s test

sim:
    pnpm -s sim

build:
    pnpm -s build

e2e:
    pnpm -s exec playwright test

e2e-deployed URL:
    E2E_BASE_URL={{URL}} pnpm -s exec playwright test

fixtures:
    pnpm -s fixtures

sast:
    # semgrep pinned; exclusions documented inline with rule id + reason
    uvx semgrep==<pinned> scan --error --metrics=off --quiet \
      --config p/default --config p/github-actions --config p/typescript --config p/javascript \
      --exclude design --exclude dist

sca:
    pnpm audit --audit-level high

secrets:
    bash scripts/ci/secrets-full.sh

ci: check test sim build sast secrets
```

`e2e` is not part of `ci` locally, because it needs browsers. CI runs it as a separate job.

## 7. `prek.toml`

```toml
[[repos]]
repo = "https://github.com/pre-commit/pre-commit-hooks"
rev = "v6.0.0"
hooks = [
  { id = "trailing-whitespace" },
  { id = "end-of-file-fixer" },
  { id = "check-yaml", exclude = '^pnpm-lock\.yaml$' },
  { id = "check-json", exclude = '^(tsconfig(\.build)?\.json|\.vscode/.*\.json)$' },
  { id = "check-added-large-files", args = ["--maxkb=500"] },
  { id = "check-merge-conflict" },
]

[[repos]]
repo = "local"
hooks = [
  { id = "secret-scan", name = "Secret scan (betterleaks or gitleaks)", entry = "bash ./scripts/hooks/secret-scan.sh", language = "system", pass_filenames = false },
  { id = "biome", name = "Biome", entry = "pnpm -s exec biome check --no-errors-on-unmatched", language = "system", types_or = ["ts", "javascript", "json", "svelte"] },
  { id = "svelte-check", name = "svelte-check", entry = "bash ./scripts/hooks/svelte-check.sh", language = "system", pass_filenames = false, files = '\.(ts|svelte)$' },
  { id = "shellcheck", name = "shellcheck", entry = "shellcheck", language = "system", types = ["shell"] },
  { id = "originality", name = "Originality check", entry = "bash ./scripts/ci/originality-check.sh", language = "system", pass_filenames = false },
  { id = "sca", name = "Dependency audit", entry = "just sca", language = "system", pass_filenames = false, files = '^(pnpm-lock\.yaml|package\.json)$' },
]
```

- Check the `prek.toml` syntax against the installed prek version (0.5.x). If inline tables are not accepted, use
  `[[repos.hooks]]` blocks.
- Validate with `prek validate-config` (or the equivalent subcommand), `prek install`, then `prek run -a -q`.

## 8. Secret-scan scripts (`scripts/hooks/`)

- **Start from the vault's canonical scripts** (`~/Ai/AgentSoul/AgentSoul/scripts/secret-scan.sh` and `.bat`) and
  apply these fixes. Each fix is **[decision]**, because the vault versions are broken:
  1. The betterleaks branch must pass arguments:
     `exec "$betterleaks" git --pre-commit --staged --redact=80 --no-banner -v --max-target-megabytes=2`.
     Confirm the flags with `betterleaks git --help`. The vault runs `exec "$betterleaks"` with no arguments.
  2. Use `[[ ]]` instead of `[ ]`, and add a `BASH_SOURCE` guard (`Bash_Scripting_Standards.md`).
  3. The `.bat` tries betterleaks first, to match the `.sh` order.
  4. The hook entry is `bash ./scripts/hooks/secret-scan.sh`. prek does not choose `.bat` automatically. The `.bat`
     stays for Windows users, who can override the entry locally.
- **Behaviour on a missing scanner:** it still exits 127, so the hook fails closed.
- **`scripts/ci/secrets-full.sh`** (used by CI and `just secrets`):
  - runs `gitleaks git --redact --no-banner -v` over **full history**, plus `gitleaks dir dist --redact` when `dist/`
    exists;
  - prefers betterleaks with the same subcommands when it is present.
- **`.gitleaks.toml`:** add one only if false positives appear. Extend the default rules (`[extend] useDefault = true`)
  and allowlist paths narrowly (for example `e2e/fixtures/*.ss1`), with a comment giving the reason.

## 9. Ignore and env files

**`.gitignore`** is written **before** the first `pnpm install`:

```
node_modules/
dist/
coverage/
playwright-report/
test-results/
blob-report/
.vercel/
.env
.env.*
!.env.template
*.log
.DS_Store
.vscode/*
!.vscode/extensions.json
.idea/
```

**`.env.template`** is committed and holds no values:

```
# Staple Singularity needs NO environment variables to build or run.
# Anything prefixed VITE_ is bundled into public JavaScript: never put a secret there.
#
# Maintainer-only, local use (cp .env.template .env, then `vercel env pull` or fill by hand):
# BLOB_READ_WRITE_TOKEN=        # required only for scripts/blob-upload.sh (format: vercel_blob_rw_...)
# VERCEL_AUTOMATION_BYPASS_SECRET=  # required only for e2e against protected preview URLs
```

## 10. Claude Code settings (`.claude/settings.json`)

```json
{
  "permissions": {
    "deny": ["Read(./.env)", "Read(./.env.*)", "Read(./.vercel/**)"]
  },
  "hooks": {
    "TaskCompleted": [
      { "hooks": [ { "type": "command",
        "command": "command -v rtk >/dev/null 2>&1 && rtk prek run --files $(git diff HEAD --name-only) -q || prek run --files $(git diff HEAD --name-only) -q" } ] }
    ]
  }
}
```

- Check the hook event name and its schema against the current Claude Code docs (`claude-code-guide` agent).
- If `TaskCompleted` does not exist, use `Stop`, and report the change.

## 11. Scripts conventions

- Start every script with `#!/usr/bin/env bash` and `set -euo pipefail`.
- Keep scripts Bash 3.2 compatible: no `mapfile`.
- Use `mktemp` together with `trap … EXIT` for temporary files.
- Scripts must pass `shellcheck` with zero warnings.
- Test non-trivial scripts with `bats`, for example `tests/scripts/vercel-ignore.bats`.
