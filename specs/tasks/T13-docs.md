# T13 Docs (Wave 5)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md` §1, `07-vercel.md` §4 and §5, and
`06-ci-security.md` §5.

## Owns
`README.md`, `CREDITS.md`, `SECURITY.md`, `CONTRIBUTING.md`.

## Do
- **README:** what the game is; the credit line with its link; how to play; dev setup (`just sync`, `just dev`); the
  `just` recipes; tests, including local and deployed e2e; how deployment works (Vercel Git integration, previews,
  rollback); images on Blob; the security model in brief.
- **CREDITS.md:** the inspiration credit; fonts (Jost, OFL); icons (Remix Icon, Apache-2.0); shadcn-svelte (MIT).
- **SECURITY.md:** as in `06-ci-security.md` §5.
- **CONTRIBUTING.md:** branch and commit conventions, `prek install`, the originality rule, and "never commit `.env`".

## Done when
- The originality check passes, given the allowed-file exceptions.
- `prek run -a -q` passes.
- Links are checked: `pnpm dlx markdown-link-check` at a pinned version, or a manual check.
