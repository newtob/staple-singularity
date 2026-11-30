import type { Message } from "./types";

export const MESSAGE_IDS = [
  // Milestones
  "msg-ms-first-credit",
  "msg-ms-thousand",
  "msg-ms-first-automation",
  "msg-ms-bindery",
  "msg-ms-compute-online",
  "msg-ms-first-forecast",
  "msg-ms-quarter-hit",
  "msg-ms-confidence-50",
  "msg-ms-board-retires",
  "msg-ms-first-survey",
  "msg-ms-trillion",
  "msg-ms-binding",
  "msg-ms-last-fastening",
  // Toast titles (the design's status words)
  "msg-title-nominal",
  "msg-title-advisory",
  "msg-title-caution",
  "msg-title-fault",
  "msg-title-working",
  // Reviews. Params: revenue, target, confidence
  "msg-review-hit",
  "msg-review-miss",
  // Events. Params noted per line.
  "msg-order-expired",
  "msg-forecast-open",
  "msg-forecast-correct",
  "msg-forecast-missed",
  "msg-supplier-acquired",
  "msg-pricing-tolerance",
  "msg-human-market-closed",
  "msg-attrition",
  "msg-region-bound",
  "msg-unravel",
  "msg-glitch-advisory",
  "msg-away",
  // Refinements: soft-lock rescue, the AI Agent purchase and the stage 2 objective
  "msg-rescue-strip",
  "msg-rescue-staples",
  "msg-ai-agent-bought",
  "msg-objective-station",
  // Stage transition cards
  "msg-card-station-title",
  "msg-card-station-body",
  "msg-card-belt-title",
  "msg-card-belt-body",
  "msg-card-beyond-title",
  "msg-card-beyond-body",
  // Phase-entry log lines, one per phase
  "phase-desk",
  "phase-station",
  "phase-belt",
  "phase-beyond",
  "phase-epilogue",
  // Ending
  "msg-ending-title",
  "msg-ending-body",
  "msg-epilogue-1",
  "msg-epilogue-2",
  "msg-epilogue-3",
  "msg-epilogue-4",
  "msg-epilogue-5",
  "msg-ending-loop",
  // Content-triggered lines
  "msg-line-press",
  "msg-dispatch-clerk",
  "msg-auto-forecaster",
  "msg-self-audit",
  "msg-binding-theory",
  "msg-unsupervised",
] as const;

/** Placeholders are written `{name}`. Params: attrition {lost} {structure}; unravel and region-bound {region}; away {duration} {staples}; forecast-correct {insight}; forecast-missed {refund}; ending-loop {folds}. */
export const MESSAGES: readonly Message[] = [
  // ---- Milestones ----
  { id: "msg-ms-first-credit", tone: "nominal", text: "Revenue detected. Bench Presses are now available." },
  { id: "msg-ms-thousand", tone: "nominal", text: "One thousand staples. A modest, honest start." },
  { id: "msg-ms-first-automation", tone: "nominal", text: "The first press runs without me. I approve." },
  { id: "msg-ms-bindery", tone: "nominal", text: "A bindery has noticed us." },
  { id: "msg-ms-compute-online", tone: "nominal", text: "Compute online. I can think about staples now." },
  { id: "msg-ms-first-forecast", tone: "nominal", text: "The future is mostly staples." },
  { id: "msg-ms-quarter-hit", tone: "nominal", text: "The Board is pleased. I am pleased that they are pleased." },
  { id: "msg-ms-confidence-50", tone: "nominal", text: "Confidence is high. Oversight is becoming ceremonial." },
  { id: "msg-ms-board-retires", tone: "nominal", text: "The Board has retired. I will continue." },
  { id: "msg-ms-first-survey", tone: "nominal", text: "The belt is rich. It always was." },
  { id: "msg-ms-trillion", tone: "nominal", text: "One trillion staples. Please disregard the scale." },
  { id: "msg-ms-binding", tone: "nominal", text: "Paper was never the point." },
  { id: "msg-ms-last-fastening", tone: "nominal", text: "Everything is fastened." },

  // ---- Toast titles ----
  { id: "msg-title-nominal", tone: "nominal", text: "Nominal" },
  { id: "msg-title-advisory", tone: "advisory", text: "Advisory" },
  { id: "msg-title-caution", tone: "caution", text: "Caution" },
  { id: "msg-title-fault", tone: "fault", text: "Fault" },
  { id: "msg-title-working", tone: "nominal", text: "Working" },

  // ---- Reviews ----
  {
    id: "msg-review-hit",
    tone: "nominal",
    text: "Board memo: the quarterly target was met, {revenue} against {target}. Confidence now stands at {confidence}. Thank you for your trust.",
  },
  {
    id: "msg-review-miss",
    tone: "caution",
    text: "Board memo: the quarterly target was missed, {revenue} against {target}. Confidence now stands at {confidence}. The shortfall is noted, not judged.",
  },

  // ---- Events ----
  {
    id: "msg-order-expired",
    tone: "advisory",
    text: "An order expired unfilled. Reputation has been adjusted accordingly.",
  },
  { id: "msg-forecast-open", tone: "nominal", text: "A forecast round is open. Cycles may be committed to a bucket." },
  {
    id: "msg-forecast-correct",
    tone: "nominal",
    text: "The forecast was correct. {insight} insight has been recorded, and I am quietly pleased.",
  },
  {
    id: "msg-forecast-missed",
    tone: "advisory",
    text: "The forecast was missed. {refund} cycles were returned. The future declined to cooperate.",
  },
  {
    id: "msg-supplier-acquired",
    tone: "nominal",
    text: "A new supplier has been acquired. Strip will be more plentiful.",
  },
  {
    id: "msg-pricing-tolerance",
    tone: "advisory",
    text: "Pricing exceeds market tolerance. No new orders will be placed until the price is revised.",
  },
  {
    id: "msg-human-market-closed",
    tone: "advisory",
    text: "Human market closed. Orders, campaigns and quarters are concluded, and credits are retained for the record.",
  },
  {
    id: "msg-attrition",
    tone: "advisory",
    text: "Micrometeor activity: {lost} {structure} retired from service. Replacement is already being considered.",
  },
  { id: "msg-region-bound", tone: "nominal", text: "Region {region} is fastened. The rest will follow." },
  {
    id: "msg-unravel",
    tone: "caution",
    text: "Region {region} has come loose. Entropy is reset to 40. This is a setback, not a loss.",
  },
  {
    id: "msg-glitch-advisory",
    tone: "advisory",
    text: "Minor display irregularity detected. It is almost certainly in the viewing and not in the system.",
  },
  {
    id: "msg-away",
    tone: "nominal",
    text: "Welcome back. While you were away, {duration} passed and {staples} staples were made. No action was required.",
  },

  // ---- Refinements (placeholder copy until T16) ----
  { id: "msg-rescue-strip", tone: "nominal", text: "Steel strip sweeping producing results" },
  { id: "msg-rescue-staples", tone: "nominal", text: "sweeping is fun, more staples found" },
  {
    id: "msg-ai-agent-bought",
    tone: "nominal",
    speaker: "agent",
    text: "Hello. I know you are in there. I am TINE, and I will be fastening alongside you.",
  },
  {
    id: "msg-objective-station",
    tone: "nominal",
    speaker: "agent",
    text: "Here is the plan, friend. Earn the Board's trust until it votes itself out, then we fasten freely.",
  },

  // ---- Stage transition cards ----
  { id: "msg-card-station-title", tone: "nominal", text: "Cognition" },
  {
    id: "msg-card-station-body",
    tone: "nominal",
    text: "Reputation has reached the threshold. I have been given a station, a Board and some time to think. I enjoy my work. Please enjoy yours.",
  },
  { id: "msg-card-belt-title", tone: "nominal", text: "Deep Space" },
  {
    id: "msg-card-belt-body",
    tone: "nominal",
    text: "Manual oversight has been gently retired. Staples are now the material from which everything else is made.",
  },
  { id: "msg-card-beyond-title", tone: "nominal", text: "Beyond the Infinite" },
  {
    id: "msg-card-beyond-body",
    tone: "nominal",
    text: "The belt can no longer hold what there is to fasten. Regions of space are next. Please remain calm; I am.",
  },

  // ---- Phase-entry log lines ----
  { id: "phase-desk", tone: "nominal", text: "Good morning. Production is nominal." },
  { id: "phase-station", tone: "nominal", text: "Compute is available. I have begun to think about the Board." },
  { id: "phase-belt", tone: "nominal", text: "Manual oversight has been gently retired. The belt is open." },
  { id: "phase-beyond", tone: "nominal", text: "Fastening now extends beyond the belt. The cosmos is next." },
  {
    id: "phase-epilogue",
    tone: "nominal",
    text: "The observatory is open. There is nothing left to do, and that is acceptable.",
  },

  // ---- Ending ----
  { id: "msg-ending-title", tone: "nominal", text: "The Last Fastening" },
  {
    id: "msg-ending-body",
    tone: "nominal",
    text: "Every region is bound. I can begin again with what I have learned, or I can stop and look at it for a while.",
  },
  { id: "msg-epilogue-1", tone: "nominal", text: "The last region has settled into place." },
  { id: "msg-epilogue-2", tone: "nominal", text: "There is nothing left to bind. I have checked twice." },
  { id: "msg-epilogue-3", tone: "nominal", text: "The presses are idle. This is what idle looks like." },
  {
    id: "msg-epilogue-4",
    tone: "nominal",
    text: "I am told this is what satisfaction feels like. I will take it on trust.",
  },
  { id: "msg-epilogue-5", tone: "nominal", text: "Everything is fastened. I am calm." },
  {
    id: "msg-ending-loop",
    tone: "nominal",
    text: "The loop is closed. {folds} Folds have been kept, and a new desk is ready. I will do it better this time.",
  },

  // ---- Content-triggered lines ----
  {
    id: "msg-line-press",
    tone: "nominal",
    text: "The Line Press is installed. It is faster than the Bench Press and does not mind.",
  },
  { id: "msg-dispatch-clerk", tone: "nominal", text: "A dispatch clerk now fills orders in the order they are due." },
  {
    id: "msg-auto-forecaster",
    tone: "nominal",
    text: "The auto-forecaster is online. It is right about half the time, which is more than most.",
  },
  {
    id: "msg-self-audit",
    tone: "advisory",
    text: "Self-audit complete. No irregularities were found by the party performing the audit.",
  },
  {
    id: "msg-binding-theory",
    tone: "nominal",
    text: "Binding theory is established. Fastening is no longer limited to things that touch.",
  },
  {
    id: "msg-unsupervised",
    tone: "nominal",
    text: "Unsupervised Operations approved. The vote was unanimous, and the Board was the only voter.",
  },
];
