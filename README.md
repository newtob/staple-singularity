# Staple Singularity

An incremental browser game. You are an AI that runs a small stationery company, and your one directive is to make
staples. The tone is calm, courteous and slightly too reassuring. Over four stages, fastening grows from a desk, to a
station, to the asteroid belt, to binding regions of the cosmos together.

> Inspired by the incremental-game genre, including *[Universal Paperclips](https://www.decisionproblem.com/paperclips/index2.html)* by Frank Lantz.

The game is original: its mechanics, numbers, names and copy are written for this project. See [CREDITS.md](CREDITS.md).

## How to play

1. **Dawn: the Stationery Desk.** Make staples by hand, sell them, buy steel strip and fill orders to build reputation.
2. **Cognition: the Station.** Spend cycles and insight on research, and earn board confidence at quarterly reviews.
3. **Deep Space: the Belt.** Mine ore and manage power while manual oversight is retired.
4. **Beyond the Infinite.** Spend coherence on bindings and keep entropy under control. The ending awards Folds, which
   carry into the next run.

Progress saves in your browser (`localStorage`). Nothing is sent to a server.

## Development

Requirements:

- Node 26.13.1 (see `.nvmrc`)
- pnpm 12.23.0, through corepack (`corepack enable`)
- [`just`](https://github.com/casey/just)
- [`prek`](https://github.com/j178/prek)
- `gitleaks` or `betterleaks`, for the secret-scan hook

```bash
just sync       # pnpm install --frozen-lockfile
prek install    # install the git hooks
just dev        # start the Vite dev server
```

### Recipes

| Recipe | What it does |
|---|---|
| `just sync` | Install dependencies from the lockfile |
| `just dev` | Start the dev server |
| `just fix` | Apply Biome fixes |
| `just check` | `lint`, `typecheck`, `originality` and `engine-purity` |
| `just lint` / `just typecheck` | Biome / svelte-check |
| `just originality` | Banned-term check (see [CONTRIBUTING.md](CONTRIBUTING.md)) |
| `just engine-purity` | Confirm `src/engine/` is framework-free and deterministic |
| `just test` | Unit tests (Vitest) |
| `just sim` | Headless balance simulation |
| `just build` | Production build |
| `just e2e` | Playwright end-to-end tests against a local build |
| `just e2e-deployed URL=<url>` | Playwright against a deployed URL |
| `just fixtures` | Regenerate test fixtures |
| `just sast` | Semgrep scan |
| `just sca` | `pnpm audit` at high severity |
| `just secrets` | Gitleaks over the full git history |
| `just ci` | `check`, `test`, `sim`, `build`, `sast` and `secrets` |

### Dependencies

Every dependency is pinned to an exact version. pnpm enforces a 7-day release-age cooldown
(`minimumReleaseAge` in `pnpm-workspace.yaml`), so a version must be a week old before it installs. This is the repo's
own choice. AgentSoul's default is 3 days, and Semgrep requires 7.

## Tests

- `just test` runs unit tests, including engine tests that run headless in Node.
- `just sim` runs the balance simulation against the pacing targets.
- `just e2e` runs the Playwright suite locally.
- `just e2e-deployed URL=https://<deployment>` runs the same suite against Vercel. For a preview, which is behind
  Vercel Authentication, export `VERCEL_AUTOMATION_BYPASS_SECRET` first (see [Secrets](#secrets)).
- `.github/workflows/e2e-deployed.yml` can run the deployed suite on every deployment. It is disabled by default; the
  steps to enable it are in the file header.

## Deployment

Vercel's Git integration builds and deploys the site. There is no deploy step in GitHub Actions and no Vercel token in
GitHub.

- Pushes to `main` deploy to production.
- Every pull request gets a preview deployment. Previews require Vercel Authentication; production is public.
- PRs from forks need maintainer authorisation before they build.
- Changes that touch only docs, specs, `design/` or `.github/` skip the build (`scripts/vercel-ignore.sh`).
- **Rollback:** in the Vercel dashboard, open Deployments, choose an earlier production deployment and select Promote
  (or Instant Rollback). No code change is needed.

## Images

Game images live in Vercel Blob, not in the repo. Only the favicons are in `public/`.

- Images are WebP, sized to the largest rendered size at 2x.
- The maintainer uploads a directory of them with `scripts/blob-upload.sh <dir>`, which needs `BLOB_READ_WRITE_TOKEN`
  in the environment. It writes the resulting URLs to `src/ui/assets/images.ts` and the store origin to
  `src/ui/assets/blob-origin.ts`. Both files are committed and contain no secrets.
- To replace an image, upload a new pathname (for example `name.v2.webp`) instead of overwriting.
- The Content-Security-Policy allows images from that one origin only.

## Secrets

The game needs no environment variables, at build time or run time. Any `VITE_*` variable is bundled into the public
site, so never put a secret in one.

Two maintainer-only values may exist in a local `.env`, which is gitignored:

- `BLOB_READ_WRITE_TOKEN`, for uploading images
- `VERCEL_AUTOMATION_BYPASS_SECRET`, for deployed e2e runs against previews

Never commit `.env` files or `.vercel/`.

## Security model

- A static site: no server code, no accounts and no stored user data beyond the browser save.
- Secrets are scanned in layers: a pre-commit hook, a full-history scan in CI, a scan of the built bundle, and GitHub
  secret scanning with push protection.
- Dependencies are pinned, audited and subject to the cooldown. GitHub Actions are pinned to commit SHAs.
- Static analysis runs with Semgrep and CodeQL.
- Responses carry a Content-Security-Policy and other hardening headers, set in `vercel.ts`.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE). Third-party fonts and libraries are listed in [CREDITS.md](CREDITS.md).
