# T05 Engine core (Wave 2)

**Model:** Sonnet (latest), worktree. **Read:** `00-ground-rules.md` §2 and §3, `02-content-schema.md` §1 and §2,
`03-architecture.md` §2, §3, §6, §7 and §8, and `08-testing.md` §2 and §4.

## Owns
`src/engine/{rng,constants,phase,state,commands,tick,hash}.ts`, `src/engine/content/{types,interpret}.ts`,
`src/engine/save/*`, `src/ui/format/numbers.ts`, `tests/unit/{rng,interpret,save,numbers,determinism}.test.ts`.

## Do
1. Write `rng.ts`: a mulberry32-style PRNG with named streams and serialisable state.
2. Write `constants.ts` with every constant from `01-game-design.md`, plus defaults for every `StatKey`.
3. Write the `GameState` type and `createInitialState(seed, prestige)`. Apply Fold perks at creation.
4. Write the `Command` union and `dispatch` skeleton. Each system command handler is a stub that returns
   `Result.err({ reason: 'locked' })` until T07 or T09 fills it in.
5. Write the `tick` orchestrator with the system order from §3. Each system is an imported no-op from
   `systems/*.ts`, as stub files that T07 and T09 will own.
   - Create the stubs now with a header comment `// owned by T07` or `// owned by T09`.
6. Write the content interpreter, `evaluate` and `apply`, with the purchase flow and its `Result` errors.
7. Write the save code: Zod schemas, serialise and parse, `migrate`, `SS1:` base64 export and import, and the separate
   prestige schema.
8. Write `numbers.ts` and `hash.ts` (a stable key-ordered JSON hash; FNV-1a is fine).
9. Write the tests listed above. The determinism test runs against the stubs for now; T11 sets the golden hash.

## Done when
- `pnpm -s test` passes, and `pnpm -s lint` and `pnpm -s check` pass.
- Engine coverage on the T05 files is at least 85 %.
- `bash scripts/ci/engine-purity.sh` passes, if T02 has merged. Otherwise
  `grep -rE 'Math\.random|Date\.|setTimeout|setInterval|document|window' src/engine` finds nothing.
