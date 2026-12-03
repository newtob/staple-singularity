export type NumberForm = "long" | "short";

type Scale = { readonly exp: number; readonly long: string; readonly short: string };

const SCALES: readonly Scale[] = [
  { exp: 6, long: "million", short: "M" },
  { exp: 9, long: "billion", short: "B" },
  { exp: 12, long: "trillion", short: "T" },
  { exp: 15, long: "quadrillion", short: "Qa" },
  { exp: 18, long: "quintillion", short: "Qi" },
  { exp: 21, long: "sextillion", short: "Sx" },
  { exp: 24, long: "septillion", short: "Sp" },
  { exp: 27, long: "octillion", short: "Oc" },
  { exp: 30, long: "nonillion", short: "No" },
  { exp: 33, long: "decillion", short: "Dc" },
];

const SCIENTIFIC_FROM = 1e36;

export type FormatOptions = {
  /** Decimals shown below 1e6. Default 0; use 2 for credits. */
  readonly decimals?: number;
};

function group(value: number, decimals: number): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function scientific(abs: number): string {
  const [mantissa = "0", exponent = "0"] = abs.toExponential(2).split("e");
  return `${mantissa}e${Number(exponent)}`;
}

/** Formats a game number. NaN gives an em dash; Infinity gives the infinity sign. */
export function formatNumber(value: number, form: NumberForm = "long", options: FormatOptions = {}): string {
  if (Number.isNaN(value)) return "—";
  if (value === Number.POSITIVE_INFINITY) return "∞";
  if (value === Number.NEGATIVE_INFINITY) return "-∞";
  const decimals = options.decimals ?? 0;
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs < 1e6) return `${sign}${group(abs, decimals)}`;
  if (abs >= SCIENTIFIC_FROM) {
    return `${sign}${scientific(abs)}`;
  }
  // Pick the largest scale that does not round the mantissa up to 1000.
  const exp = Math.min(33, Math.floor(Math.log10(abs) / 3) * 3);
  const index = Math.max(0, (exp - 6) / 3);
  const rounded = Number((abs / 10 ** (6 + index * 3)).toFixed(2));
  const scale = rounded >= 1000 ? SCALES[index + 1] : SCALES[index];
  if (scale === undefined) return `${sign}${scientific(abs)}`;
  const mantissa = (abs / 10 ** scale.exp).toFixed(2);
  return form === "short" ? `${sign}${mantissa}${scale.short}` : `${sign}${mantissa} ${scale.long}`;
}

const COMPACT_SUFFIXES: readonly string[] = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];

/**
 * A tight readout of at most `digits` significant digits, e.g. `123.4`, `1.234K`, `49.5B` (3 digits).
 * Trailing zeros are dropped. Beyond the suffix table it falls back to scientific notation.
 */
export function formatCompact(value: number, digits = 4): string {
  if (Number.isNaN(value)) return "—";
  if (value === Number.POSITIVE_INFINITY) return "∞";
  if (value === Number.NEGATIVE_INFINITY) return "-∞";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  let tier = abs < 1 ? 0 : Math.floor(Math.log10(abs) / 3);
  let mantissa = abs / 1000 ** tier;
  // Rounding to `digits` can reach 1000 (e.g. 999.96K); step up a tier instead.
  if (Number(mantissa.toPrecision(digits)) >= 1000) {
    tier += 1;
    mantissa = abs / 1000 ** tier;
  }
  const suffix = COMPACT_SUFFIXES[tier];
  if (suffix === undefined) return `${sign}${scientific(abs)}`;
  const text = Number(mantissa.toPrecision(digits)).toString();
  return `${sign}${text}${suffix}`;
}

/** Credits always show two decimals below 1e6. */
export function formatCredits(value: number, form: NumberForm = "long"): string {
  return formatNumber(value, form, { decimals: 2 });
}
