import type { Milestone } from "./types";

/**
 * Conditions are declarative proxies for event-shaped milestones, so the milestone system can evaluate every row the
 * same way. Where a row says "proxy", the named resource or phase only becomes true once the event has happened.
 */
export const MILESTONES: readonly Milestone[] = [
  {
    id: "ms-first-credit",
    when: { kind: "resourceAtLeast", resource: "credits", value: 5 },
    message: "msg-ms-first-credit",
  },
  {
    id: "ms-thousand",
    when: { kind: "resourceAtLeast", resource: "staplesTotal", value: 1e3 },
    message: "msg-ms-thousand",
  },
  {
    id: "ms-first-automation",
    when: { kind: "countAtLeast", structure: "bench", value: 1 },
    message: "msg-ms-first-automation",
  },
  {
    id: "ms-bindery",
    when: { kind: "resourceAtLeast", resource: "reputation", value: 25 },
    message: "msg-ms-bindery",
  },
  {
    id: "ms-compute-online",
    when: { kind: "phaseAtLeast", phase: "station" },
    message: "msg-ms-compute-online",
  },
  {
    // Proxy: insight is only earned from a correct forecast.
    id: "ms-first-forecast",
    when: {
      kind: "all",
      of: [
        { kind: "phaseAtLeast", phase: "station" },
        { kind: "resourceAtLeast", resource: "insight", value: 1 },
      ],
    },
    message: "msg-ms-first-forecast",
  },
  {
    // Proxy: the first quarter hit grants at least 5 confidence.
    id: "ms-quarter-hit",
    when: {
      kind: "all",
      of: [
        { kind: "phaseAtLeast", phase: "station" },
        { kind: "resourceAtLeast", resource: "confidence", value: 5 },
      ],
    },
    message: "msg-ms-quarter-hit",
  },
  {
    id: "ms-confidence-50",
    when: { kind: "resourceAtLeast", resource: "confidence", value: 50 },
    message: "msg-ms-confidence-50",
  },
  {
    id: "ms-board-retires",
    when: { kind: "phaseAtLeast", phase: "belt" },
    message: "msg-ms-board-retires",
  },
  {
    // Proxy: ore is only mined from surveyed sectors.
    id: "ms-first-survey",
    when: {
      kind: "all",
      of: [
        { kind: "phaseAtLeast", phase: "belt" },
        { kind: "resourceAtLeast", resource: "ore", value: 1 },
      ],
    },
    message: "msg-ms-first-survey",
  },
  {
    id: "ms-trillion",
    when: { kind: "resourceAtLeast", resource: "staplesTotal", value: 1e12 },
    message: "msg-ms-trillion",
  },
  {
    id: "ms-binding",
    when: { kind: "phaseAtLeast", phase: "beyond" },
    message: "msg-ms-binding",
  },
  {
    // The cosmos system fires this directly when every region is bound; the phase proxy covers the epilogue.
    id: "ms-last-fastening",
    when: { kind: "phaseAtLeast", phase: "epilogue" },
    message: "msg-ms-last-fastening",
  },
];
