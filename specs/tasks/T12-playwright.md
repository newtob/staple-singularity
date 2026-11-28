# T12 Playwright: local and deployed (Wave 5)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md` §4, `07-vercel.md` §5 and §6, and `08-testing.md`
§5 and §6 in full.

## Owns
`playwright.config.ts`, `e2e/**` (except `e2e/fixtures/*.ss1`, which T11 owns), and enabling instructions inside
`.github/workflows/e2e-deployed.yml`. The workflow stays disabled.

## Do
1. Write the config: projects, `webServer` for local runs, bypass headers when the secret is set, and artifacts.
2. Write the shared fixture: CSP and console-error collectors, plus the helpers.
3. Write every suite in §5.4. Use `expect.poll` for time-based checks. No fixed sleeps longer than the time the
   mechanic needs.
4. Add `@axe-core/playwright`, pinned.
5. Run the suites locally on all three projects. Then, if a Vercel preview or production URL exists, run
   `just e2e-deployed URL=…`. If none exists yet, say so in the report.

## Done when
- `just e2e` passes on `chromium-desktop`, `mobile` and `webkit`, with zero CSP violations.
- `deployed.spec.ts` is skipped locally and passes against a deployment once one exists.
- The report includes per-suite pass counts and the flake rate over 3 repeated runs (`--repeat-each=3`).
