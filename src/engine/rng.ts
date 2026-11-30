/** Named PRNG streams: drawing from one never shifts another (03-architecture.md §8). */
export const STREAM_NAMES = ["orders", "market", "forecast", "belt", "cosmos", "messages"] as const;
export type StreamName = (typeof STREAM_NAMES)[number];

/** One int32 mulberry32 state per stream. Plain data, so it serialises as-is. */
export type RngState = Record<StreamName, number>;

export type Rng = {
  /** The live state object. Draws mutate it in place, so it can be stored on `GameState`. */
  readonly state: RngState;
  /** Uniform float in [0, 1). */
  next: (stream: StreamName) => number;
  /** Uniform float in [min, max). */
  range: (stream: StreamName, min: number, max: number) => number;
  /** Uniform integer in [min, max], inclusive. */
  int: (stream: StreamName, min: number, max: number) => number;
  /** Standard normal draw (Box-Muller). */
  normal: (stream: StreamName) => number;
  /** True with probability p. */
  chance: (stream: StreamName, p: number) => boolean;
  /** Number of successes in n Bernoulli(p) trials. */
  binomial: (stream: StreamName, n: number, p: number) => number;
};

function mix32(x: number): number {
  let h = x | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) | 0;
}

/** Derives an independent starting state for every stream from one seed. */
export function seedStreams(seed: number): RngState {
  const base = mix32(seed | 0);
  const state: RngState = { orders: 0, market: 0, forecast: 0, belt: 0, cosmos: 0, messages: 0 };
  STREAM_NAMES.forEach((name, index) => {
    state[name] = mix32(base + Math.imul(index + 1, 0x9e3779b9));
  });
  return state;
}

export function createRng(state: RngState): Rng {
  const next = (stream: StreamName): number => {
    const a = (state[stream] + 0x6d2b79f5) | 0;
    state[stream] = a;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const range = (stream: StreamName, min: number, max: number): number => min + next(stream) * (max - min);
  const int = (stream: StreamName, min: number, max: number): number =>
    min + Math.floor(next(stream) * (max - min + 1));
  const normal = (stream: StreamName): number => {
    const u1 = 1 - next(stream);
    const u2 = next(stream);
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
  const chance = (stream: StreamName, p: number): boolean => next(stream) < p;
  const binomial = (stream: StreamName, n: number, p: number): number => {
    let hits = 0;
    for (let i = 0; i < n; i++) {
      if (next(stream) < p) hits++;
    }
    return hits;
  };
  return { state, next, range, int, normal, chance, binomial };
}
