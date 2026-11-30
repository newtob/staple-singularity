import type { Page } from "@playwright/test";
import type { FixtureName } from "./support/game";
import { expect, test } from "./support/game";
import { hexToRgb, readStageTokens } from "./support/tokens";

const STAGE_FIXTURES: readonly { readonly stage: number; readonly fixture: FixtureName }[] = [
  { stage: 1, fixture: "desk" },
  { stage: 2, fixture: "station" },
  { stage: 3, fixture: "belt" },
  { stage: 4, fixture: "beyond" },
];

const MIN_HEADING_SPACING_EM = 0.1;

test.describe("design tokens and fonts", () => {
  for (const { stage, fixture } of STAGE_FIXTURES) {
    test(`stage ${stage} colours match design/tokens.css`, async ({ game, page }) => {
      const expected = readStageTokens().get(stage);
      expect(expected, `design/tokens.css has a block for stage ${stage}`).toBeDefined();
      await game.importSave(fixture);
      const root = page.getByTestId("app-root");
      await expect(root).toHaveAttribute("data-stage", String(stage));

      for (const token of ["--primary", "--background"]) {
        const want = expected?.[token];
        expect(want, `${token} is defined for stage ${stage}`).toBeDefined();
        const got = await root.evaluate(
          (el, name) => getComputedStyle(el).getPropertyValue(name).trim().toLowerCase(),
          token,
        );
        expect(got).toBe(want);
      }
      // The body colour eases in over 0.6 s after a stage change, so wait for it to settle.
      const background = expected?.["--background"] ?? "";
      await expect
        .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
        .toBe(hexToRgb(background));
    });
  }

  test("Jost is loaded and no font is requested from Google", async ({ game, page }) => {
    const fontRequests: string[] = [];
    page.on("request", (request) => {
      const { hostname } = new URL(request.url());
      const isGoogleFontHost = ["googleapis.com", "gstatic.com"].some(
        (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
      );
      if (isGoogleFontHost) {
        fontRequests.push(request.url());
      }
    });
    await game.goto();
    const isLoaded = await page.evaluate(async () => {
      await document.fonts.load("16px Jost");
      await document.fonts.ready;
      return document.fonts.check("16px Jost");
    });
    expect(isLoaded).toBe(true);
    expect(fontRequests).toEqual([]);
  });

  test("headings are uppercase with wide letter-spacing", async ({ game, page }) => {
    await game.importSave("desk");
    const heading = page.getByTestId("panel-desk").locator("h2").first();
    await expect(heading).toBeVisible();
    const style = await heading.evaluate((el) => {
      const computed = getComputedStyle(el);
      return {
        transform: computed.textTransform,
        spacing: Number.parseFloat(computed.letterSpacing),
        size: Number.parseFloat(computed.fontSize),
      };
    });
    expect(style.transform).toBe("uppercase");
    expect(style.spacing / style.size).toBeGreaterThanOrEqual(MIN_HEADING_SPACING_EM);
  });
});

test.describe("the Eye and the mission clock", () => {
  test("the Eye is dim at stage 1 and lit at stage 2", async ({ game, page }) => {
    const readEye = async (): Promise<{ readonly isHal: boolean; readonly shadow: string; readonly image: string }> =>
      page.getByTestId("eye").evaluate((el) => {
        const computed = getComputedStyle(el);
        return { isHal: el.classList.contains("hal"), shadow: computed.boxShadow, image: computed.backgroundImage };
      });

    await game.importSave("desk");
    const dim = await readEye();
    await game.importSave("station");
    await expect(page.getByTestId("app-root")).toHaveAttribute("data-stage", "2");
    const lit = await readEye();

    expect(dim.isHal).toBe(true);
    expect(lit.isHal).toBe(true);
    expect(dim.shadow).toBe("none");
    expect(lit.shadow).not.toBe("none");
    expect(lit.image).not.toBe(dim.image);
  });

  for (const { stage, fixture } of STAGE_FIXTURES.filter((s) => s.stage <= 3)) {
    test(`the mission clock reads MISSION T+ hh:mm:ss at stage ${stage}`, async ({ game, page }) => {
      await game.importSave(fixture);
      await expect(page.getByTestId("mission-clock")).toHaveText(/MISSION T\+ \d{2}:\d{2}:\d{2}/);
    });
  }

  test("the mission clock reads T+ --- at stage 4", async ({ game, page }) => {
    await game.importSave("beyond");
    await expect(page.getByTestId("app-root")).toHaveAttribute("data-stage", "4");
    await expect(page.getByTestId("mission-clock")).toHaveText("T+ ———");
  });
});

test.describe("sidebar gates", () => {
  test("locked panels are aria-disabled with a lock icon, and open after the stage gate", async ({ game, page }) => {
    await game.importEdited("desk-rep99", { res: { credits: 500 } });
    // The desktop sidebar and the mobile bottom bar both carry Research; the sidebar also carries Compute.
    const locked = game.isMobile ? page.getByTestId("bottom-nav-research") : page.getByTestId("sidebar-cognition");
    await expect(locked).toHaveAttribute("aria-disabled", "true");
    await expect(locked.getByLabel("Locked")).toBeVisible();

    await game.openPanel("orders");
    await page.locator('[data-testid^="fill-"]:enabled').first().click();
    // Reputation alone no longer opens stage 2: the player buys the AI Agent on the Desk.
    await game.openPanel("desk");
    await page.getByTestId("buy-ai-agent").click();
    await game.dismissStageCard();
    await expect(page.getByTestId("app-root")).toHaveAttribute("data-stage", "2");
    await expect(locked).not.toHaveAttribute("aria-disabled", "true");
    await expect(locked.getByLabel("Locked")).toHaveCount(0);
  });
});

test.describe("toasts", () => {
  test("a forced advisory appears bottom-right with a 4px primary left border", async ({ game, page }) => {
    await game.importSave("station");
    await game.openSettings();
    await page.getByTestId("preview-effect").click();
    const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Advisory" });
    await expect(toast).toBeVisible();

    const primary = readStageTokens().get(2)?.["--primary"] ?? "";
    await expect(toast).toHaveCSS("border-left-width", "4px");
    await expect(toast).toHaveCSS("border-left-color", hexToRgb(primary));

    const box = await toast.boundingBox();
    const viewport = page.viewportSize();
    expect(box).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (box !== null && viewport !== null) {
      expect(box.y + box.height / 2).toBeGreaterThan(viewport.height / 2);
      if (!game.isMobile) {
        expect(box.x + box.width / 2).toBeGreaterThan(viewport.width / 2);
      }
    }
  });
});

test.describe("glitch effect", () => {
  /** Watches the root for `.glitching` and reports when it first appeared, relative to the click that asked for it. */
  async function watchGlitch(page: Page): Promise<void> {
    await page.evaluate(() => {
      const root = document.querySelector('[data-testid="app-root"]');
      const button = document.querySelector('[data-testid="preview-effect"]');
      if (root === null || button === null) {
        throw new Error("app root or preview button missing");
      }
      Reflect.set(window, "__glitchDelay", -1);
      let clickedAt = 0;
      button.addEventListener(
        "click",
        () => {
          clickedAt = performance.now();
        },
        { capture: true },
      );
      new MutationObserver(() => {
        if (root.classList.contains("glitching") && Reflect.get(window, "__glitchDelay") === -1) {
          Reflect.set(window, "__glitchDelay", performance.now() - clickedAt);
        }
      }).observe(root, { attributes: true, attributeFilter: ["class"] });
    });
  }

  const glitchDelay = (page: Page): Promise<number> =>
    page.evaluate(() => {
      const value = Reflect.get(window, "__glitchDelay");
      return typeof value === "number" ? value : -1;
    });

  test("with motion on, Preview effect adds .glitching promptly and clears it within 1.5 s", async ({ game, page }) => {
    await game.importSave("station");
    await game.openSettings();
    await watchGlitch(page);
    await page.getByTestId("preview-effect").click();

    const root = page.getByTestId("app-root");
    await expect.poll(() => glitchDelay(page)).toBeGreaterThanOrEqual(0);
    // 100 ms is the design target; shared CI WebKit runners clone the whole app slowly, so allow headroom.
    expect(await glitchDelay(page)).toBeLessThan(300);
    await expect(root).not.toHaveClass(/glitching/, { timeout: 1500 });
    // The overlay layers it adds are gone as well.
    await expect(root.locator(".glitch-layer")).toHaveCount(0);
  });

  test("with the Reduce motion switch on, Preview effect does not glitch", async ({ game, page }) => {
    await game.importSave("station");
    await game.openSettings();
    await page.getByTestId("reduce-motion").click();
    await expect(page.getByTestId("reduce-motion")).toBeChecked();
    await watchGlitch(page);
    await page.getByTestId("preview-effect").click();
    // A notice stands in for the effect.
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "Motion is reduced" })).toBeVisible();
    await game.waitForTicks(8);
    expect(await glitchDelay(page)).toBe(-1);
    await expect(page.getByTestId("app-root")).not.toHaveClass(/glitching/);
  });

  test("with the system preference set to reduced motion, Preview effect does not glitch", async ({ game, page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await game.importSave("station");
    await game.openSettings();
    await watchGlitch(page);
    await page.getByTestId("preview-effect").click();
    await game.waitForTicks(8);
    expect(await glitchDelay(page)).toBe(-1);
    await expect(page.getByTestId("app-root")).not.toHaveClass(/glitching/);
  });

  test("the stage 4 backdrop animates with motion on and stands still when it is reduced", async ({ game, page }) => {
    await game.importSave("beyond");
    await expect(page.getByTestId("app-root")).toHaveAttribute("data-stage", "4");
    const backdrop = page.getByTestId("app-root").locator(".fx i").first();
    const read = (): Promise<{ readonly name: string; readonly state: string }> =>
      backdrop.evaluate((el) => {
        const computed = getComputedStyle(el);
        return { name: computed.animationName, state: computed.animationPlayState };
      });

    const moving = await read();
    expect(moving.name).not.toBe("none");
    expect(moving.state).toBe("running");

    await game.openSettings();
    await page.getByTestId("reduce-motion").click();
    await expect(page.getByTestId("reduce-motion")).toBeChecked();
    await expect
      .poll(async () => {
        const still = await read();
        return still.name === "none" || still.state === "paused";
      })
      .toBe(true);
  });
});

test.describe("mobile layout", () => {
  test.beforeEach(({ game }) => {
    test.skip(!game.isMobile, "mobile project only");
  });

  test("nothing is wider than the screen and the bottom navigation is shown", async ({ game, page }) => {
    await game.importSave("station");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await expect(page.getByTestId("bottom-nav")).toBeVisible();
    await expect(page.getByTestId("sidebar-desk")).toBeHidden();
  });

  test("the Research drawer opens", async ({ game, page }) => {
    await game.importSave("station");
    await page.getByTestId("bottom-nav-research").click();
    await expect(page.getByTestId("research-drawer")).toBeVisible();
    await expect(page.getByTestId("research-drawer").getByTestId("panel-research")).toBeVisible();
  });

  test("resource labels use the short forms from labels.ts", async ({ game, page }) => {
    await game.importSave("station");
    const desk = page.getByTestId("panel-desk");
    for (const short of ["stp", "strip", "cr", "rep"]) {
      await expect(desk.getByText(short, { exact: true }).first()).toBeVisible();
    }
    for (const long of ["Staples", "Steel Strip", "Credits", "Reputation"]) {
      await expect(desk.getByText(long, { exact: true })).toHaveCount(0);
    }
  });
});

test.describe("desktop layout", () => {
  test.beforeEach(({ game }) => {
    test.skip(game.isMobile, "desktop projects only");
  });

  test("resource labels use the long forms from labels.ts", async ({ game, page }) => {
    await game.importSave("station");
    const desk = page.getByTestId("panel-desk");
    for (const long of ["Staples", "Steel Strip", "Credits", "Reputation"]) {
      await expect(desk.getByText(long, { exact: true })).toBeVisible();
    }
    await expect(page.getByTestId("bottom-nav")).toBeHidden();
  });
});
