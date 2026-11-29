import RiBarChartLine from "remixicon-svelte/icons/bar-chart-line";
import RiBubbleChartLine from "remixicon-svelte/icons/bubble-chart-line";
import RiComputerLine from "remixicon-svelte/icons/computer-line";
import RiCpuLine from "remixicon-svelte/icons/cpu-line";
import RiEqualizerLine from "remixicon-svelte/icons/equalizer-line";
import RiFileList3Line from "remixicon-svelte/icons/file-list-3-line";
import RiFlashlightLine from "remixicon-svelte/icons/flashlight-line";
import RiFlaskLine from "remixicon-svelte/icons/flask-line";
import RiGlobalLine from "remixicon-svelte/icons/global-line";
import RiLineChartLine from "remixicon-svelte/icons/line-chart-line";
import RiPlanetLine from "remixicon-svelte/icons/planet-line";
import RiScalesLine from "remixicon-svelte/icons/scales-line";
import RiStore2Line from "remixicon-svelte/icons/store-2-line";
import RiTruckLine from "remixicon-svelte/icons/truck-line";
import type { Component } from "svelte";
import type { Phase } from "../engine-adapter";
import type { Stage } from "../glitch";

export type PanelId =
  | "desk"
  | "market"
  | "orders"
  | "automation"
  | "compute"
  | "forecast"
  | "board"
  | "research"
  | "supply"
  | "belt"
  | "power"
  | "cosmos";

export type PanelDef = {
  readonly id: PanelId;
  readonly label: string;
  readonly unlocksAt: Stage;
  readonly icon: Component;
};

/** Panels by stage (specs/01-game-design.md §10). Log is always visible and is not a sidebar entry. */
export const PANELS: readonly PanelDef[] = [
  { id: "desk", label: "Desk", unlocksAt: 1, icon: RiComputerLine },
  { id: "market", label: "Market", unlocksAt: 1, icon: RiStore2Line },
  { id: "orders", label: "Orders", unlocksAt: 1, icon: RiFileList3Line },
  { id: "automation", label: "Automation", unlocksAt: 1, icon: RiEqualizerLine },
  { id: "compute", label: "Compute", unlocksAt: 2, icon: RiCpuLine },
  { id: "forecast", label: "Forecast", unlocksAt: 2, icon: RiLineChartLine },
  { id: "board", label: "Board", unlocksAt: 2, icon: RiScalesLine },
  { id: "research", label: "Research", unlocksAt: 2, icon: RiFlaskLine },
  { id: "supply", label: "Supply Chain", unlocksAt: 2, icon: RiTruckLine },
  { id: "belt", label: "Belt", unlocksAt: 3, icon: RiBubbleChartLine },
  { id: "power", label: "Power", unlocksAt: 3, icon: RiFlashlightLine },
  { id: "cosmos", label: "Cosmos", unlocksAt: 4, icon: RiGlobalLine },
];

export const BOTTOM_NAV_IDS: readonly PanelId[] = ["desk", "market", "orders", "research"];

export const ICON_FALLBACK = RiBarChartLine;
export const ICON_SYSTEMS = RiPlanetLine;

export function stageOf(phase: Phase): Stage {
  switch (phase) {
    case "desk":
      return 1;
    case "station":
      return 2;
    case "belt":
      return 3;
    case "beyond":
    case "epilogue":
      return 4;
  }
}

export function isUnlocked(panel: PanelDef, stage: Stage): boolean {
  return stage >= panel.unlocksAt;
}
