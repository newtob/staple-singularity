import { describe, expect, it } from "vitest";
import { FEATURE_IDS, type Upgrade } from "../../src/engine/content/types";
import { UPGRADE_BY_ID } from "../../src/engine/content/upgrades";

function grantersOf(feature: string): Upgrade[] {
  return [...UPGRADE_BY_ID.values()].filter((u) => u.effects.some((e) => e.kind === "unlock" && e.feature === feature));
}

describe("feature grants", () => {
  it.each(FEATURE_IDS)("%s is granted by an upgrade whose prerequisites exist", (feature) => {
    const granters = grantersOf(feature);
    expect(granters.length).toBeGreaterThan(0);
    for (const upgrade of granters) {
      for (const id of upgrade.requires) expect(UPGRADE_BY_ID.has(id), `${upgrade.id} requires ${id}`).toBe(true);
    }
  });
});
