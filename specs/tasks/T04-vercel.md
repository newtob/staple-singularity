# T04 Vercel config (Wave 2)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, and `07-vercel.md` in full. Use Context7
`/websites/vercel` to check the `vercel.ts` API.

## Owns
`vercel.ts`, `src/ui/security-headers.ts`, `src/ui/assets/blob-origin.ts`, `src/ui/assets/images.ts` (empty manifest),
`scripts/vercel-ignore.sh`, `scripts/blob-upload.sh`, `tests/scripts/vercel-ignore.bats`, and the `preview.headers`
block in `vite.config.ts`. Coordinate on that last file: change only `preview.headers`.

## Do
1. Pin `@vercel/config` exactly. Write `vercel.ts` with the headers built from `security-headers.ts`, which is the one
   source of the header policy.
2. Make the CSP omit the Blob origin when `BLOB_ORIGIN` is empty.
3. Write `vercel-ignore.sh` and its bats tests (`07-vercel.md` §3).
4. Write `blob-upload.sh` (§6):
   - it refuses non-WebP files;
   - it fails without the token, and never prints it;
   - it writes `images.ts` and `blob-origin.ts`.
   - It cannot be run without a token, so test it only for argument and validation paths.
5. Add a unit test showing that `security-headers.ts` has every required header and that the CSP has no `unsafe-eval`
   and no wildcard.

## Done when
- `bats tests/scripts/vercel-ignore.bats` passes, and `shellcheck` passes on both scripts.
- `pnpm -s check` passes, and `pnpm -s test` passes.
- `pnpm build && pnpm preview`, then `curl -sI localhost:4173` shows the CSP and the security headers.
- `npx vercel build` succeeds locally, if the Vercel CLI is linked. Otherwise note that it was skipped.
