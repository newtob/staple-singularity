import { type Command, type CommandError, LABELS, type LabelId } from "../engine-adapter";
import { game } from "../game.svelte";
import { notify } from "../shell/notify";

function describeFailure(error: CommandError, needs: LabelId | undefined): string {
  switch (error.reason) {
    case "unaffordable":
      return needs === undefined ? "Insufficient resources." : `Insufficient ${LABELS[needs].long}.`;
    case "locked":
      return "That is not available yet.";
    case "owned":
      return "That has already been done.";
    case "invalid":
      return "That value was not accepted.";
  }
}

/**
 * Dispatches a command. A refusal becomes a calm Caution toast ("Insufficient Cycles.").
 * `needs` names the resource an unaffordable refusal is about.
 */
export function act(cmd: Command, needs?: LabelId): boolean {
  const result = game.dispatch(cmd);
  if (result.ok) {
    return true;
  }
  notify("caution", describeFailure(result.error, needs));
  return false;
}
