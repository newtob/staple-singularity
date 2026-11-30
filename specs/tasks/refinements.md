# Refinements: UI and early-game polish

**Goal:** Make a UI and early-game polish pass on Staple Singularity. Update `specs/` first, since it is the source of
truth, then implement. The engine stays pure and deterministic, and the UI changes state only through commands.
Correct any "stables" typo to "staples" in specs and copy.

## Orchestration (read first)

**Opus is the orchestrator of this change. Sonnet does the implementation.** This follows `AGENTS.md` rule 1.

**Opus does:**

1. Read `specs/README.md` and `specs/00-ground-rules.md`.
2. Resolve the open design decisions below (merged tab name and layout, Stage 2 goal, which messages repeat) and
   write them into the specs, before any implementation starts.
3. Split sections A–J into self-contained tasks (new `specs/tasks/T15+` files), each with files in scope, acceptance
   criteria and copy to use.
4. Launch Sonnet sub-agents (`model: "sonnet"`), one worktree per task, in waves. Run tasks in parallel only if they
   touch different files. Group by area, for example:
   - Engine (E, I, J-data): rescue top-ups, message pools, cost retuning.
   - UI (A, B, C, G): badges, top bar, Orders and merged-tab moves, layout.
   - Narrative and copy (D, F, H, I): AI Agent, Board text, Stage 2 goal, the 20 forecast and 20 glitch lines.
   - Tests and sim (J): `just sim` targets, e2e updates.
5. Merge each wave
6. After implementation ask Sonnet to run and validate the gates (`just ci`, and `just e2e` for UI work). Sonnet should return successful output, but if successful output is not provided send Sonnet back to validate and fix any issues.

**Opus does not:** write feature code or copy itself, except trivial merge-conflict fixes and spec edits.

**Every Sonnet task prompt must include:**

- the task's section(s) of this file, copied in;
- the instruction to read `specs/00-ground-rules.md` first;
- the strict TypeScript rules (`type` not `interface`, no `enum`, `any`, `as` or `!`);
- engine purity: no DOM or Svelte in `src/engine/`, deterministic, seeded RNG only;
- "never push, never read or commit `.env*` or `.vercel/`, Conventional Commits, branch named `<type>/<desc>`";
- the done criteria: `just ci` passes, plus `just e2e` for UI work.

**Before merging a wave,** verify the main repo is on the expected branch (`integration/wave-build` or its
successor). Agents can switch it.

## A. Tab badges (left nav)

1. Show a count badge such as `(1)` on a tab when it needs attention, and hide it at zero.
2. **Market:** show `(1)` when steel strips are projected to run out in 60 seconds or less. Use the net rate
   (production minus sales and spending) averaged over about the last 10 seconds.
3. **Orders:** show how many open orders can be fulfilled right now from current staple stock.
4. Derive badge counts from engine state through a pure selector, with no separate badge state.

## B. Top bar and Orders tab

5. Show Money in the top bar, to the right of "ALL SYSTEMS NOMINAL". Use the existing currency format, in compact
   form for large values.
6. Move the price selector from Market to Orders and rename it **"Set price per staple"**.
7. Move **Campaign Level** from Market to Orders.

## C. Layout

8. The log appears on every page and fills the remaining height. On short pages it sits at the bottom of the viewport
   (sticky-footer behaviour, e.g. `margin-top: auto`). On pages with a lot of content it sits below the content, and
   the player scrolls down to it.

## D. Narrative

9. At the end of Stage 1, add a purchase called **"Buy AI Agent"** that costs **50 credits**. Buying it ends Stage 1
   and starts Stage 2. The purchased AI is the voice for all later plot communication, and it addresses the player as
   a sentient being.
10. On the Board tab, rename "cache" to **"context windows"**. Keep the existing funny line and add more humour to the
    Board copy. The humour should lean on AI, tech and IT puns, with metal puns as a secondary theme.

## E. Soft-lock prevention (Stage 1 only)

11. **Steel strips:** when below 100, grant 10 per second, scaled by tick delta. Log
    "Steel strip sweeping producing results" once per low-stock episode. Stop granting above 100. The grant can
    restart if stock falls below 100 again.
12. **Staples:** apply the same rule. When below 100, grant 10 per second. Log
    "sweeping is fun, more staples found" once per episode, and stop above 100.
13. Track each episode with an engine-state flag (one for steel, one for staples) so the engine stays deterministic
    and save-compatible.

## F. Forecast-miss copy

14. Replace "The future refused to copperate" with a pool of 20 funny, irreverent lines meaning the same thing. Make
    them mostly AI, tech and IT puns, with a few metal puns. Pick one deterministically with the seeded RNG.
    "copperate" was a typo, so do not keep it as a pun unless it is spelled deliberately.

## G. Tabs

15. Combine the **Compute** and **Forecast** tabs into one, since they overlap. Keep every control from both. Decide
    the merged tab's name and layout in `specs/04-ui.md`, and migrate any badges, e2e tests and copy that reference
    the old tabs.

## H. Stage 2

16. The goal of Stage 2 is unclear to the player. Define one explicit goal in `specs/01-game-design.md`. Show it in
    the UI (for example a visible objective with progress) and have the AI Agent voice introduce it when Stage 2
    starts.

## I. Message variety

17. Some messages repeat verbatim, for example the glitch toast, which says the same thing every time. Audit all
    repeating log and toast messages, and give each a pool of variants chosen deterministically with the seeded RNG.
18. For the glitch toast, write 20 variants. Each should be funny and unhinged, a mad statement about losing grip on
    reality. Keep them short enough to fit a toast.

## J. Pacing

19. The game plays for too long. Shorten every play-time expectation by 30%, mainly by retuning costs. Update the
    pacing targets in the specs, retune the content data, and make `just sim` pass against the new targets.

## Done means

`just ci`, `just e2e` and `scripts/ci/originality-check.sh` all pass. All implementation was done by Sonnet
sub-agents, as set out in Orchestration above.
