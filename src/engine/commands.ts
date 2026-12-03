import type { BeltStructureId, FoldPerkId, UpgradeId } from "./content/types";
import { handleBuyAiAgent } from "./phase";
import { err, ok, type Result } from "./result";
import { appendLog, type EndingChoice, type EngineCtx, type EngineEvent, type GameState } from "./state";
import { buildStructures, dismantleStructures } from "./systems/belt";
import { handleBuyMandate } from "./systems/board";
import { handleBuyCampaign } from "./systems/campaigns";
import { bindRegion } from "./systems/cosmos";
import { beginAgain, chooseEnding } from "./systems/ending";
import { handleCommitForecast } from "./systems/forecast";
import { handleBuyStrip, handleSetAutoBuy } from "./systems/market";
import { handleFillOrder, handleSetPrice } from "./systems/orders";
import { buyFoldPerk } from "./systems/prestige";
import { handleBuyPress, handlePress } from "./systems/production";
import { handleBuyUpgrade } from "./systems/research";
import { handleAcquireSupplier } from "./systems/supply";

export type { EngineCtx, EngineEvent };

export type Command =
  | { readonly kind: "press" }
  | { readonly kind: "setPrice"; readonly price: number }
  | { readonly kind: "buyStrip"; readonly lots: number }
  | { readonly kind: "setAutoBuy"; readonly threshold: number; readonly maxPrice: number }
  | { readonly kind: "fillOrder"; readonly orderId: number }
  | { readonly kind: "buyCampaign" }
  | { readonly kind: "buyPress"; readonly press: "bench" | "line" }
  | { readonly kind: "buyAiAgent" }
  | { readonly kind: "noteGlitch" }
  | { readonly kind: "commitForecast"; readonly bucket: number; readonly cycles: number }
  | { readonly kind: "buyUpgrade"; readonly id: UpgradeId }
  | { readonly kind: "buyMandate"; readonly id: UpgradeId }
  | { readonly kind: "acquireSupplier"; readonly index: number }
  | { readonly kind: "build"; readonly structure: BeltStructureId; readonly qty: number }
  | { readonly kind: "dismantle"; readonly structure: BeltStructureId; readonly qty: number }
  | { readonly kind: "bindRegion"; readonly region: number }
  | { readonly kind: "chooseEnding"; readonly choice: EndingChoice }
  | { readonly kind: "buyFoldPerk"; readonly perk: FoldPerkId }
  | { readonly kind: "beginAgain" };

export type CommandErrorReason = "locked" | "unaffordable" | "owned" | "invalid";
export type CommandError = { readonly reason: CommandErrorReason };

function locked(): Result<void, CommandError> {
  return err({ reason: "locked" });
}

/**
 * Applies a command to the state (mutating it on success; an `err` leaves it untouched).
 * Every handler is a stub until T07 (stages 1-2) and T09 (stages 3-4, ending, prestige) fill it in.
 */
export function dispatch(state: GameState, cmd: Command, ctx: EngineCtx): Result<void, CommandError> {
  switch (cmd.kind) {
    // T07
    case "press":
      return handlePress(state);
    case "setPrice":
      return handleSetPrice(state, cmd);
    case "buyStrip":
      return handleBuyStrip(state, cmd);
    case "setAutoBuy":
      return handleSetAutoBuy(state, cmd);
    case "fillOrder":
      return handleFillOrder(state, cmd, ctx);
    case "buyCampaign":
      return handleBuyCampaign(state);
    case "buyPress":
      return handleBuyPress(state, cmd);
    case "buyAiAgent":
      return handleBuyAiAgent(state, ctx);
    case "noteGlitch":
      if (state.phase !== "station" && state.phase !== "belt") return locked();
      appendLog(state, ctx, "msg-glitch-advisory");
      return ok(undefined);
    case "commitForecast":
      return handleCommitForecast(state, cmd);
    case "buyUpgrade":
      return handleBuyUpgrade(state, cmd, ctx);
    case "buyMandate":
      return handleBuyMandate(state, cmd, ctx);
    case "acquireSupplier":
      return handleAcquireSupplier(state, cmd, ctx);
    // T09
    case "build":
      return buildStructures(state, cmd.structure, cmd.qty);
    case "dismantle":
      return dismantleStructures(state, cmd.structure, cmd.qty);
    case "bindRegion":
      return bindRegion(state, cmd.region);
    case "chooseEnding":
      return chooseEnding(state, cmd.choice, ctx);
    case "buyFoldPerk":
      return ctx.prestige === undefined ? locked() : buyFoldPerk(ctx.prestige, cmd.perk);
    case "beginAgain":
      return beginAgain(state, ctx);
  }
}
