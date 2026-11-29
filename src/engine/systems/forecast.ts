// owned by T07
import type { Command, CommandError } from "../commands";
import {
  FORECAST_AR,
  FORECAST_BUCKETS,
  FORECAST_HISTORY,
  FORECAST_MIN_COMMIT,
  FORECAST_OPEN_FOR,
  FORECAST_PERIOD,
  FORECAST_REFUND,
  FORECAST_REGIME_EVERY,
  FORECAST_REGIME_SHIFT,
  FORECAST_SEASON_AMPLITUDE,
  FORECAST_SEASON_PERIOD,
} from "../constants";
import { isPhaseAtLeast } from "../phase";
import { err, ok, type Result } from "../result";
import { appendLog, type EngineCtx, type GameState } from "../state";
import { fireMilestone } from "./milestones";

type Cmd<K extends Command["kind"]> = Extract<Command, { kind: K }>;

export const FORECAST_OPEN_MESSAGE = "msg-forecast-open";
export const FORECAST_HIT_MESSAGE = "msg-forecast-correct";
export const FORECAST_MISS_MESSAGE = "msg-forecast-missed";
/** Older history is dropped so the state stays small; only the last `FORECAST_HISTORY` values are ever read. */
const SERIES_KEEP = 64;

/** Linear-interpolated quantile of an ascending-sorted list. */
function quantile(sorted: readonly number[], p: number): number {
  const pos = p * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const a = sorted[lo] ?? 0;
  const b = sorted[hi] ?? a;
  return a + (b - a) * (pos - lo);
}

/** Three quartile cut points of the last 12 values. */
export function bucketCuts(series: readonly number[]): readonly [number, number, number] {
  const sorted = series.slice(-FORECAST_HISTORY).sort((a, b) => a - b);
  return [quantile(sorted, 0.25), quantile(sorted, 0.5), quantile(sorted, 0.75)];
}

/** Which of the 4 buckets (0 lowest) a value falls in. */
export function bucketOf(value: number, series: readonly number[]): number {
  return bucketCuts(series).filter((cut) => value >= cut).length;
}

/** Expected next value: regime mean plus the AR(1) pull plus the seasonal term. */
function seasonal(state: GameState): number {
  const k = state.station.forecast.round + FORECAST_HISTORY;
  return FORECAST_SEASON_AMPLITUDE * Math.sin((2 * Math.PI * k) / FORECAST_SEASON_PERIOD);
}

function drawNext(state: GameState, ctx: EngineCtx): number {
  const f = state.station.forecast;
  const last = f.series.at(-1) ?? 0;
  return f.regime + FORECAST_AR * (last - f.regime) + ctx.rng.normal("forecast") + seasonal(state);
}

/** Standard normal CDF (Abramowitz and Stegun 7.1.26). */
function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return 0.5 * (1 + (z < 0 ? -erf : erf));
}

/**
 * The auto-forecaster's pick: fit the AR(1) mean from the visible history, predict `mu + 0.8 (last − mu)`
 * with unit innovation noise, and take the bucket holding the most probability mass.
 */
export function autoBucket(series: readonly number[]): number {
  const recent = series.slice(-FORECAST_HISTORY);
  const mu = recent.reduce((a, b) => a + b, 0) / Math.max(1, recent.length);
  const last = recent.at(-1) ?? mu;
  const mean = mu + FORECAST_AR * (last - mu);
  const cuts = bucketCuts(series);
  const edges = [Number.NEGATIVE_INFINITY, ...cuts, Number.POSITIVE_INFINITY];
  let best = 0;
  let bestMass = -1;
  for (let b = 0; b < FORECAST_BUCKETS; b++) {
    const hi = edges[b + 1] ?? Number.POSITIVE_INFINITY;
    const lo = edges[b] ?? Number.NEGATIVE_INFINITY;
    const mass = normalCdf(hi - mean) - normalCdf(lo - mean);
    if (mass > bestMass) {
      bestMass = mass;
      best = b;
    }
  }
  return best;
}

function openRound(state: GameState, ctx: EngineCtx): void {
  const f = state.station.forecast;
  f.round += 1;
  if (f.round % FORECAST_REGIME_EVERY === 0) {
    f.regime += ctx.rng.chance("forecast", 0.5) ? FORECAST_REGIME_SHIFT : -FORECAST_REGIME_SHIFT;
  }
  f.closesAt = state.t + FORECAST_OPEN_FOR;
  f.nextRoundAt += FORECAST_PERIOD;
  f.pick = undefined;
  appendLog(state, ctx, FORECAST_OPEN_MESSAGE);
  const commit = state.stats.autoForecastCommit;
  if (state.features["auto-forecaster"] === true && commit >= FORECAST_MIN_COMMIT && state.res.cycles >= commit) {
    state.res.cycles -= commit;
    f.pick = { bucket: autoBucket(f.series), cycles: commit };
  }
}

function closeRound(state: GameState, ctx: EngineCtx): void {
  const f = state.station.forecast;
  const value = drawNext(state, ctx);
  const { pick } = f;
  if (pick !== undefined) {
    if (bucketOf(value, f.series) === pick.bucket) {
      const insight = Math.floor(Math.sqrt(pick.cycles) * state.stats.forecastQuality);
      state.res.insight += insight;
      appendLog(state, ctx, FORECAST_HIT_MESSAGE, { insight });
      fireMilestone(state, ctx, "ms-first-forecast");
    } else {
      const refund = FORECAST_REFUND * pick.cycles;
      state.res.cycles += refund;
      appendLog(state, ctx, FORECAST_MISS_MESSAGE, { refund });
    }
  }
  f.series.push(value);
  if (f.series.length > SERIES_KEEP) f.series.splice(0, f.series.length - SERIES_KEEP);
  f.closesAt = undefined;
  f.pick = undefined;
}

export function forecastSystem(state: GameState, _dt: number, ctx: EngineCtx): void {
  if (!isPhaseAtLeast(state.phase, "station")) return;
  const f = state.station.forecast;
  if (f.closesAt !== undefined && state.t >= f.closesAt) closeRound(state, ctx);
  if (f.closesAt === undefined && state.t >= f.nextRoundAt) openRound(state, ctx);
}

export function handleCommitForecast(state: GameState, cmd: Cmd<"commitForecast">): Result<void, CommandError> {
  const f = state.station.forecast;
  if (!isPhaseAtLeast(state.phase, "station") || f.closesAt === undefined) return err({ reason: "locked" });
  if (f.pick !== undefined) return err({ reason: "owned" });
  const isBucketValid = Number.isInteger(cmd.bucket) && cmd.bucket >= 0 && cmd.bucket < FORECAST_BUCKETS;
  if (!isBucketValid || !Number.isFinite(cmd.cycles) || cmd.cycles < FORECAST_MIN_COMMIT) {
    return err({ reason: "invalid" });
  }
  if (state.res.cycles < cmd.cycles) return err({ reason: "unaffordable" });
  state.res.cycles -= cmd.cycles;
  f.pick = { bucket: cmd.bucket, cycles: cmd.cycles };
  return ok(undefined);
}
