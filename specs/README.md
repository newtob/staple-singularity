# Staple Singularity: implementation specs

An original incremental (idle) game for the browser. An AI runs a staple maker, and over four stages "fastening" grows from
paper to spacetime. The stack is Svelte 5, Vite and TypeScript, built as a static site and hosted on Vercel. The repo is
public.

## Model policy (read first)

- **All implementation tasks (T01 to T14) run on the latest Sonnet.** Launch each one as a `general-purpose` agent with
  `model: "sonnet"`, which currently resolves to Sonnet 5.5 (`claude-sonnet-5-5`), and `isolation: "worktree"`.
- **The orchestrator** (Opus) only writes these specs, merges each wave and runs the `just ci` gate between waves. It does
  not implement task scope itself.
- **If a task fails twice**, re-brief it to Sonnet with a narrower scope. Do not escalate to Opus by default.
- **Each agent reads** `00-ground-rules.md`, its own task file and the spec sections that task file lists, and nothing
  more. Its final report lists the files it changed, the commands it ran and their results, and any deviation from the spec.

## Reading order

| File | What it holds |
|---|---|
| `00-ground-rules.md` | Non-negotiable rules: architecture, determinism, TypeScript, originality, secrets |
| `01-game-design.md` | The game: stages, resources, mechanics, formulas, pacing, ending, prestige |
| `02-content-schema.md` | Typed, declarative content (upgrades, milestones, labels, messages) |
| `03-architecture.md` | Engine and UI layout, state, loop, commands, save, number formatting |
| `04-ui.md` | Porting `design/` (Discovery One) to Svelte 5, shadcn-svelte and Tailwind v4 |
| `05-repo-tooling.md` | Toolchain, pins, `justfile`, `prek.toml`, Biome, tsconfig, ignore files |
| `06-ci-security.md` | GitHub Actions, layered secret detection, SAST/SCA, Dependabot, rulesets |
| `07-vercel.md` | Vercel Git integration, `vercel.ts`, headers/CSP, caching, Blob images, dashboard checklist |
| `08-testing.md` | Unit, content graph, simulation, determinism, save, and Playwright local and deployed |
| `tasks/T*.md` | One file per Sonnet task |

## Waves

```mermaid
flowchart LR
  W0[Wave 0: specs<br/>orchestrator] --> T01
  T01[T01 Scaffold] --> T02[T02 Hooks & secrets]
  T01 --> T03[T03 CI]
  T01 --> T04[T04 Vercel]
  T01 --> T05[T05 Engine core]
  T01 --> T06[T06 UI shell]
  T05 --> T07[T07 Stage 1-2 systems]
  T05 --> T08[T08 Content]
  T05 --> T09[T09 Stage 3-4 systems]
  T06 --> T10[T10 Panels]
  T07 --> T10
  T09 --> T10
  T07 --> T11[T11 Simulation & balance]
  T08 --> T11
  T09 --> T11
  T10 --> T12[T12 Playwright]
  T11 --> T12
  T10 --> T13[T13 Docs]
  T12 --> T14[T14 Review]
  T13 --> T14
```

| Wave | Tasks (run in parallel within a wave) |
|---|---|
| 1 | T01 |
| 2 | T02, T03, T04, T05, T06 |
| 3 | T07, T08, T09 |
| 4 | T10, T11 |
| 5 | T12, T13, then T14 |

**Refinements pass** (`tasks/refinements.md`, integration branch `integration/refinements`):

| Wave | Tasks |
|---|---|
| R1 | T15 Engine refinements |
| R2 | T16 Copy, T17 Shell UI, T18 Panels UI (in parallel) |
| R3 | T19 Pacing retune |
| R4 | T20 Gates: validate and fix |

Tasks in the same wave own disjoint paths, and each task file lists the paths it owns. If a task needs to change a file it
does not own, it stops and reports the needed change instead of making it.

## How the orchestrator runs a wave

1. Launch each task in the wave as its own Agent call, all in one message, using the prompt template below.
2. When they finish, merge each worktree branch into the integration branch in task order and resolve conflicts.
3. Run `just ci`. If it is red, send the failing output back to the task that owns the failing path.
4. Run the next wave.

Prompt template:

```
You are implementing task <ID> of Staple Singularity.
Repo: <path>. Read specs/00-ground-rules.md, then specs/tasks/<ID>-*.md, then only the spec sections it lists.
Own only the paths the task lists. Finish when every "Done when" command passes. Report: files changed, commands run
with results, deviations from spec.
```

## Definition of done (every task)

- Every "Done when" command in the task file passes locally.
- `just check` and `just test` stay green. (Before T01 lands, the task's own commands are the gate.)
- The task adds no secrets, no `.env` files, no unpinned dependencies and no unpinned actions.
- Every new engine behaviour has tests.
- The report names any spec deviation and its reason.
