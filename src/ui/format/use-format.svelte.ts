/** Reactive formatting helpers for panels: number form from Settings, label form from the `sm` breakpoint. */
import { MediaQuery } from "svelte/reactivity";
import { LABELS, type LabelId } from "../engine-adapter";
import { game } from "../game.svelte";
import { formatCompact, formatCredits, formatNumber } from "./numbers";

const isSm = new MediaQuery("min-width: 640px", true);

/** Resource label: `long` from the `sm` breakpoint up, `short` below it. */
export function label(id: LabelId): string {
  return isSm.current ? LABELS[id].long : LABELS[id].short;
}

/** Price-tag label: always short. */
export function shortLabel(id: LabelId): string {
  return LABELS[id].short;
}

/** At most `digits` significant digits (default 4), for tight spaces such as the top bar. */
export function compact(value: number, digits = 4): string {
  return formatCompact(value, digits);
}

export function num(value: number, decimals = 0): string {
  return formatNumber(value, game.settings.numberFormat, { decimals });
}

export function cr(value: number): string {
  return formatCredits(value, game.settings.numberFormat);
}

/** `mm:ss`, or `h:mm:ss` from an hour up. */
export function clock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
