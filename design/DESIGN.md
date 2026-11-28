# Staple Singularity: design direction

**Chosen direction: Option 4, "Discovery One"** (a clinical, symmetrical look inspired by *2001: A Space Odyssey*), with a periodic glitch system borrowed from the cyberpunk option.

Staple Singularity is an original incremental game (see `specs/01-game-design.md`). It starts as a small, relatable human business and ends in a world far from human understanding. The interface carries that story: it is calm and clean at the start, and slowly shows that the system has a mind of its own.

> Reference only. No film name, logos, characters or dialogue. The eye is an original device. All copy here is original.
>
> Prototype copy, panel names and resource names (trust, operations, creativity, processors, memory, probes, swarm, combat) are **placeholders from an earlier draft**. The real names, panels and copy come from `specs/01-game-design.md`, `specs/02-content-schema.md` and `src/engine/content/`. `specs/04-ui.md` explains the Svelte port.

## Files

| File | Purpose |
| --- | --- |
| `prototype.html` | Open this to play the design. Stage switcher, glitch preview controls, toast triggers, component kit. |
| `tokens.css` | The four stage token sets (shadcn token names). The source of truth for colour. |
| `discovery-one.css` | Component styling, layout, eye, stage backdrops, glitch and toast. |
| `glitch.js` | Framework-free glitch engine with the cadence table. |
| `prototype.js`, `prototype.css` | Prototype content, panels, toast engine and page chrome. Content reference, not production code. |
| `preset.json` | Decoded shadcn preset and what this design overrides. |
| `component-map.md` | All 66 shadcn components mapped to a job in the game. |

Run the prototype by opening `prototype.html` (it loads Jost from Google Fonts). `?stage=3` jumps to a stage and `?speed=6` runs the glitch cadence six times faster.

## Base

- Preset `b3L1H2ZgRe`: style **mira**, base and theme **mist**, radius default, Remix Icon, menus default-translucent.
  `pnpm dlx shadcn@latest init --preset b3L1H2ZgRe`
- Overrides: **Jost** for all text (Inter and JetBrains Mono from the preset are not used in the game UI), radius **2px**, headings uppercase with wide tracking.
- Stages are applied with `data-stage="1".."4"` on a container. Every shadcn token is redefined per stage, so components never need stage-specific code.

## The four stages

| Stage | Name | Look | Eye |
| --- | --- | --- | --- |
| 1 | Earth Orbit · Dawn | Clean white console. Flat red primary, hairline borders, a single faint centre line. | Dim grey |
| 2 | Station · Cognition | Black cockpit. Red top rule. Flat yellow and blue readouts (progress bars). | Red, lit, slow pulse |
| 3 | Deep Space · Jupiter-class | Pure black. Perspective corridor grid, a black slab on the horizon, white primary button. | Larger, brighter pulse |
| 4 | Beyond The Infinite | Slit-scan colour tunnel (red, amber, blue, teal) behind pale panels. Nothing panics, which is the point. | White, calm |

Panels unlock with the stage (full table in `specs/01-game-design.md` §10): Desk, Market, Orders and Automation at stage 1; Compute, Forecast, Board, Research and Supply Chain at 2; Belt and Power at 3; Cosmos at 4. The sidebar shows locked areas with a lock icon. At stage 3 the human market panels are replaced by a "Human market closed" alert.

## Glitch system

The goal is to make the system feel like it has a mind of its own. It starts rarely and becomes frequent.

| Stage | Glitch | Cadence |
| --- | --- | --- |
| 1 | none | n/a |
| 2 | Whole screen | once every **5 minutes** |
| 3 | Whole screen | once every **1 minute** |
| 4 | Ripple through each heading individually | every **15 seconds** |

**Whole-screen glitch** (about 560 ms, stages 2 and 3). The UI is cloned into horizontal bands that jump sideways in steps, text gets a red/blue colour split, a thin red, amber and blue tear line sweeps down, and the eye flickers. Translation only; there is no full-screen luminance flash.

**Heading ripple** (about 1.2 s total, stage 4). Every visible heading (`.card-t`, `.brand .bn`) glitches on its own: text scrambles through block glyphs and digits then resolves, with a colour split and a sliced offset. Headings start nearest the eye and ripple outward, about 80 ms apart, so it reads as something moving through the interface.

**Colour.** Glitch colours are the film-console primaries (`--glitch-red`, `--glitch-blue`), not neon, so it stays in the Discovery One world.

**Voice.** At stages 2 and 3 a toast follows the glitch: *Advisory: a momentary irregularity was noted. Please disregard.* Stage 4 never explains.

**Rules**
- Respects `prefers-reduced-motion` and `<html data-motion="off">` (the prototype has a Reduce motion switch). The real game needs the same setting.
- **Cadence runs on play time, not wall-clock.** The clock only advances while the tab is visible, the engine is not paused and `isActive()` is true (for example, not on a pause menu). Time away is never caught up, so nothing bursts on return.
- The count resets on every stage change; the first glitch comes one full interval of play into the stage.
- To keep progress across reloads, save `getElapsed()` with the game state and call `setElapsed()` on load.
- Large areas never flash light/dark. Keep any future effect under three flashes a second.

**Tuning.** `StapleGlitch.CADENCE` holds the intervals in ms. `scale` speeds everything up for review. `jitter` is not implemented; add it if a perfectly regular rhythm feels mechanical.

**Porting to Svelte 5.** Port `glitch.js` to `src/ui/glitch.ts` and expose it as an attachment or action on the app root (`{@attach glitch(() => stage)}`). Call `restart()` in an `$effect` that depends on `stage`, and `stop()` on teardown (see `specs/04-ui.md` §4). The engine clones `.gc` for the screen glitch, so keep one element that holds the whole UI (header, sidebar, body) and give it that class or change the selector.

## Toasts

The new shadcn **Toast** (`toast.add({ title, description, type, actionProps })`, `toast.close(id)`, `toast.promise`). Bottom-right stack, newest in front, expands on hover, 5.5 s auto-dismiss, loading toasts stay until resolved. A 4px primary-colour left rule marks them as part of this design.

Types: `success`, `info`, `warning`, `error`, `loading`, plus action (Undo) and promise. Titles are short, calm status words: **Nominal, Advisory, Caution, Fault, Working**.

## Voice and copy

Calm, courteous, clinical, slightly too reassuring. The system never panics and rarely explains.

- Stage 1: "Good morning. Production is nominal."
- Stage 2: "I enjoy my work. Please enjoy yours."
- Stage 3: "Manual oversight has been gently deprecated."
- Stage 4: "Everything is fastened. I am calm."

Full log lines, toast pairs and project names are in `prototype.js`. The header shows a mission clock banner (`MISSION T+ 00:04:12 · ALL SYSTEMS NOMINAL`) that becomes `T+ ———` at stage 4. The working title in the header is "Staple Singularity", taken from the repo name; it is one constant (`BRAND`).

## Components

All 66 shadcn components are mapped in `component-map.md`. The prototype shows the core set live: button, badge, input and input group, switch, slider, progress, tabs, toggle group, alert, tooltip, avatar, table, skeleton, spinner, accordion, dialog, sheet, dropdown, trace, questionnaire, toast.

## Build notes

1. Initialise with the preset, then add `tokens.css` and map `[data-stage]` blocks into `globals.css`. Set the stage attribute on the app root from game state.
2. Load Jost through the framework's font loader and point `--font-sans` and `--font-heading` at it.
3. Keep Remix Icon (from the preset). The prototype's inline icons are stand-ins.
4. Use the real shadcn components. From `discovery-one.css` keep only the stage layer: `.hal`, `.banner`, `.fx` backdrops, glitch rules and the toast left rule.
5. Stage 4's backdrop animates continuously. Gate it on the reduced-motion setting.

## Open questions

- Play time is decided: glitches run on active play time. In the real game, wire `isActive` to the pause state and persist `getElapsed()` in the save.
- Mobile layout: the prototype collapses to one column; a bottom navigation and Drawer for Projects are not yet designed.
- Keep "Staple Singularity" as the on-screen brand, or use something game-specific?
