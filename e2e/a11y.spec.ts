import AxeBuilder from "@axe-core/playwright";
import type { FixtureName } from "./support/game";
import { expect, test } from "./support/game";

const STAGE_FIXTURES: readonly { readonly stage: number; readonly fixture: FixtureName }[] = [
  { stage: 1, fixture: "desk" },
  { stage: 2, fixture: "station" },
  { stage: 3, fixture: "belt" },
  { stage: 4, fixture: "beyond" },
];

const SERIOUS: ReadonlySet<string> = new Set(["serious", "critical"]);

test.describe("accessibility", () => {
  for (const { stage, fixture } of STAGE_FIXTURES) {
    test(`stage ${stage} has no serious or critical axe violations`, async ({ game, page }) => {
      await game.importSave(fixture);
      await expect(page.getByTestId("app-root")).toHaveAttribute("data-stage", String(stage));
      // Colours ease in over 0.6 s after a stage change. Let them settle so contrast is measured on the final colours.
      await game.waitForTicks(8);
      await page.waitForTimeout(700);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const serious = results.violations
        .filter((v) => v.impact !== undefined && v.impact !== null && SERIOUS.has(v.impact))
        .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 5).map((n) => n.target.join(" ")) }));
      expect(serious).toEqual([]);
    });
  }

  test("Tab reaches the press button, and Space presses a staple", async ({ game, page, browserName }) => {
    await game.gotoStocked();

    // Safari and WebKit on macOS skip buttons with a plain Tab (Option+Tab reaches them).
    const tab = browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
    let isReached = false;
    for (let i = 0; i < 40 && !isReached; i += 1) {
      await page.keyboard.press(tab);
      isReached = await page.evaluate(() => document.activeElement?.getAttribute("data-testid") === "press");
    }
    expect(isReached, "Tab order reaches press").toBe(true);

    // With focus off the controls, Space on the page presses the button.
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    });
    await page.keyboard.press("Space");
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "101");
  });

  test("Space inside the price field does not press a staple", async ({ game, page }) => {
    await game.gotoStocked();
    await game.openPanel("orders");
    const price = page.getByTestId("price-input");
    await price.focus();
    await page.keyboard.press("Space");
    await game.waitForTicks(5);
    await game.openPanel("desk");
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "100");
  });

  test("the log is a polite live region", async ({ game, page }) => {
    await game.goto();
    const log = page.getByTestId("log");
    await expect(log).toHaveAttribute("role", "log");
    await expect(log).toHaveAttribute("aria-live", "polite");
  });
});
