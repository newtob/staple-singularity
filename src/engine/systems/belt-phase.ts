// owned by T09
import type { GameState } from "../state";

/** Belt systems run in `belt` and `beyond` and stop for good once the epilogue starts. */
export function isBeltActive(state: GameState): boolean {
  return state.phase === "belt" || state.phase === "beyond";
}
