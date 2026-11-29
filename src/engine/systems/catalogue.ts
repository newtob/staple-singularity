// owned by T07
import type { Milestone, Upgrade } from "../content/types";

/**
 * Registry for the content tables, so systems look content up by id and never import T08's files directly.
 * The integration step calls `registerUpgrades(UPGRADES)` and `registerMilestones(MILESTONES)` once T08 lands.
 */
let upgrades: ReadonlyMap<string, Upgrade> = new Map();
let milestones: readonly Milestone[] = [];

export function registerUpgrades(list: readonly Upgrade[]): void {
  upgrades = new Map(list.map((u) => [u.id, u]));
}

export function registerMilestones(list: readonly Milestone[]): void {
  milestones = list;
}

export function findUpgrade(id: string): Upgrade | undefined {
  return upgrades.get(id);
}

export function registeredMilestones(): readonly Milestone[] {
  return milestones;
}
