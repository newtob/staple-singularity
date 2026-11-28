# 07. Vercel deployment

Source: AgentSoul `Vercel_Deployment.md` ("use the native Git integration, not a CI deploy step"; "use `vercel.ts`, not
`vercel.json`"), checked against current Vercel docs through Context7.

## 1. Deployment model

```mermaid
flowchart LR
  Dev[Branch + PR] -->|push| GH[GitHub]
  GH -->|Actions: ci.yml| Checks[Required checks]
  GH -->|Vercel GitHub App| Prev[Preview deployment<br/>per PR commit]
  Checks -->|all green| Merge[Squash merge to main]
  Merge -->|Vercel GitHub App| Prod[Production deployment]
  Prod -.->|optional Deployment Checks<br/>wait for ci.yml| Prod
```

- **Vercel builds and deploys. GitHub Actions only validates.** No workflow runs `vercel deploy`, and GitHub holds no
  Vercel token, team id or project id.
- **Preview:** every push to a PR branch gets a unique preview URL, which Vercel comments on the PR.
- **Production:** each merge to `main` deploys to production.
- **Rollback:** Instant Rollback in the dashboard, or `vercel rollback <deployment>` from the maintainer machine.

## 2. `vercel.ts` (repo root)

```ts
import { routes, type VercelConfig } from '@vercel/config/v1';

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'",          // glitch engine inline transforms only
  `img-src 'self' data: ${BLOB_ORIGIN}`,      // BLOB_ORIGIN imported from src/ui/assets/blob-origin.ts
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join('; ');

const SECURITY = [
  { key: 'Content-Security-Policy', value: CSP },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
];

export const config: VercelConfig = {
  framework: 'vite',
  installCommand: 'pnpm install --frozen-lockfile',
  buildCommand: 'pnpm build',
  outputDirectory: 'dist',
  ignoreCommand: 'bash scripts/vercel-ignore.sh',
  cleanUrls: true,
  headers: [
    routes.header('/(.*)', SECURITY),
    routes.cacheControl('/assets/(.*)', { public: true, maxAge: '1 year', immutable: true }),
    routes.header('/', [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }]),
    routes.header('/index.html', [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }]),
  ],
};
```

- **Header policy as data:** export `CSP` and `SECURITY` from a shared module, `src/ui/security-headers.ts`. Then
  `vercel.ts`, the `preview.headers` in `vite.config.ts` and `e2e/deployed.spec.ts` all use **one** definition.
  - `src/ui/security-headers.ts` must not import DOM code, so `vercel.ts` can load it.
- **Check the helper API first:** verify `routes.header`, `routes.cacheControl` and the `framework: 'vite'` slug against
  the pinned `@vercel/config` version (Context7 `/websites/vercel`, "vercel.ts").
- **No rewrites:** the game is a single page with no client routes. With `cleanUrls`, an unknown path returns 404. The
  deployed e2e test asserts that, rather than an SPA fallback.
- **Analytics stay off:** no Vercel Web Analytics, no Speed Insights. Turning them on later needs `script-src` and
  `connect-src` changes plus a privacy note in the README.

## 3. Ignored build step (`scripts/vercel-ignore.sh`)

Vercel's convention is inverted: **exit 0 skips the build, exit 1 builds.**

```bash
#!/usr/bin/env bash
set -euo pipefail
# Skip the build only when every changed path is docs/design/specs/CI-only.
prev="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [[ -z "$prev" ]] || ! git cat-file -e "$prev^{commit}" 2>/dev/null; then exit 1; fi   # unknown base: build
changed="$(git diff --name-only "$prev" HEAD)"
[[ -z "$changed" ]] && exit 1
while IFS= read -r f; do
  case "$f" in
    specs/*|design/*|.github/*|*.md) ;;   # skippable
    *) exit 1 ;;                          # anything else: build
  esac
done <<< "$changed"
exit 0
```

- **Bats tests** in `tests/scripts/vercel-ignore.bats` build a temporary git repo and cover:
  - a docs-only change skips the build (exit 0);
  - a `src/` change builds (exit 1);
  - a mixed change builds (exit 1);
  - a missing `VERCEL_GIT_PREVIOUS_SHA` builds (exit 1);
  - an unknown SHA builds (exit 1).
- **`.github/*` changes skip the Vercel build** on purpose. CI still runs for them.

## 4. Dashboard checklist (the maintainer does this once; the orchestrator walks the user through it)

1. **Import the repo:** Vercel → Add New → Project → Import `newtob/staple-singularity` (GitHub App, repository-scoped
   access only).
   - Confirm that Framework Preset shows **Vite** and Root Directory is `./`.
   - `vercel.ts` overrides the build settings.
2. **Production branch:** `main`.
3. **Node.js version:** the same major as `.nvmrc`.
4. **Deployment Protection:**
   - **Standard Protection**: previews require Vercel Authentication, and production is public.
   - Create a **Protection Bypass for Automation** secret, used for deployed e2e runs. Store it only in the maintainer's
     local `.env` as `VERCEL_AUTOMATION_BYPASS_SECRET`. If the optional workflow is enabled, also store it in the GitHub
     Environment `vercel-e2e`.
5. **Git Fork Protection: on.** PRs from forks need maintainer authorisation before they build. This matters for a
   public repo.
6. **Deployment Checks (optional, recommended):** require the GitHub checks `build` and `e2e` before a production
   deployment is promoted.
7. **Environment variables:** none. Leave them empty.
8. **Blob store:** Storage → Create → Blob, named `staple-singularity-images`, with public access, connected to the
   project. Vercel injects `BLOB_READ_WRITE_TOKEN` into the project.
   - The build does not use it.
   - The maintainer pulls it locally with `vercel env pull .env.local` and copies the one variable into `.env`.
9. **Domain:** add one later. HSTS is applied by Vercel on `*.vercel.app` and on custom domains.
10. **Link locally:** run `vercel link`. This creates `.vercel/`, which is gitignored. Confirm it with
    `git status --porcelain`.

## 5. First deploy and verification

- **Linking deploys nothing.** The first production deploy happens when `main` first receives the app code through a
  merged PR.
- **Verify the deployment:**
  ```bash
  vercel ls staple-singularity            # Production deployment present
  vercel inspect <prod-url>               # build used pnpm + framework vite
  curl -sI https://<prod-url>/ | grep -iE 'content-security-policy|x-content-type|referrer|permissions|cross-origin|cache-control'
  curl -sI https://<prod-url>/assets/<hashed>.js | grep -i 'immutable'
  just e2e-deployed URL=https://<prod-url>
  ```
- **Preview runs** need the bypass header:
  ```bash
  set -a; source .env; set +a
  just e2e-deployed URL=https://<preview-url>
  ```
  `playwright.config.ts` adds `x-vercel-protection-bypass` and `x-vercel-set-bypass-cookie: true` when
  `VERCEL_AUTOMATION_BYPASS_SECRET` is set.

## 6. Images on Vercel Blob

Images keep the build small and the site fast, so they are served from the Blob CDN rather than bundled.

- **Where images go:**
  - All game imagery (stage art, avatars, story cards, Observatory art) lives in the **Vercel Blob** store.
  - `public/` holds only favicons (`favicon.webp`, `favicon-32.webp`, `apple-touch-icon.webp`) and nothing else.
  - Source images never go in the repo.
- **Format:**
  - WebP only (AgentSoul `Web_Images.md`), converted with `cwebp -q 80`.
  - Each image is sized to its largest rendered size ×2.
  - Every `<img>` has `width`/`height`, `loading="lazy"` (except above-the-fold), `decoding="async"` and meaningful
    `alt`, or `alt=""` if decorative.
- **Upload with `scripts/blob-upload.sh <dir>`**, run locally by the maintainer:
  - It reads `BLOB_READ_WRITE_TOKEN` from the environment. The script never echoes it.
  - It fails if the token is missing or if any file is not `.webp`.
  - For each file it runs:
    `vercel blob put <file> --pathname images/<name>.webp --access public --cache-control-max-age 31536000`.
  - To replace an image, upload a new pathname (`<name>.v2.webp`) instead of `--force`, so cached URLs never go stale.
- **Manifest:** the script writes the returned URLs to `src/ui/assets/images.ts`
  (`export const IMAGES = { … } as const`) and the store origin to `src/ui/assets/blob-origin.ts`
  (`export const BLOB_ORIGIN = 'https://<store-id>.public.blob.vercel-storage.com'`).
  - Both files are committed. URLs are public; the token is not.
  - Until real art exists, `images.ts` is an empty object and the UI renders without images.
- **CSP:** `img-src` allows exactly `BLOB_ORIGIN`, never a wildcard. If `BLOB_ORIGIN` is empty, the CSP omits it.
- **Tests:**
  - `deployed.spec.ts` loads every `IMAGES` URL and asserts a 200 response with `image/webp`.
  - The CSP test asserts that no image is blocked.
