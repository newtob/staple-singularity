# 08. Testing

Vitest runs the engine headless. Playwright runs the built site, both locally and against Vercel deployments. Every engine
change ships with tests (`00-ground-rules.md`).

## 1. Vitest projects (`vitest.config.ts`)

| Project | Includes | Notes |
|---|---|---|
| `unit` | `tests/unit/**`, `src/**/*.test.ts` | Fast. Runs on every commit in CI's `test` job |
| `content` | `tests/content/**` | Schema and graph checks on content tables |
| `sim` | `tests/sim/**` | Long-run bot. Runs as CI's `sim` job with a 10 min timeout |

Coverage (v8): at least 85 % lines for `src/engine/**`. The UI is covered by Playwright instead.

## 2. Unit and property tests (engine)

- **RNG:**
  - The same seed gives the same sequence.
  - Streams are independent: drawing from `orders` does not change the `market` sequence.
  - The state serialises and restores mid-sequence.
- **Each system** gets table-driven tests of its formulas from `01-game-design.md`:
  - press, strip cost, order spawn weights against price, fill, expiry;
  - campaign cost, bench and line press output;
  - cycle cap, forecast payout and refund, quarterly review hit and miss;
  - mandate costs, supplier effects;
  - belt mining limited by each of rigs, drivers and reserve;
  - power throttling and cells, attrition probability with shielding;
  - binding cost, coherence cap, entropy rise and unravel;
  - fold award formula.
- **Commands:** every command returns `Result.err` with the right reason when it is locked, unaffordable or already
  owned, and leaves state unchanged.
- **Determinism:** take a seed and a 2,000-command scripted log, run it twice, and compare `hash(state)`, which must be
  equal. Also store the hash for seed 42 as a golden value. When that hash changes intentionally, update it in the same
  PR and explain why.
- **Engine purity:** `scripts/ci/engine-purity.sh` greps `src/engine` for banned globals and imports
  (`05-repo-tooling.md` §5), and a test asserts that the script passes.
- **Numbers:** boundary tests for `format/numbers.ts`.

## 3. Content graph and simulation

**Content tests:**
- Every table parses with its Zod schema.
- Ids are unique, and every `requires` or `owned` reference exists.
- No dependency cycles.
- Every upgrade is **reachable**: a breadth-first search over a "buy everything visible and affordable with infinite
  resources" policy reaches every upgrade id from the start of its phase.
- Each required id from `02-content-schema.md` §3 is present.
- Fuzz: `evaluate()` never throws on 1,000 random states.

**Simulation bot (`tests/sim/bot.ts`):** a deterministic policy over `dispatch`, with "competent, not optimal" play.
- **Stage 1:**
  - Press 5×/s until the first Bench Press.
  - Keep the price at the 60th percentile of the open ceilings.
  - Buy strip when it is below 1.05× the 5-minute average, or when strip falls below 200.
  - Buy a campaign when credits are at least 2× its cost.
  - Fill orders as soon as possible.
  - Buy Bench and Line presses whenever affordable with 20 % headroom.
  - Buy the AI Agent as soon as the reputation gate is reached and it is affordable.
- **Stage 2:**
  - Commit 50 % of cycles to each forecast, picking the AR(1)-likely bucket.
  - Buy upgrades in cost order when affordable.
  - Spend confidence in the order core, cache, core, delegated purchasing, procurement, then save for unsupervised.
  - Acquire suppliers when credits are at least 3× the cost.
- **Stage 3:** keep the ratios rigs : drivers : foundries at 8 : 3 : 1, add collectors and cells to keep supply at least
  1.1× demand, survey until all sectors are revealed, and buy shielding research first.
- **Stage 4:** bind the cheapest adjacent region whenever coherence allows.
- **Ending:** choose Close the Loop.

**Pacing assertions** (`tests/sim/pacing.test.ts`):
- Run seeds 1, 2 and 3.
- Assert that each stage's duration is within `01-game-design.md` §9: S1 7–14 min, S2 21–42 min, S3 31–53 min,
  S4 31–63 min.
- Assert that every milestone fires in order and that the run ends.
- Print a pacing table, written as the JSON artifact `sim-report.json`.
- **Softlock guard:** if no progress metric (`staplesTotal`, `reputation`, owned count, phase) moves in 10 game
  minutes, the test fails and names the state.
- **Fixtures:** `tests/fixtures/make-fixtures.ts` runs the bot with seed 7 and writes the save at the start of each
  phase (export format `SS1:` base64) to `e2e/fixtures/{desk,station,belt,beyond,last-fastening}.ss1`. These files are
  committed and regenerated with `just fixtures`.

## 4. Save tests

- Serialise → parse → deep-equal round-trip.
- `migrate` has one test per version.
- The import rejects bad input (malformed base64, a bad prefix, a schema violation, a future version) with
  `Result.err`.
- The prestige key survives Reset run, and is cleared only by Wipe everything.

## 5. Playwright: local and deployed

### 5.1 Configuration (`playwright.config.ts`)

- **Base URL:** `baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:4173'`.
  - When it is local, `webServer` runs `pnpm build && pnpm preview`, and `vite.config.ts` `preview.headers` serves the
    production security headers from `src/ui/security-headers.ts`.
- **Projects:**
  - `chromium-desktop` (1280×800);
  - `mobile` (Chromium, 360×740, `isMobile`, `hasTouch`);
  - `webkit` (desktop), only when `E2E_WEBKIT=1`. CI leaves it out: it was half the run time, and its apt install
    once hit the job timeout (run 47163792085). Run it locally before a release.
- **Retained output:** `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`,
  and the HTML report goes to `playwright-report/`.
- **Bypass headers:** when `VERCEL_AUTOMATION_BYPASS_SECRET` is set, add `extraHTTPHeaders`:
  `{ 'x-vercel-protection-bypass': secret, 'x-vercel-set-bypass-cookie': 'true' }`. The secret is never logged.
- **Deployed runs:** `deployed.spec.ts` runs only when `E2E_BASE_URL` starts with `https://`. In that case use
  `retries: 2`.
- **Shared fixture** (`e2e/support/game.ts`), used by every test:
  - collects `console` errors and `securitypolicyviolation` events (through `page.addInitScript`);
  - fails the test if any occurred;
  - offers helpers `importSave(name)`, `openPanel(id)`, `stage()` and `waitForTicks(n)`.

### 5.2 Running

| Where | Command | When |
|---|---|---|
| Local build | `just e2e` | Before every PR; CI's `e2e` job runs the same |
| Vercel preview | `set -a; source .env; set +a; just e2e-deployed URL=https://<preview>` | After the preview is ready |
| Vercel production | `just e2e-deployed URL=https://<prod>` | After each merge to `main` |
| GitHub Action (optional) | `e2e-deployed.yml` on `deployment_status` | When running locally isn't possible or advisable (`06-ci-security.md` §4) |

### 5.3 Stable selectors (`data-testid`)

| Area | Test ids |
|---|---|
| Shell | `app-root` (carries `data-stage`), `eye`, `mission-clock`, `topbar-credits`, `sidebar-<panel>`, `badge-<panel>`, `objective`, `log` |
| Stage 1 | `press`, `staples-count`, `strip-count`, `credits`, `reputation`, `price-input` (Orders), `buy-strip`, `buy-campaign` (Orders), `buy-bench`, `buy-line`, `order-row-<id>`, `fill-<id>`, `buy-ai-agent` |
| Stage 2 | `cycles-meter`, `forecast-bucket-<0-3>`, `forecast-commit`, `confidence`, `quarter-timer`, `mandate-<id>`, `upgrade-<id>`, `supplier-<n>` |
| Stage 3 | `build-<structure>-<1/10/100>`, `sector-table`, `power-supply`, `power-demand` |
| Stage 4 | `bind-<regionId>`, `coherence`, `entropy`, `region-table` |
| Ending | `ending-loop`, `ending-letgo`, `observatory`, `folds` |
| Settings and save | `menu`, `settings-open`, `reduce-motion`, `preview-effect`, `export`, `import-text`, `import-submit`, `reset-run`, `wipe-all`, `about-credit-link` |

These ids change only together with the tests that use them.

### 5.4 Suites

**`design.spec.ts`:** core parts of the design are implemented.
- For each stage fixture, the computed styles on `app-root` match `design/tokens.css`. Check `--primary`,
  `--background` and the body background colour for stages 1 to 4, using a table of expected values read from
  `tokens.css` at test time.
- `document.fonts.check('16px Jost')` is true, and no request goes to `fonts.googleapis.com`.
- The Eye has the `.hal` class, and its state differs between stage 1 (dim) and stage 2 (lit).
- The mission clock matches `/MISSION T\+ \d{2}:\d{2}:\d{2}/` at stages 1 to 3, and shows `T+ ———` at stage 4.
- Locked sidebar panels have `aria-disabled="true"` and a lock icon, and unlock after the stage gate.
- Toast: a forced advisory renders bottom-right with a 4px left border in the primary colour.
- **Glitch:**
  - With motion on, `preview-effect` adds `.glitching` to the root promptly (target 100 ms; the test allows 300 ms for slow CI runners) and removes it within 1.5 s.
  - With `reduce-motion` on, or with `page.emulateMedia({ reducedMotion: 'reduce' })`, it does not add `.glitching`.
  - The stage 4 backdrop has `animation-play-state: paused` or no animation when reduced motion is on.
- Headings are uppercase (`text-transform`) with letter-spacing at least `0.1em`.
- **Mobile project:**
  - `document.documentElement.scrollWidth <= 360`;
  - bottom navigation is visible;
  - the Research Drawer opens;
  - resource labels use the `short` forms from `labels.ts`.

**`a11y.spec.ts`:**
- For each stage fixture, `AxeBuilder` with tags `wcag2a`, `wcag2aa` and `wcag21aa` reports no `serious` or `critical`
  violations.
- Keyboard: Tab order reaches `press`, and Space on the body presses a staple (`staples-count` +1). Space inside
  `price-input` does not.
- `log` has `role="log"` and `aria-live="polite"`.

**`logic-stage1.spec.ts`** (fresh game, after wiping storage):
- `press` 10× gives `staples-count` = 10 and `strip-count` = 990.
- Raising the price to the maximum stops new orders appearing. A sensible price makes orders appear within
  `ORDER_INTERVAL_BASE` × 2 s.
- **Filling an order:** fill one when stock allows. `credits` goes up by qty × price and `reputation` goes up by the rep
  value.
- **Expiry:** on a fixture with an order 1 s from its deadline, wait, then check the order is gone and reputation went
  down.
- After `ms-first-credit`, `buy-bench` is enabled. Buying it makes `staples-count` increase without clicks
  (`expect.poll`).
- **Gate:** importing the `desk` fixture with reputation 99, then filling one order, shows `buy-ai-agent`. Clicking it
  switches `data-stage` to 2, unlocks Cognition, and shows the stage-2 `objective`.
- **Badges:** with an order whose qty is at most `staples-count`, `badge-orders` shows `(n)` with n ≥ 1; it is hidden
  when no order can be filled. `badge-market` appears when strip is about to run out.
- **Top bar:** `topbar-credits` matches `credits` after filling an order.
- **Log on every page:** `log` is visible on Desk, Market and Orders.

**`logic-stage2.spec.ts`** (`station` fixture; compute and forecast controls live on the `cognition` page):
- The cycles meter never exceeds its cap over 20 s.
- **Forecast:**
  - Commit cycles to a bucket, wait for resolution, and confirm that either `insight` increased or 25 % of the cycles
    came back.
  - The fixture's seed makes the first resolution deterministic, and the test asserts the exact outcome.
- **Quarterly review:** fast-forward to the quarter end (the fixture is saved 2 s before it), and confidence changes by
  the expected amount.
- `mandate-m-core` spends confidence and raises the cycle rate.
- Buying a research node reveals its dependent node.
- `mandate-m-unsupervised`: confirm the Alert Dialog. Then `data-stage` = 3 and the "Human market closed" alert shows.

**`logic-stage3.spec.ts`** (`belt` fixture):
- `build-survey-1` reveals a sector in `sector-table` within the survey time.
- With foundries and rigs, staples rise over 5 s.
- Power supply oscillates. Two samples 30 s apart differ.
- Buying shielding research lowers the displayed attrition risk.
- **Gate:** a fixture saved just before `r-binding-theory`; buying it moves to stage 4.

**`logic-stage4-ending.spec.ts`** (`beyond` and `last-fastening` fixtures):
- `bind-<adjacent>` spends coherence and lowers entropy by 8.
- Last Fastening, **Close the Loop:** `folds` > 0. After reload and Reset run, the folds are still present and
  `data-stage` = 1.
- Last Fastening, **Let Go:** the epilogue lines appear in `log`, then the `observatory` is visible with stage times.

**`persistence.spec.ts`:**
- **Autosave:** press 5×, wait for autosave (the fixture sets a short interval through a Settings debug toggle, or wait
  26 s), reload, and the count is preserved.
- **Export and import:**
  - Export text, wipe, then import, and the state is equal.
  - Garbage input gives a Fault toast and no state change.
- **Offline catch-up:** set `savedAt` 10 minutes in the past through `page.addInitScript` (edit `localStorage` before
  load). After load, the "While you were away" toast shows and staples increased.

**`deployed.spec.ts`** (remote only):
- **Headers:** the response for `/` has exactly the headers and CSP from `security-headers.ts`, and `Cache-Control`
  includes `must-revalidate`.
- **Caching:** every `/assets/*` request in a page load has `immutable`.
- No console errors and no `securitypolicyviolation` events during a 30 s smoke run (press, buy, open every panel).
- Every `IMAGES` URL returns 200 with `content-type: image/webp`.
- `/does-not-exist` returns 404.
- `about-credit-link` points to the credit URL.
- The site is served over HTTPS with HSTS present.

## 6. CSP-violation coverage

The shared fixture fails any test that triggers a `securitypolicyviolation`. Running the design suite with glitches
forced therefore proves that the glitch engine works under the CSP.

## 7. Security verification (manual, recorded in the T14 report)

1. `prek run -a -q` is green.
2. On a scratch branch: `echo 'aws_secret_access_key = "AKIA…fake…"' > leak.txt && git add leak.txt && git commit`. The
   commit is **blocked**.
3. In a throwaway clone, commit the same file with `SKIP=secret-scan`. `just secrets` exits non-zero. Then delete the
   clone. It is never pushed.
4. `bash scripts/ci/check-workflows.sh` and `actionlint` are green.
