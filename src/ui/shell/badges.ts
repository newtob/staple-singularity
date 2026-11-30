import { game } from "$lib/game.svelte";
import type { PanelId } from "./panels";

/** The attention count for a panel (derived from engine state by `panelBadges`); 0 for panels without a badge. */
export function badgeOf(id: PanelId): number {
  const { badges } = game.model;
  switch (id) {
    case "market":
      return badges.market;
    case "orders":
      return badges.orders;
    default:
      return 0;
  }
}
