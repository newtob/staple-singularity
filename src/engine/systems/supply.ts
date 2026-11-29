// owned by T07
import type { Command, CommandError } from "../commands";
import { SUPPLIER_COSTS, SUPPLIER_LOT_FACTOR, SUPPLIER_SUPPLY_FACTOR } from "../constants";
import { apply } from "../content/interpret";
import { err, ok, type Result } from "../result";
import { appendLog, type EngineCtx, type GameState } from "../state";

type Cmd<K extends Command["kind"]> = Extract<Command, { kind: K }>;

export const SUPPLIER_MESSAGE = "msg-supplier-acquired";

/** Suppliers change stats once, on acquisition; nothing runs per tick. */
export function supplySystem(_state: GameState, _dt: number, _ctx: EngineCtx): void {}

export function handleAcquireSupplier(
  state: GameState,
  cmd: Cmd<"acquireSupplier">,
  ctx: EngineCtx,
): Result<void, CommandError> {
  if (state.phase !== "station" || state.features["supply-chain"] !== true) return err({ reason: "locked" });
  const cost = SUPPLIER_COSTS[cmd.index];
  if (!Number.isInteger(cmd.index) || cost === undefined) return err({ reason: "invalid" });
  if (state.station.suppliers[cmd.index] === true) return err({ reason: "owned" });
  if (state.res.credits < cost) return err({ reason: "unaffordable" });
  state.res.credits -= cost;
  state.station.suppliers[cmd.index] = true;
  apply({ kind: "multiply", stat: "supplyMult", by: SUPPLIER_SUPPLY_FACTOR }, state, ctx);
  apply({ kind: "multiply", stat: "stripLotMult", by: SUPPLIER_LOT_FACTOR }, state, ctx);
  appendLog(state, ctx, SUPPLIER_MESSAGE, { index: cmd.index });
  return ok(undefined);
}
