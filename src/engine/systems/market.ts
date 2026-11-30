// owned by T07
import type { Command, CommandError } from "../commands";
import {
  STRIP_AMPLITUDE,
  STRIP_BASE,
  STRIP_LOT,
  STRIP_NOISE_CLAMP,
  STRIP_NOISE_STEP,
  STRIP_PERIOD,
  STRIP_SAMPLE_COUNT,
} from "../constants";
import { err, ok, type Result } from "../result";
import type { EngineCtx, GameState } from "../state";
import { isMarketOpen } from "./production";

type Cmd<K extends Command["kind"]> = Extract<Command, { kind: K }>;

/** Price of one lot: `STRIP_BASE × supplyMult × (1 + 0.25 sin(2πt/300)) × (1 + noise)`. */
export function stripPrice(state: GameState): number {
  const wave = 1 + STRIP_AMPLITUDE * Math.sin((2 * Math.PI * state.t) / STRIP_PERIOD);
  return STRIP_BASE * state.stats.supplyMult * wave * (1 + state.desk.stripPriceNoise);
}

export function stripLot(state: GameState): number {
  return STRIP_LOT * state.stats.stripLotMult;
}

function buyLots(state: GameState, lots: number): boolean {
  const cost = stripPrice(state) * lots;
  if (state.res.credits < cost) return false;
  state.res.credits -= cost;
  state.res.strip += stripLot(state) * lots;
  return true;
}

export function marketSystem(state: GameState, dt: number, ctx: EngineCtx): void {
  if (!isMarketOpen(state)) return;
  // Once per game second (every 10th tick): the random-walk noise steps by +-0.01, clamped, and strip is sampled.
  if (Math.round((state.t + dt) * 10) % 10 === 0) {
    state.desk.stripSamples.push(state.res.strip);
    if (state.desk.stripSamples.length > STRIP_SAMPLE_COUNT) {
      state.desk.stripSamples.splice(0, state.desk.stripSamples.length - STRIP_SAMPLE_COUNT);
    }
    const step = ctx.rng.chance("market", 0.5) ? STRIP_NOISE_STEP : -STRIP_NOISE_STEP;
    state.desk.stripPriceNoise = Math.max(
      -STRIP_NOISE_CLAMP,
      Math.min(STRIP_NOISE_CLAMP, state.desk.stripPriceNoise + step),
    );
  }
  const { threshold, maxPrice } = state.desk.autoBuy;
  if (state.features["strip-autobuy"] === true && state.res.strip < threshold && stripPrice(state) <= maxPrice) {
    buyLots(state, 1);
  }
}

export function handleBuyStrip(state: GameState, cmd: Cmd<"buyStrip">): Result<void, CommandError> {
  if (!isMarketOpen(state)) return err({ reason: "locked" });
  if (!Number.isInteger(cmd.lots) || cmd.lots < 1) return err({ reason: "invalid" });
  return buyLots(state, cmd.lots) ? ok(undefined) : err({ reason: "unaffordable" });
}

export function handleSetAutoBuy(state: GameState, cmd: Cmd<"setAutoBuy">): Result<void, CommandError> {
  if (!isMarketOpen(state) || state.features["strip-autobuy"] !== true) return err({ reason: "locked" });
  if (!Number.isFinite(cmd.threshold) || cmd.threshold < 0 || !Number.isFinite(cmd.maxPrice) || cmd.maxPrice <= 0) {
    return err({ reason: "invalid" });
  }
  state.desk.autoBuy = { threshold: cmd.threshold, maxPrice: cmd.maxPrice };
  return ok(undefined);
}
