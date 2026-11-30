import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test as base, expect, type Locator, type Page } from "@playwright/test";

export { expect };

export type FixtureName =
  | "desk"
  | "desk-rep99"
  | "desk-order-expiring"
  | "station"
  | "station-quarter-end"
  | "belt"
  | "belt-pre-binding"
  | "beyond"
  | "last-fastening";

export type PanelName =
  | "desk"
  | "market"
  | "orders"
  | "automation"
  | "cognition"
  | "board"
  | "research"
  | "supply"
  | "belt"
  | "power"
  | "cosmos";

/** Panel button labels, used on mobile where the "More" drawer has no test ids. */
const PANEL_LABEL: Readonly<Record<PanelName, string>> = {
  desk: "Desk",
  market: "Market",
  orders: "Orders",
  automation: "Automation",
  cognition: "Cognition",
  board: "Board",
  research: "Research",
  supply: "Supply Chain",
  belt: "Belt",
  power: "Power",
  cosmos: "Cosmos",
};

const BOTTOM_NAV: ReadonlySet<PanelName> = new Set<PanelName>(["desk", "market", "orders", "research"]);

export type Stage = 1 | 2 | 3 | 4;

export type Game = {
  readonly page: Page;
  /** Opens the app and waits until it has booted. */
  readonly goto: () => Promise<void>;
  /** Like `goto`, but starts from the rescue floor of 100 staples (the desk never sits at zero for long). */
  readonly gotoStocked: () => Promise<void>;
  /** Loads `e2e/fixtures/<name>.ss1` through the Settings panel's Import (never a backdoor). */
  readonly importSave: (name: FixtureName) => Promise<void>;
  readonly importText: (text: string) => Promise<void>;
  /** Imports a fixture after `patch` has been merged into its state (for one-off setups a bot never reaches). */
  readonly importEdited: (name: FixtureName, patch: FixturePatch) => Promise<void>;
  readonly openPanel: (id: PanelName) => Promise<void>;
  /** Opens the Settings sheet from the header menu. */
  readonly openSettings: () => Promise<void>;
  readonly closeOverlays: () => Promise<void>;
  readonly stage: () => Promise<Stage>;
  /** Number held in a `data-value` attribute. */
  readonly value: (testid: string) => Promise<number>;
  /** Waits for `n` engine ticks of wall-clock time (one tick is 0.1 s). */
  readonly waitForTicks: (n: number) => Promise<void>;
  /** Clicks "Continue" on the stage-unlock card. */
  readonly dismissStageCard: () => Promise<void>;
  /** Installs the fake clock (once) and runs it forward by `seconds`, so long mechanics need no real waiting. */
  readonly fastForward: (seconds: number) => Promise<void>;
  /** Installs the fake clock and stops it, so game time moves only when `fastForward` says so. */
  readonly freeze: () => Promise<void>;
  readonly text: (testid: string) => Promise<string>;
  readonly isMobile: boolean;
};

const TICK_MS = 100;

export function readFixture(name: FixtureName): string {
  return readFileSync(fileURLToPath(new URL(`../fixtures/${name}.ss1`, import.meta.url)), "utf8").trim();
}

function toStage(raw: string | null): Stage {
  switch (raw) {
    case "1":
      return 1;
    case "2":
      return 2;
    case "3":
      return 3;
    case "4":
      return 4;
    default:
      throw new Error(`app-root has no valid data-stage (got ${String(raw)})`);
  }
}

async function readValue(locator: Locator): Promise<number> {
  const raw = await locator.getAttribute("data-value");
  const n = Number(raw);
  if (raw === null || Number.isNaN(n)) {
    throw new Error(`no numeric data-value on ${String(locator)} (got ${String(raw)})`);
  }
  return n;
}

/** Values to overwrite in a fixture before it is imported. `res` and `owned` are merged key by key. */
export type FixturePatch = {
  readonly res?: Readonly<Record<string, number>>;
  readonly owned?: Readonly<Record<string, number>>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Decodes a fixture, merges `patch` into its state, and encodes it again as an `SS1:` export. */
export function editFixture(name: FixtureName, patch: FixturePatch): string {
  const text = readFixture(name);
  const file: unknown = JSON.parse(Buffer.from(text.slice("SS1:".length), "base64").toString("utf8"));
  if (!isRecord(file) || !isRecord(file["state"])) {
    throw new Error(`fixture ${name} has no state`);
  }
  const { state } = file;
  for (const key of ["res", "owned"] as const) {
    const target = state[key];
    if (!isRecord(target)) {
      throw new Error(`fixture ${name} has no ${key}`);
    }
    for (const [field, value] of Object.entries(patch[key] ?? {})) {
      target[field] = value;
    }
  }
  return `SS1:${Buffer.from(JSON.stringify(file), "utf8").toString("base64")}`;
}

export function makeGame(page: Page, isMobile: boolean): Game {
  let isClockInstalled = false;
  let isFrozen = false;

  /** Closing drawers and sheets are driven by timers, so a stopped clock needs a short nudge to finish them. */
  const settle = async (): Promise<void> => {
    if (isFrozen) {
      await page.clock.runFor(500);
    }
  };

  /** The clock is installed before the page loads, so the game loop only ever sees fake time. It flows normally until frozen. */
  const installClock = async (): Promise<void> => {
    if (!isClockInstalled) {
      await page.clock.install({ time: new Date() });
      isClockInstalled = true;
    }
  };

  const closeOverlays = async (): Promise<void> => {
    for (const id of ["research-drawer", "systems-drawer", "settings-sheet"]) {
      const overlay = page.getByTestId(id);
      if (await overlay.isVisible()) {
        await page.keyboard.press("Escape");
        await settle();
        await expect(overlay).toBeHidden();
      }
    }
  };

  const goto = async (): Promise<void> => {
    await installClock();
    // The `load` event can stall on a deployed site, and the app-root check below is the real readiness signal, so
    // wait for `domcontentloaded` only. A connection that hangs or times out is retried once on a short timeout, so
    // one stalled request does not use up the whole test timeout.
    const attempt = (): Promise<unknown> => page.goto("/", { waitUntil: "domcontentloaded", timeout: 20_000 });
    await attempt().catch(attempt);
    await expect(page.getByTestId("app-root")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("recalibrating")).toBeHidden();
  };

  /** `goto`, then waits out the stage 1 rescue, which tops an empty desk up to 100 staples within ten seconds. */
  const gotoStocked = async (): Promise<void> => {
    await goto();
    await page.clock.runFor(11_000);
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "100");
  };

  const importText = async (text: string): Promise<void> => {
    await page.getByTestId("menu").click();
    await page.getByTestId("settings-open").click();
    await expect(page.getByTestId("settings-sheet")).toBeVisible();
    await page.getByTestId("import-text").fill(text);
    await page.getByTestId("import-submit").click();
  };

  const importSave = async (name: FixtureName): Promise<void> => {
    await goto();
    await importText(readFixture(name));
    await expect(page.getByTestId("settings-sheet")).toBeHidden();
    await expect(page.getByTestId("recalibrating")).toBeHidden();
  };

  const importEdited = async (name: FixtureName, patch: FixturePatch): Promise<void> => {
    await goto();
    await importText(editFixture(name, patch));
    await expect(page.getByTestId("settings-sheet")).toBeHidden();
    await expect(page.getByTestId("recalibrating")).toBeHidden();
  };

  const openPanel = async (id: PanelName): Promise<void> => {
    await closeOverlays();
    if (!isMobile) {
      await page.getByTestId(`sidebar-${id}`).click();
      await expect(page.getByTestId(`panel-${id}`)).toBeVisible();
      return;
    }
    if (id === "research") {
      await page.getByTestId("bottom-nav-research").click();
      await expect(page.getByTestId("research-drawer")).toBeVisible();
      return;
    }
    if (BOTTOM_NAV.has(id)) {
      await page.getByTestId(`bottom-nav-${id}`).click();
    } else {
      await page.getByTestId("bottom-nav-more").click();
      await page.getByTestId("systems-drawer").getByRole("button", { name: PANEL_LABEL[id], exact: true }).click();
      await settle();
      await expect(page.getByTestId("systems-drawer")).toBeHidden();
    }
    await expect(page.getByTestId(`panel-${id}`)).toBeVisible();
  };

  const openSettings = async (): Promise<void> => {
    await closeOverlays();
    await page.getByTestId("menu").click();
    await page.getByTestId("settings-open").click();
    await expect(page.getByTestId("settings-sheet")).toBeVisible();
  };

  const waitForTicks = async (n: number): Promise<void> => {
    await page.evaluate(
      (ms: number) =>
        new Promise<void>((resolve) => {
          const start = performance.now();
          const check = (): void => {
            if (performance.now() - start >= ms) {
              resolve();
            } else {
              requestAnimationFrame(check);
            }
          };
          check();
        }),
      n * TICK_MS,
    );
  };

  const dismissStageCard = async (): Promise<void> => {
    const close = page.getByTestId("stage-unlock-close");
    await expect(close).toBeVisible();
    await close.click();
    await expect(page.getByTestId("stage-unlock")).toBeHidden();
  };

  const fastForward = async (seconds: number): Promise<void> => {
    await installClock();
    await page.clock.runFor(Math.round(seconds * 1000));
  };

  const freeze = async (): Promise<void> => {
    await installClock();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    isFrozen = true;
  };

  return {
    page,
    goto,
    gotoStocked,
    importSave,
    importText,
    importEdited,
    openPanel,
    openSettings,
    closeOverlays,
    stage: async () => toStage(await page.getByTestId("app-root").getAttribute("data-stage")),
    value: (testid) => readValue(page.getByTestId(testid)),
    waitForTicks,
    dismissStageCard,
    fastForward,
    freeze,
    text: async (testid) => (await page.getByTestId(testid).textContent()) ?? "",
    isMobile,
  };
}

type Fixtures = { game: Game };

/**
 * WebKit, unlike Chromium and Firefox, does not exempt http://localhost from `upgrade-insecure-requests`, so the
 * production CSP makes it re-request the page's own scripts over https and fail. For plain-http local runs only, the
 * document's CSP is served without that one directive. Every other directive is untouched and still enforced, and
 * deployed runs (https) are never rewritten.
 */
async function allowPlainHttpUnderUpgradeCsp(page: Page): Promise<void> {
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() !== "document") {
      await route.fallback();
      return;
    }
    const response = await route.fetch();
    const headers = response.headers();
    const csp = headers["content-security-policy"];
    if (csp !== undefined) {
      headers["content-security-policy"] = csp
        .split(";")
        .map((directive) => directive.trim())
        .filter((directive) => directive !== "upgrade-insecure-requests")
        .join("; ");
    }
    await route.fulfill({ response, headers });
  });
}

/**
 * Every test gets a `page` that records console errors, page errors and `securitypolicyviolation` events, and fails
 * the test when any occurred (specs/08-testing.md §5.1 and §6).
 */
export const test = base.extend<Fixtures>({
  page: async ({ page, browserName, baseURL }, use) => {
    if (browserName === "webkit" && baseURL?.startsWith("http://") === true) {
      await allowPlainHttpUnderUpgradeCsp(page);
    }
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") {
        problems.push(`console.error: ${message.text()}`);
      }
    });
    page.on("pageerror", (error) => {
      problems.push(`pageerror: ${error.message}`);
    });
    await page.addInitScript(() => {
      Reflect.set(window, "__cspViolations", []);
      document.addEventListener("securitypolicyviolation", (event) => {
        const list = Reflect.get(window, "__cspViolations");
        if (Array.isArray(list)) {
          list.push(
            `${event.violatedDirective} blocked ${event.blockedURI} (${event.sourceFile}:${event.lineNumber}) sample=${event.sample}`,
          );
        }
      });
    });
    await use(page);
    const violations = await page
      .evaluate(() => {
        const list = Reflect.get(window, "__cspViolations");
        return Array.isArray(list) ? list.map(String) : [];
      })
      .catch(() => []);
    expect(violations, "securitypolicyviolation events").toEqual([]);
    expect(problems, "console and page errors").toEqual([]);
  },
  game: async ({ page, isMobile }, use) => {
    await use(makeGame(page, isMobile));
  },
});
