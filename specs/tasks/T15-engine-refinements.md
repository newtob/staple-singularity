# T15 Engine refinements (Refinements wave 1)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `01-game-design.md` §1.1, §3.5, §3.6, §4.0 and
§10.1, `02-content-schema.md` §1 (Message variants), `03-architecture.md` §2 and §3, and `08-testing.md` §2 to §4.

Covers refinements sections D.9 (engine part), E, I.17 (mechanism), A.4 and H (selectors).

## Refinements sections (copied from `specs/tasks/refinements.md`)

> **D.9** At the end of Stage 1, add a purchase called **"Buy AI Agent"** that costs **50 credits**. Buying it ends
> Stage 1 and starts Stage 2. The purchased AI is the voice for all later plot communication, and it addresses the player
> as a sentient being.
>
> **E. Soft-lock prevention (Stage 1 only)**
> 11. Steel strips: when below 100, grant 10 per second, scaled by tick delta. Log "Steel strip sweeping producing
>     results" once per low-stock episode. Stop granting above 100. The grant can restart if stock falls below 100 again.
> 12. Staples: apply the same rule. When below 100, grant 10 per second. Log "sweeping is fun, more staples found" once
>     per episode, and stop above 100.
> 13. Track each episode with an engine-state flag (one for steel, one for staples) so the engine stays deterministic and
>     save-compatible.
>
> **I.17** Some messages repeat verbatim. Audit all repeating log and toast messages, and give each a pool of variants
> chosen deterministically with the seeded RNG.
>
> **A.4** Derive badge counts from engine state through a pure selector, with no separate badge state.
>
> **H.16** Define one explicit Stage 2 goal. Show it in the UI (a visible objective with progress) and have the AI Agent
> voice introduce it when Stage 2 starts.

## Owns
`src/engine/**` **except** the copy in `src/engine/content/messages.ts` (you may add new ids and one placeholder line
each), `src/engine/content/labels.ts` and the titles/descriptions in `src/engine/content/upgrades.ts`.
Also `tests/unit/**`, `tests/content/**`, `tests/sim/bot.ts` (bot policy only, not `PACING`), and `src/ui/view-model.ts`
(expose the new selectors only).

## Do
1. **RNG stream.** Append `'messages'` as the **last** entry of `STREAM_NAMES`. Other streams must keep their seeds.
2. **Message variants.** Add optional `variants` and `speaker` to `Message` and its Zod schema. `appendLog` draws a
   variant from the `messages` stream when the pool has more than one entry and stores `LogEntry.variant`. Add or update
   the text renderer (`messageText(id, params, variant)`, wherever the UI gets log text today) to use the variant.
3. **New message ids** with one placeholder line each (T16 writes the real copy): `msg-rescue-strip` (text exactly
   "Steel strip sweeping producing results"), `msg-rescue-staples` (text exactly "sweeping is fun, more staples
   found"), `msg-ai-agent-bought`, `msg-objective-station`.
4. **Soft-lock rescue** (§3.6): new system `src/engine/systems/rescue.ts`, `desk` phase only, with `RESCUE_THRESHOLD`
   and `RESCUE_RATE` in `constants.ts` and flags in `state.desk.rescue`.
5. **Buy AI Agent** (§3.5): `AI_AGENT_COST = 50` in constants; command `buyAiAgent`; `checkPhaseTransitions` no longer
   moves `desk → station` on reputation. On purchase: spend credits, `enterPhase(state, 'station', ctx)`, log
   `msg-ai-agent-bought`, then `msg-objective-station`. `ms-compute-online` must still fire (keep its `phaseAtLeast`
   condition or fire it directly, whichever keeps the milestone test green).
6. **`noteGlitch` command** (`03-architecture.md` §3): appends `msg-glitch-advisory` with a variant; `locked` outside
   `station`/`belt`.
7. **Strip samples** (§10.1): `state.desk.stripSamples`, one sample per whole game second while the human market is
   open, at most `STRIP_SAMPLE_COUNT = 11`. `STRIP_RUNOUT_WARN = 60`.
8. **Selectors** in `src/engine/views.ts`: `panelBadges(state)` (§10.1) and `stageObjective(state)` (§4.0). Return plain
   readonly data, for example
   `{ title: string; steps: readonly { label: string; current: number; target: number; done: boolean }[] }`.
   Read targets from constants and content (`m-unsupervised` cost), not literals. Expose both through the view model.
9. **Save version 2** (`03-architecture.md` §2): bump `GameState.version` and `SAVE_VERSION`, add `MIGRATIONS[1]`, and
   update the Zod save schema. Old v1 saves must load.
10. **Bot:** `tests/sim/bot.ts` buys the AI Agent as soon as it can (`08-testing.md` §3). Do not touch `PACING`.
11. **Tests** (Vitest): rescue (grant scaling by dt, clamp, one log per episode, restart after recovery, desk only, not
    in `staplesTotal`); buyAiAgent (locked, unaffordable, success → station); badges (both rules, edge cases); objective
    (desk, station, undefined later); variant selection is deterministic and stored; variant placeholders match;
    migrate v1 → v2; `messages` stream does not change other streams' draws; noteGlitch.
12. Regenerate e2e fixtures (`just fixtures`) because the save format changed. Do not retune pacing. If `just sim` fails
    only on the **timing** assertions, that is expected (T19 retunes) — report the numbers. Any other sim failure
    (softlock, milestones, ending) must be fixed.

## Rules (repeat of the ground rules)
- Read `specs/00-ground-rules.md` first.
- Strict TypeScript: `type` not `interface`; no `enum`, `any`, `as` (except `as const`) or `!`.
- Engine purity: no DOM or Svelte in `src/engine/`; deterministic; seeded RNG only (no `Math.random`, `Date.now`).
- Never push. Never read or commit `.env*` or `.vercel/`. Conventional Commits. Branch named `feat/engine-refinements`.
- Run git only inside your worktree; never check out branches in the main repo.

## Done when
- `just check`, `just test` and `just build` pass; `just sim` passes except possibly the per-stage timing assertions.
- `just ci` passes apart from those timing assertions (report them).
- Report: files changed, commands run with results, sim timings, deviations from spec.
