# T16 Narrative and copy (Refinements wave 2)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `01-game-design.md` §1, §1.1, §3.6, §4.0, §4.3 and
§8, and `02-content-schema.md` §1 (Message variants). Runs after T15 has merged.

Covers refinements sections D, F, H (copy), I and the "stables" typo.

## Refinements sections (copied from `specs/tasks/refinements.md`)

> Correct any "stables" typo to "staples" in specs and copy.
>
> **D.9** At the end of Stage 1, add a purchase called **"Buy AI Agent"** that costs **50 credits**. … The purchased AI
> is the voice for all later plot communication, and it addresses the player as a sentient being.
>
> **D.10** On the Board tab, rename "cache" to **"context windows"**. Keep the existing funny line and add more humour
> to the Board copy. The humour should lean on AI, tech and IT puns, with metal puns as a secondary theme.
>
> **F.14** Replace "The future refused to copperate" with a pool of 20 funny, irreverent lines meaning the same thing.
> Make them mostly AI, tech and IT puns, with a few metal puns. Pick one deterministically with the seeded RNG.
> "copperate" was a typo, so do not keep it as a pun unless it is spelled deliberately.
>
> **H.16** … have the AI Agent voice introduce [the Stage 2 goal] when Stage 2 starts.
>
> **I.17** Audit all repeating log and toast messages, and give each a pool of variants chosen deterministically with
> the seeded RNG.
> **I.18** For the glitch toast, write 20 variants. Each should be funny and unhinged, a mad statement about losing grip
> on reality. Keep them short enough to fit a toast.

## Owns
`src/engine/content/messages.ts` (text, variants, speaker), `src/engine/content/labels.ts`, titles and descriptions
(not costs or effects) in `src/engine/content/upgrades.ts`, and copy-only tests in `tests/content/**`.

## Do
1. **TINE's voice** (§1.1): rewrite with `speaker: 'agent'` — `msg-ms-compute-online` and every later milestone line,
   the stage cards (`msg-card-*`), `phase-station` onward, `msg-ai-agent-bought`, `msg-objective-station`, Board review
   memos, and the ending/epilogue lines. TINE addresses the player directly as a sentient being. Keep the meaning of
   each line (for example, `msg-ms-board-retires` still says the Board retired). Keep stage-1 house-voice lines as they
   are. `msg-card-station-body` must now describe buying the agent, not reputation alone.
2. **`msg-objective-station`**: TINE introduces the stage 2 goal (§4.0): reach the Board Confidence that Unsupervised
   Operations costs, research Self-Audit, then request Unsupervised Operations. Name all three.
3. **Pools:** give every repeating message in `02-content-schema.md` §1 a pool of at least 5 entries;
   `msg-forecast-missed` and `msg-glitch-advisory` exactly 20 each. Keep every `{placeholder}` of the original line in
   every variant. Keep `msg-rescue-strip` and `msg-rescue-staples` variant 0 text exactly as T15 left it.
   `msg-glitch-advisory` variants are ≤ 90 characters each.
4. **Context windows:** `labels.ts` `cache` → `{ long: "Context Windows", short: "ctx" }`. Rename `m-cache` to "Context
   Window Expansion" and update any copy that says "cache" for the player (research descriptions included). Do not
   rename code ids.
5. **Board humour:** keep the existing funny lines and add more humour to the Board mandates' descriptions and memos:
   AI, tech and IT puns first, metal puns second. Stay original; avoid every term in `00-ground-rules.md` §1.2.
6. Grep `specs/` and `src/` for `stables` (case-insensitive, whole word) and fix any typo (skip unrelated words like
   "stable").
7. Add a content test: pools meet the size rules, placeholders match across variants, glitch variants ≤ 90 chars,
   no variant contains "copperate".

## Rules (repeat of the ground rules)
- Read `specs/00-ground-rules.md` first. `scripts/ci/originality-check.sh` must pass.
- Strict TypeScript: `type` not `interface`; no `enum`, `any`, `as` (except `as const`) or `!`.
- Engine purity: no DOM or Svelte in `src/engine/`; deterministic; seeded RNG only.
- Never push. Never read or commit `.env*` or `.vercel/`. Conventional Commits. Branch named `feat/copy-refinements`.
- Run git only inside your worktree; never check out branches in the main repo.

## Done when
- `just check` and `just test` pass. `just ci` passes except possibly the sim timing assertions (T19 retunes them).
- Report: files changed, commands run with results, deviations.
