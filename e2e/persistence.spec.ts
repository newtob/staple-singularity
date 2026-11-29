import type { Page } from "@playwright/test";
import { expect, test } from "./support/game";

const SAVE_KEY = "staple-singularity:save";

async function press(page: Page, times: number): Promise<void> {
  const button = page.getByTestId("press");
  for (let i = 0; i < times; i += 1) {
    await button.click();
  }
}

/** Staples held in the saved game, as written to localStorage. */
async function storedStaples(page: Page): Promise<number | undefined> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      return undefined;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || !("state" in parsed)) {
      return undefined;
    }
    const { state } = parsed;
    if (typeof state !== "object" || state === null || !("res" in state)) {
      return undefined;
    }
    const { res } = state;
    if (typeof res !== "object" || res === null || !("staples" in res)) {
      return undefined;
    }
    return typeof res.staples === "number" ? res.staples : undefined;
  }, SAVE_KEY);
}

test.describe("persistence", () => {
  test("the game autosaves, and a reload keeps the count", async ({ game, page }) => {
    await game.goto();
    await press(page, 5);
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "5");
    expect(await storedStaples(page)).toBeUndefined();

    // Autosave runs every 25 game seconds. The fake clock gets there without a real 26 s wait.
    await game.fastForward(26);
    await expect.poll(() => storedStaples(page)).toBe(5);

    await page.reload();
    await expect(page.getByTestId("app-root")).toBeVisible();
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "5");
    await expect(page.getByTestId("strip-count")).toHaveAttribute("data-value", "995");
  });

  test("an export can be imported again after everything is wiped", async ({ game, page }) => {
    await game.goto();
    await press(page, 7);
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "7");

    await game.openSettings();
    await page.getByTestId("export").click();
    const exported = await page.getByRole("textbox", { name: "Exported save" }).inputValue();
    expect(exported.startsWith("SS1:")).toBe(true);

    await page.getByTestId("wipe-all").click();
    await page.getByTestId("wipe-all-confirm").click();
    // The confirmation stays open after the action (a known app bug, see logic-stage4-ending.spec.ts).
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("wipe-all-confirm")).toBeHidden();
    await game.closeOverlays();
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "0");

    await game.openSettings();
    await page.getByTestId("import-text").fill(exported);
    await page.getByTestId("import-submit").click();
    await expect(page.getByTestId("settings-sheet")).toBeHidden();
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "7");
    await expect(page.getByTestId("strip-count")).toHaveAttribute("data-value", "993");
  });

  test("garbage input raises a Fault and changes nothing", async ({ game, page }) => {
    await game.goto();
    await press(page, 3);
    await game.openSettings();
    await page.getByTestId("import-text").fill("SS1:this-is-not-a-save");
    await page.getByTestId("import-submit").click();

    const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Fault" });
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("could not be imported");
    await expect(page.getByTestId("settings-sheet")).toBeVisible();
    await game.closeOverlays();
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "3");

    await game.openSettings();
    await page.getByTestId("import-text").fill("not even the prefix");
    await page.getByTestId("import-submit").click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "Fault" }).first()).toBeVisible();
    await game.closeOverlays();
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "3");
  });

  test("time away is made up on load, with a notice", async ({ game, page }) => {
    // The desk fixture has two bench presses, so staples keep coming while the game is closed.
    await game.importSave("desk");
    const before = await game.value("staples-count");

    // Back-date the save by ten minutes before the page's scripts run on the next load.
    await page.addInitScript((key) => {
      const raw = localStorage.getItem(key);
      if (raw === null) {
        return;
      }
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null) {
        localStorage.setItem(key, JSON.stringify({ ...parsed, savedAt: Date.now() - 10 * 60 * 1000 }));
      }
    }, SAVE_KEY);
    await page.reload();

    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "While you were away" })).toBeVisible();
    await expect(page.getByTestId("recalibrating")).toBeHidden();
    await expect.poll(() => game.value("staples-count")).toBeGreaterThan(before + 100);
  });
});
