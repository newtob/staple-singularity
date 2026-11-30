/**
 * The only module in `src/ui/` that talks to `src/engine/`. Everything the UI needs from the engine is re-exported
 * (or thinly wrapped) here.
 */

import { messageText as poolMessageText } from "../engine/content/message-text";
import { MESSAGES } from "../engine/content/messages";
import type { MessageId } from "../engine/content/types";
import { createRng } from "../engine/rng";
import type { EngineCtx, EngineEvent, GameState, Prestige } from "../engine/state";
import { formatNumber, type NumberForm } from "./format/numbers";

export { type Command, type CommandError, dispatch } from "../engine/commands";
export { TICK } from "../engine/constants";
export { PHASES, type Phase } from "../engine/content/types";
export { err, ok, type Result } from "../engine/result";
export type { SaveError } from "../engine/save/migrate";
export type { SaveFile } from "../engine/save/schema";
export {
  exportSave,
  importSave,
  parse as parseSave,
  parsePrestige,
  serialize as serializeSave,
  serializePrestige,
} from "../engine/save/serialize";
export {
  createInitialState,
  createPrestige,
  type EngineCtx,
  type EngineEvent,
  type GameState,
  type LogEntry,
  type Prestige,
} from "../engine/state";
export { tick } from "../engine/tick";

/**
 * Builds the injected engine context. The RNG streams live in (and advance) `state.rngState`. The app's prestige
 * object is passed through so the ending, fold and new-run commands can update it.
 */
export function createCtx(state: GameState, emit: (e: EngineEvent) => void, prestige: Prestige): EngineCtx {
  return { rng: createRng(state.rngState), emit, prestige };
}

export {
  BELT_STRUCTURES,
  BENCH_PRESS,
  CELL_CAPACITY,
  ENTROPY_MAX,
  FOLD_PERKS,
  FORECAST_BUCKETS,
  FORECAST_MIN_COMMIT,
  REP_GATE,
  SUPPLIER_COSTS,
  SUPPLIER_LOT_FACTOR,
  SUPPLIER_SUPPLY_FACTOR,
} from "../engine/constants";
export { FOLD_PERK_TEXT } from "../engine/content/folds";
export { canAfford, evaluate, isOwnedOut, upgradeCost } from "../engine/content/interpret";
export { LABELS, type LabelId } from "../engine/content/labels";
export { MANDATES } from "../engine/content/mandates";
export { MESSAGES } from "../engine/content/messages";
export {
  BELT_STRUCTURE_IDS,
  type BeltStructureId,
  type Cost,
  type CostKey,
  FOLD_PERK_IDS,
  type FoldPerkId,
  type MessageId,
  type Upgrade,
  type UpgradeCategory,
  type UpgradeId,
} from "../engine/content/types";
export { ALL_UPGRADES, UPGRADE_BY_ID, UPGRADES } from "../engine/content/upgrades";
export { attritionChance } from "../engine/systems/attrition";
export { structureCost } from "../engine/systems/belt";
export { campaignCost } from "../engine/systems/campaigns";
export { cycleCap, cycleRate } from "../engine/systems/compute";
export { bucketCuts } from "../engine/systems/forecast";
export { stripLot, stripPrice } from "../engine/systems/market";
export { foldPerkCost } from "../engine/systems/prestige";
export { pressCost, pressRate } from "../engine/systems/production";
export {
  type BeltView,
  beltView,
  type CosmosView,
  cosmosView,
  type ObjectiveStep,
  type ObservatoryView,
  observatoryView,
  type PanelBadges,
  panelBadges,
  type RegionView,
  type SectorView,
  type StageObjective,
  stageObjective,
} from "../engine/views";

/** The tone of a message (nominal, advisory, caution or fault). */
export function messageTone(id: MessageId): "nominal" | "advisory" | "caution" | "fault" {
  return MESSAGES.find((m) => m.id === id)?.tone ?? "nominal";
}

/** Who speaks a message: the AI agent (TINE) or the system (undefined). */
export function messageSpeaker(id: MessageId): "agent" | undefined {
  return MESSAGES.find((m) => m.id === id)?.speaker;
}

/** The catalogue text for a message id at a variant (placeholders untouched). Falls back to the id itself. */
export function messageText(id: MessageId, variant?: number): string {
  return poolMessageText(id, variant);
}

const STRUCTURE_NAMES: Readonly<Record<string, string>> = {
  survey: "Survey Craft",
  rig: "Rig",
  driver: "Mass Driver",
  foundry: "Foundry",
  collector: "Collector",
  cell: "Cell",
};

function formatParam(value: string | number, form: NumberForm): string {
  if (typeof value === "string") {
    return STRUCTURE_NAMES[value] ?? value;
  }
  return formatNumber(value, form, { decimals: Number.isInteger(value) ? 0 : 1 });
}

/** Renders a log entry for display: the catalogue text with `{param}` placeholders filled in. */
export function renderLogEntry(
  entry: {
    readonly message: MessageId;
    readonly variant?: number | undefined;
    readonly params?: Readonly<Record<string, string | number>> | undefined;
  },
  form: NumberForm = "short",
): string {
  const text = messageText(entry.message, entry.variant);
  const { params } = entry;
  if (params === undefined) {
    return text;
  }
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const value = params[key];
    return value === undefined ? whole : formatParam(value, form);
  });
}
