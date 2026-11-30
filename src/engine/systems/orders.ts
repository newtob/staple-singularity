// owned by T07
import type { Command, CommandError } from "../commands";
import {
  CUSTOMER_TYPES,
  type CustomerType,
  EXPIRY_REP_FACTOR,
  ORDER_CAMPAIGN_DIVISOR,
  ORDER_INTERVAL_BASE,
  ORDER_QTY_GROWTH_CAP,
  ORDER_QTY_GROWTH_PER_MIN,
  ORDER_RAMP_DURATION,
  ORDER_RAMP_MAX_FREQ,
  PRICE_WARNING_PERIOD,
} from "../constants";
import { err, ok, type Result } from "../result";
import { appendLog, type EngineCtx, type GameState, type Order } from "../state";
import { isMarketOpen } from "./production";

type Cmd<K extends Command["kind"]> = Extract<Command, { kind: K }>;

export const PRICE_WARNING_MESSAGE = "msg-pricing-tolerance";
export const ORDER_EXPIRED_MESSAGE = "msg-order-expired";

/** Frequency multiplier: 1 until the Dispatch Clerk is hired, then a linear climb to `ORDER_RAMP_MAX_FREQ`. */
export function orderRamp(state: GameState): number {
  const { clerkHiredAt } = state.desk;
  if (clerkHiredAt === null) return 1;
  const progress = Math.max(0, Math.min(1, (state.t - clerkHiredAt) / ORDER_RAMP_DURATION));
  return 1 + (ORDER_RAMP_MAX_FREQ - 1) * progress;
}

/** `ORDER_INTERVAL_BASE / 1.15^(campaignLevel − 1) × orderIntervalMult / orderRamp`. */
export function orderInterval(state: GameState): number {
  return (
    ((ORDER_INTERVAL_BASE / ORDER_CAMPAIGN_DIVISOR ** (state.desk.campaignLevel - 1)) * state.stats.orderIntervalMult) /
    orderRamp(state)
  );
}

/** Stage 2 only: the largest order grows 1% per play minute, capped at `ORDER_QTY_GROWTH_CAP` × the base. */
export function maxOrderQty(state: GameState, baseMax: number): number {
  if (state.phase !== "station") return baseMax;
  const started = state.phaseStartedAt.station ?? state.t;
  const minutes = Math.max(0, (state.t - started) / 60);
  return Math.round(baseMax * Math.min((1 + ORDER_QTY_GROWTH_PER_MIN) ** minutes, ORDER_QTY_GROWTH_CAP));
}

/** `weight × clamp((ceilMax − price) / (ceilMax − ceilMin), 0, 1)`; 0 for a locked customer type. */
export function effectiveWeight(type: CustomerType, price: number, reputation: number): number {
  if (reputation < type.unlockReputation) return 0;
  const fraction = (type.ceilMax - price) / (type.ceilMax - type.ceilMin);
  return type.weight * Math.max(0, Math.min(1, fraction));
}

function hasRecentWarning(state: GameState): boolean {
  return state.log.some((e) => e.message === PRICE_WARNING_MESSAGE && state.t - e.t < PRICE_WARNING_PERIOD);
}

function pickType(weights: readonly number[], total: number, rng: EngineCtx["rng"]): CustomerType | undefined {
  let roll = rng.next("orders") * total;
  for (const [i, type] of CUSTOMER_TYPES.entries()) {
    const weight = weights[i] ?? 0;
    if (weight <= 0) continue;
    roll -= weight;
    if (roll < 0) return type;
  }
  return CUSTOMER_TYPES.findLast((_, i) => (weights[i] ?? 0) > 0);
}

function spawnOrder(state: GameState, ctx: EngineCtx): void {
  if (state.desk.orders.length >= state.stats.orderSlots) return;
  const { price } = state.desk;
  const weights = CUSTOMER_TYPES.map((c) => effectiveWeight(c, price, state.res.reputation));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) {
    if (!hasRecentWarning(state)) appendLog(state, ctx, PRICE_WARNING_MESSAGE);
    return;
  }
  const type = pickType(weights, total, ctx.rng);
  if (type === undefined) return;
  const qty = ctx.rng.int("orders", type.qtyMin, maxOrderQty(state, type.qtyMax));
  const ceiling = ctx.rng.range("orders", type.ceilMin, type.ceilMax);
  if (price > ceiling) return;
  state.desk.orders.push({
    id: state.desk.nextOrderId++,
    customer: type.id,
    qty,
    ceiling,
    placedAt: state.t,
    deadlineAt: state.t + type.deadline * state.stats.orderDeadlineMult,
    repValue: type.repValue,
  });
}

/** Removes `qty` staples, pays `qty × price`, adds reputation. Caller has checked affordability. */
function completeOrder(state: GameState, order: Order, ctx: EngineCtx, isAuto: boolean): void {
  const revenue = order.qty * state.desk.price;
  state.res.staples -= order.qty;
  state.res.credits += revenue;
  state.res.reputation += order.repValue * state.stats.repGainMult;
  if (state.phase === "station") state.station.quarter.revenue += revenue;
  state.desk.orders = state.desk.orders.filter((o) => o.id !== order.id);
  ctx.emit({ kind: "orderFilled", t: state.t, qty: order.qty, revenue, customer: order.customer, isAuto });
}

export function ordersSystem(state: GameState, dt: number, ctx: EngineCtx): void {
  if (!isMarketOpen(state)) return;
  state.desk.nextOrderIn -= dt;
  if (state.desk.nextOrderIn <= 0) {
    spawnOrder(state, ctx);
    state.desk.nextOrderIn += orderInterval(state);
  }
  if (state.features["dispatch-clerk"] === true) {
    const byDeadline = [...state.desk.orders].sort((a, b) => a.deadlineAt - b.deadlineAt);
    for (const order of byDeadline) {
      if (state.res.staples >= order.qty) completeOrder(state, order, ctx, true);
    }
  }
  for (const order of [...state.desk.orders]) {
    if (order.deadlineAt > state.t) continue;
    state.desk.orders = state.desk.orders.filter((o) => o.id !== order.id);
    state.res.reputation = Math.max(0, state.res.reputation - EXPIRY_REP_FACTOR * order.repValue);
    appendLog(state, ctx, ORDER_EXPIRED_MESSAGE, { qty: order.qty });
  }
}

export function handleSetPrice(state: GameState, cmd: Cmd<"setPrice">): Result<void, CommandError> {
  if (!isMarketOpen(state)) return err({ reason: "locked" });
  if (!Number.isFinite(cmd.price) || cmd.price <= 0) return err({ reason: "invalid" });
  state.desk.price = cmd.price;
  return ok(undefined);
}

export function handleFillOrder(state: GameState, cmd: Cmd<"fillOrder">, ctx: EngineCtx): Result<void, CommandError> {
  if (!isMarketOpen(state)) return err({ reason: "locked" });
  const order = state.desk.orders.find((o) => o.id === cmd.orderId);
  if (order === undefined) return err({ reason: "invalid" });
  if (state.res.staples < order.qty) return err({ reason: "unaffordable" });
  completeOrder(state, order, ctx, false);
  return ok(undefined);
}
