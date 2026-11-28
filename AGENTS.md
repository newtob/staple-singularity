# AGENTS.md: Staple Singularity

Staple Singularity is an original incremental (idle) browser game. An AI runs a staple maker, and over four stages
"fastening" grows from paper to spacetime. It is built with Svelte 5 (runes), Vite and TypeScript as a static site,
hosted on Vercel, in a public repo.

**The specs in [`specs/`](specs/README.md) are the source of truth. Start with `specs/README.md`.**

## Rules every agent follows

1. **Model policy.** Implementation tasks (`specs/tasks/T01`–`T14`) run on the latest Sonnet (`model: "sonnet"`),
   one worktree per task. The orchestrator only writes specs, merges waves and runs gates.
2. **Read [`specs/00-ground-rules.md`](specs/00-ground-rules.md) before changing anything.** In short:
   - the engine (`src/engine/`) is pure, deterministic TypeScript with no DOM or Svelte;
   - content is declarative data;
   - the UI changes state only through commands;
   - strict TypeScript: `type` not `interface`, no `enum`, `any`, `as` or `!`.
3. **Originality.** Mechanics, names and copy come from `specs/01-game-design.md` and `specs/02-content-schema.md`.
   `scripts/ci/originality-check.sh` must pass.
4. **Credit.** README and the in-game About show "Inspired by the incremental-game genre, including
   *Universal Paperclips* by Frank Lantz", linking to <https://www.decisionproblem.com/paperclips/index2.html>.
5. **Secrets.**
   - Never commit or read `.env*` or `.vercel/`.
   - The game needs no environment variables, and `VITE_*` values are public.
   - Never bypass the `secret-scan` hook.
6. **Pinning.**
   - Look every dependency version up live and pin it exactly.
   - Pin every GitHub Action to a commit SHA with a version comment.
7. **Git.** Conventional Commits; branches named `<type>/<desc>`; squash-merge PRs; agents never push.
8. **Deployment.** The Vercel Git integration deploys (`specs/07-vercel.md`). CI only validates. Images live in
   Vercel Blob.
9. **Design.** The UI design lives in [`design/`](design/DESIGN.md) ("Discovery One"). `specs/04-ui.md` says how to
   port it.
10. **Done means.** `just ci` passes, and for UI work `just e2e` passes as well (`specs/08-testing.md`).

## Commands

```bash
just sync      # install (frozen lockfile)
just dev       # run locally
just check     # biome, svelte-check, originality, engine purity
just test      # vitest
just sim       # pacing simulation
just e2e       # Playwright against a local production build
just e2e-deployed URL=https://…   # Playwright against a Vercel deployment
just ci        # everything CI runs except e2e and sca
```
