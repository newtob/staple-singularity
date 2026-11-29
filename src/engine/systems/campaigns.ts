// owned by T07
import type { CommandError } from "../commands";
import { CAMPAIGN_BASE_COST, CAMPAIGN_COST_GROWTH } from "../constants";
import { err, ok, type Result } from "../result";
import type { EngineCtx, GameState } from "../state";
import { isMarketOpen } from "./production";

/** A campaign level costs `100 × 2^(level − 1)` credits. */
export function campaignCost(state: GameState): number {
  return CAMPAIGN_BASE_COST * CAMPAIGN_COST_GROWTH ** (state.desk.campaignLevel - 1);
}

/** Campaigns act through `orderInterval` (see orders.ts); nothing runs per tick. */
export function campaignsSystem(_state: GameState, _dt: number, _ctx: EngineCtx): void {}

export function handleBuyCampaign(state: GameState): Result<void, CommandError> {
  if (!isMarketOpen(state)) return err({ reason: "locked" });
  const cost = campaignCost(state);
  if (state.res.credits < cost) return err({ reason: "unaffordable" });
  state.res.credits -= cost;
  state.desk.campaignLevel += 1;
  return ok(undefined);
}
