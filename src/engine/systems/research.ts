// owned by T07
import type { Command, CommandError } from "../commands";
import { purchase } from "../content/interpret";
import { UPGRADE_BY_ID } from "../content/upgrades";
import { err, ok, type Result } from "../result";
import type { EngineCtx, GameState } from "../state";

type Cmd<K extends Command["kind"]> = Extract<Command, { kind: K }>;

/** Research is bought by command; nothing runs per tick. */
export function researchSystem(_state: GameState, _dt: number, _ctx: EngineCtx): void {}

export function handleBuyUpgrade(state: GameState, cmd: Cmd<"buyUpgrade">, ctx: EngineCtx): Result<void, CommandError> {
  const upgrade = UPGRADE_BY_ID.get(cmd.id);
  if (upgrade === undefined || upgrade.id.startsWith("m-")) return err({ reason: "invalid" });
  const result = purchase(state, upgrade, ctx);
  return result.ok ? ok(undefined) : err({ reason: result.error.reason });
}
