/** Runes store: owns the engine state, runs the loop, exposes a ~10 Hz view model and `dispatch`. */
import {
  type Command,
  type CommandError,
  createCtx,
  createInitialState,
  createPrestige,
  type EngineCtx,
  type EngineEvent,
  dispatch as engineDispatch,
  tick as engineTick,
  err,
  exportSave,
  type GameState,
  importSave,
  type MessageId,
  messageSpeaker,
  messageTone,
  ok,
  type Phase,
  type Prestige,
  type Result,
  renderLogEntry,
} from "./engine-adapter";
import { getGlitchElapsed, type Stage, setGlitchElapsed, setGlitchPaused } from "./glitch";
import { catchUp, createLoop, type Loop } from "./loop";
import {
  clearAll,
  clearSave,
  loadPrestige,
  loadSave,
  loadSettings,
  type Settings,
  writePrestige,
  writeSave,
  writeSettings,
} from "./persistence";
import { notify } from "./shell/notify";
import { type PanelId, stageOf } from "./shell/panels";
import { buildModel, EMPTY_HISTORY, type History, type PanelModel, pushSample } from "./view-model";

const VIEW_INTERVAL_MS = 100;
const AUTOSAVE_GAME_SECONDS = 25;
const LOG_LINES_SHOWN = 100;
/** Log events that also earn a toast (Board memos, a loosened region, the closed loop). */
const TOAST_MESSAGES: ReadonlySet<MessageId> = new Set<MessageId>([
  "msg-review-hit",
  "msg-review-miss",
  "msg-unravel",
  "msg-ending-loop",
]);
const HISTORY_SAMPLE_SECONDS = 2;
const HISTORY_POINTS = 90;

/** How long a processed order stays listed in the Orders panel. */
export const RECENT_FILL_SECONDS = 60;
const RECENT_FILLS_MAX = 30;

export type RecentFill = {
  readonly id: number;
  readonly t: number;
  readonly customer: string;
  readonly qty: number;
  readonly revenue: number;
  readonly isAuto: boolean;
};

/** `marker` is set on phase-entry lines, which the Log draws under a "Stage N begins" divider. */
export type LogLine = {
  readonly id: number;
  readonly text: string;
  readonly marker: string | undefined;
  readonly speaker: "agent" | undefined;
};

export type GameView = {
  readonly phase: GameState["phase"];
  readonly stage: Stage;
  readonly t: number;
  readonly staples: number;
  readonly log: readonly LogLine[];
};

export type GameStatus = "loading" | "catching-up" | "ready";

function newSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}

function markerOf(message: string): string | undefined {
  if (!message.startsWith("phase-")) {
    return undefined;
  }
  const phase = message.slice("phase-".length);
  switch (phase) {
    case "station":
      return "Stage 2 begins";
    case "belt":
      return "Stage 3 begins";
    case "beyond":
      return "Stage 4 begins";
    case "epilogue":
      return "Epilogue begins";
    default:
      return undefined;
  }
}

function toView(state: GameState, form: Settings["numberFormat"]): GameView {
  const start = Math.max(0, state.log.length - LOG_LINES_SHOWN);
  return {
    phase: state.phase,
    stage: stageOf(state.phase),
    t: state.t,
    staples: state.res["staples"] ?? 0,
    log: state.log.slice(start).map((entry, i) => ({
      id: start + i,
      text: renderLogEntry(entry, form),
      marker: markerOf(entry.message),
      speaker: messageSpeaker(entry.message),
    })),
  };
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

class GameStore {
  view = $state.raw<GameView>(toView(createInitialState(0, createPrestige()), "short"));
  /** Panel data, replaced wholesale ten times a second (never mutated, so it is held raw). */
  model = $state.raw<PanelModel>(buildModel(createInitialState(0, createPrestige()), createPrestige(), EMPTY_HISTORY));
  /** Upgrade ids the player has already looked at (drives the "NEW" badge; not reactive). */
  seenUpgrades = new Set<string>();
  /** The phase whose stage-unlock card is waiting to be read, if any. */
  stageCard = $state<Phase | undefined>(undefined);
  status = $state<GameStatus>("loading");
  settings = $state<Settings>({ reduceMotion: false, numberFormat: "short" });
  activePanel = $state<PanelId>("desk");
  catchUpProgress = $state(0);
  /** Orders just processed, newest first; pruned after `RECENT_FILL_SECONDS` of game time. */
  recentFills = $state.raw<readonly RecentFill[]>([]);
  #fillId = 0;

  #state: GameState = createInitialState(0, createPrestige());
  #prestige: Prestige = createPrestige();
  #loop: Loop | undefined;
  #lastView = 0;
  #history: History = EMPTY_HISTORY;
  #lastSampleT = 0;
  #sinceSave = 0;
  #hiddenAt: number | undefined;
  #isCatchingUp = false;
  /** Time away that arrived while a catch-up was already running; made up once that catch-up ends. */
  #pendingAwaySeconds = 0;
  #isStarted = false;
  #cleanup: (() => void) | undefined;

  #ctx: EngineCtx = createCtx(this.#state, (event) => this.#onEvent(event), this.#prestige);

  /** Replaces the run state and rebuilds the ctx so the RNG streams follow the new state. */
  #setState(state: GameState): void {
    this.#state = state;
    this.#ctx = createCtx(state, (event) => this.#onEvent(event), this.#prestige);
  }

  get isSaveUnavailable(): boolean {
    return this.#saveFailed;
  }
  #saveFailed = false;

  /** Boots the game: settings, save, offline catch-up, loop and persistence hooks. Returns a teardown function. */
  start(): () => void {
    if (this.#isStarted) {
      return () => {};
    }
    this.#isStarted = true;

    const stored = loadSettings();
    this.settings = {
      reduceMotion: stored.reduceMotion ?? prefersReducedMotion(),
      numberFormat: stored.numberFormat ?? "short",
    };
    this.#applyMotion();

    this.#prestige = loadPrestige() ?? createPrestige();
    const saved = loadSave();
    if (!saved.ok) {
      if (saved.error.code === "storage-unavailable") {
        this.#saveFailed = true;
        notify("caution", "Saving is unavailable. The game will run, but progress will not be kept.");
      } else {
        notify("fault", "The saved game could not be read, so a new run was started.");
      }
      this.#setState(createInitialState(newSeed(), this.#prestige));
    } else if (saved.value === undefined) {
      this.#setState(createInitialState(newSeed(), this.#prestige));
    } else {
      this.#setState(saved.value.state);
      setGlitchElapsed(this.#state.play.glitchElapsedMs);
    }
    this.#refreshView();

    this.#loop = createLoop({
      onStep: (dt) => this.#step(dt),
      onFrame: (now) => {
        if (now - this.#lastView >= VIEW_INTERVAL_MS) {
          this.#lastView = now;
          this.#refreshView();
        }
      },
      isRunning: () => !this.#isCatchingUp,
    });

    const onVisibility = (): void => {
      if (document.hidden) {
        this.#hiddenAt = Date.now();
        this.saveNow();
      } else if (this.#hiddenAt !== undefined) {
        const away = (Date.now() - this.#hiddenAt) / 1000;
        this.#hiddenAt = undefined;
        void this.#runCatchUp(away);
      }
    };
    const onPageHide = (): void => {
      this.saveNow();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);

    this.#cleanup = () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      this.#loop?.stop();
      this.#isStarted = false;
    };

    const awaySeconds = saved.ok && saved.value !== undefined ? (Date.now() - saved.value.savedAt) / 1000 : 0;
    const loop = this.#loop;
    void this.#runCatchUp(awaySeconds).then(() => {
      // A teardown during catch-up must not bring the stopped loop back.
      if (this.#isStarted && this.#loop === loop) loop.start();
    });
    return () => this.#cleanup?.();
  }

  dispatch(cmd: Command): Result<void, CommandError> {
    const result = engineDispatch(this.#state, cmd, this.#ctx);
    if (result.ok) this.#afterPrestigeCommand(cmd);
    this.#refreshView();
    return result;
  }

  /** Commands that change prestige or start a new run are saved at once, so Folds are never lost. */
  #afterPrestigeCommand(cmd: Command): void {
    const isNewRun = (cmd.kind === "chooseEnding" && cmd.choice === "loop") || cmd.kind === "beginAgain";
    if (isNewRun) {
      setGlitchElapsed(0);
      this.activePanel = "desk";
    }
    if (isNewRun || cmd.kind === "buyFoldPerk") this.saveNow();
  }

  setActivePanel(id: PanelId): void {
    this.activePanel = id;
  }

  setReduceMotion(value: boolean): void {
    this.settings = { ...this.settings, reduceMotion: value };
    this.#applyMotion();
    this.#persistSettings();
  }

  setNumberFormat(value: Settings["numberFormat"]): void {
    this.settings = { ...this.settings, numberFormat: value };
    this.#persistSettings();
  }

  saveNow(): boolean {
    this.#state.play.glitchElapsedMs = getGlitchElapsed();
    const a = writeSave(this.#state, Date.now());
    const b = writePrestige(this.#prestige);
    this.#sinceSave = 0;
    if (!a.ok || !b.ok) {
      if (!this.#saveFailed) {
        notify("caution", "Saving is unavailable. Progress will not be kept.");
      }
      this.#saveFailed = true;
      return false;
    }
    this.#saveFailed = false;
    return true;
  }

  exportSave(): string {
    this.#state.play.glitchElapsedMs = getGlitchElapsed();
    return exportSave(this.#state, Date.now());
  }

  importSave(text: string): Result<void, { readonly detail: string }> {
    const decoded = importSave(text);
    if (!decoded.ok) {
      notify("fault", "That save could not be imported.");
      return err({ detail: decoded.error.detail ?? decoded.error.reason });
    }
    this.#setState(decoded.value.state);
    setGlitchElapsed(this.#state.play.glitchElapsedMs);
    this.#refreshView();
    this.saveNow();
    notify("nominal", "Save imported.");
    return ok(undefined);
  }

  /** Reset run: keeps prestige. */
  resetRun(): void {
    this.#setState(createInitialState(newSeed(), this.#prestige));
    setGlitchElapsed(0);
    this.activePanel = "desk";
    this.#refreshView();
    this.saveNow();
    notify("nominal", "A new run has begun.");
  }

  /** Wipe everything: save and prestige. */
  wipeAll(): void {
    this.#prestige = createPrestige();
    const a = clearAll();
    const b = clearSave();
    this.#setState(createInitialState(newSeed(), this.#prestige));
    setGlitchElapsed(0);
    this.activePanel = "desk";
    this.#refreshView();
    if (!a.ok || !b.ok) {
      notify("caution", "Saved data could not be cleared.");
    } else {
      notify("nominal", "All saved data was cleared.");
    }
  }

  #step(dt: number): void {
    engineTick(this.#state, dt, this.#ctx);
    if (!document.hidden) {
      this.#state.play.activeSeconds += dt;
    }
    this.#sinceSave += dt;
    if (this.#sinceSave >= AUTOSAVE_GAME_SECONDS) {
      this.saveNow();
    }
  }

  async #runCatchUp(awaySeconds: number): Promise<void> {
    if (this.#isCatchingUp) {
      this.#pendingAwaySeconds += Math.max(0, awaySeconds);
      return;
    }
    if (awaySeconds < 2) {
      return;
    }
    this.#isCatchingUp = true;
    setGlitchPaused(true);
    this.status = "catching-up";
    this.catchUpProgress = 0;
    const before = this.#state.res["staples"] ?? 0;
    try {
      await catchUp(
        awaySeconds,
        (dt) => engineTick(this.#state, dt, this.#ctx),
        (done, total) => {
          this.catchUpProgress = total === 0 ? 1 : done / total;
        },
      );
    } finally {
      this.#isCatchingUp = false;
      setGlitchPaused(false);
      this.status = "ready";
      this.#refreshView();
    }
    const gained = (this.#state.res["staples"] ?? 0) - before;
    if (gained > 0) {
      notify("nominal", `While you were away: +${Math.floor(gained).toLocaleString("en-US")} staples`);
    }
    const pending = this.#pendingAwaySeconds;
    this.#pendingAwaySeconds = 0;
    if (pending >= 2 && this.#isStarted) {
      await this.#runCatchUp(pending);
    }
  }

  #onEvent(event: EngineEvent): void {
    if (event.kind === "orderFilled" && !this.#isCatchingUp) {
      const fill: RecentFill = {
        id: this.#fillId++,
        t: event.t,
        customer: event.customer,
        qty: event.qty,
        revenue: event.revenue,
        isAuto: event.isAuto,
      };
      this.recentFills = [fill, ...this.recentFills].slice(0, RECENT_FILLS_MAX);
    }
    if (event.kind === "log" && TOAST_MESSAGES.has(event.message) && !this.#isCatchingUp) {
      notify(messageTone(event.message), renderLogEntry(event, this.settings.numberFormat));
    }
    if (event.kind === "phase" && event.to !== "desk" && event.to !== "epilogue") {
      this.stageCard = event.to;
    }
  }

  dismissStageCard(): void {
    this.stageCard = undefined;
  }

  /** Samples the chart series every couple of game seconds; a clock that went backwards means a new run. */
  #sampleHistory(model: PanelModel): History {
    const t = this.#state.t;
    if (t < this.#lastSampleT) {
      this.#history = EMPTY_HISTORY;
    }
    if (t < this.#lastSampleT || t - this.#lastSampleT >= HISTORY_SAMPLE_SECONDS || this.#history.strip.length === 0) {
      this.#lastSampleT = t;
      this.#history = {
        strip: pushSample(this.#history.strip, model.market.stripPrice, HISTORY_POINTS),
        supply: pushSample(this.#history.supply, model.belt.power.supply, HISTORY_POINTS),
        demand: pushSample(this.#history.demand, model.belt.power.demand, HISTORY_POINTS),
      };
    }
    return this.#history;
  }

  #refreshView(): void {
    this.view = toView(this.#state, this.settings.numberFormat);
    const cutoff = this.#state.t - RECENT_FILL_SECONDS;
    if (this.recentFills.some((f) => f.t <= cutoff)) {
      this.recentFills = this.recentFills.filter((f) => f.t > cutoff);
    }
    const model = buildModel(this.#state, this.#prestige, this.#history);
    this.model = { ...model, history: this.#sampleHistory(model) };
    if (this.status === "loading") {
      this.status = "ready";
    }
    document.documentElement.dataset["stage"] = String(this.view.stage);
  }

  #applyMotion(): void {
    if (this.settings.reduceMotion) {
      document.documentElement.dataset["motion"] = "off";
    } else {
      delete document.documentElement.dataset["motion"];
    }
  }

  #persistSettings(): void {
    const result = writeSettings(this.settings);
    if (!result.ok && !this.#saveFailed) {
      this.#saveFailed = true;
      notify("caution", "Saving is unavailable. Settings will not be kept.");
    }
  }
}

export const game = new GameStore();
