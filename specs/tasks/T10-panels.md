# T10 Panels (Wave 4)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md`, `01-game-design.md` §10, `04-ui.md` in full,
`08-testing.md` §5.3 and §5.4, and `design/component-map.md`.

## Owns
`src/ui/panels/*` (except Log and Settings), `src/ui/canvas/*` (belt and cosmos renderers), and panel wiring in
`App.svelte` (panel slots only).

## Do
1. Build every panel in the table in §10 with shadcn-svelte components. Panels:
   - read only the view model;
   - dispatch commands;
   - show labels from `labels.ts` (short or long by breakpoint);
   - format numbers with `numbers.ts`.
2. Command errors show a calm Caution toast ("Insufficient Cycles."), and buttons disable when the action cannot be
   afforded.
3. Belt and Cosmos canvases draw from `beltView` and `cosmosView`, each with a visually hidden data table alternative.
4. Build the Last Fastening Alert Dialog, the Observatory, and the stage-unlock Dialog with a log Marker.
5. Add every `data-testid` in §5.3. Make sure axe passes (`a11y.spec.ts` lands in T12; run axe ad hoc now).

## Done when
- `pnpm -s check`, `pnpm -s lint` and `pnpm -s build` pass.
- A manual run through all stages works, using fixtures if T11 has produced them, or hand-made saves.
- No horizontal scroll at 360 px.
