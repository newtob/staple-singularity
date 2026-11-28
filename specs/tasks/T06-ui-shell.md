# T06 UI shell (Wave 2)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `04-ui.md` in full, `design/DESIGN.md`,
`design/tokens.css`, `design/glitch.js`, `design/discovery-one.css`, `03-architecture.md` §4 and §6, and
`08-testing.md` §5.3. Use Context7 `/huntabyte/shadcn-svelte` for the install steps.

## Owns
`src/app.css`, `components.json`, `src/ui/components/ui/**` (generated), `src/ui/utils.ts`, `src/ui/App.svelte`,
`src/ui/shell/*`, `src/ui/game.svelte.ts`, `src/ui/loop.ts`, `src/ui/persistence.ts`, `src/ui/glitch.ts`,
`src/ui/about.ts`, `src/ui/panels/{Log,Settings}.svelte`, and the update to `src/main.ts`.

## Do
1. Initialise shadcn-svelte (preset, or the fallback in §1). Add the components needed for the shell, toasts, dialogs,
   the sheet and the drawer.
2. Self-host Jost. Map the stage tokens into `app.css`. Keep only the stage layer from `discovery-one.css`.
3. Build the shell:
   - header with brand, mission clock, Eye and menu;
   - sidebar with locks from `phase`;
   - mobile bottom navigation;
   - log as a live region;
   - Settings with reduce motion, preview effect, number format, export and import, reset, and wipe;
   - About with the credit line.
4. Write `game.svelte.ts`: owns the engine state, runs `loop.ts`, exposes a 10 Hz `$state` view model and
   `dispatch`, handles autosave and offline catch-up, and persists the glitch elapsed time.
5. Port the glitch engine to TS as an attachment or action. It must respect reduced motion and the CSP (no `<style>`
   injection).
6. Add every shell `data-testid` from `08-testing.md` §5.3. Panels other than Log and Settings are placeholders owned
   by T10.

## Done when
- `pnpm -s check`, `pnpm -s lint` and `pnpm -s build` pass.
- `pnpm preview` shows the shell at stages 1 to 4. Test this by importing a hand-made save, or with a temporary dev-only
  `?stage=` override that is removed before finishing.
- No horizontal scroll at 360 px.
- The glitch fires from Preview effect, and does not fire with reduce motion on.
