import type { Page } from "@playwright/test";
import { confidenceAfter, forecastOutcomes } from "./support/engine-probe";
import { expect, test } from "./support/game";

/** The compute rate as shown on the Compute panel (the "Rate" readout ends in "/s"). */
async function cycleRate(page: Page): Promise<number> {
  const text = await page
    .getByTestId("panel-compute")
    .locator("span", { hasText: /^[\d.,]+\/s$/ })
    .first()
    .textContent();
  return Number.parseFloat((text ?? "").replace(",", ""));
}

test.describe("stage 2: the station", () => {
  test("the cycles meter never exceeds its cap", async ({ game, page }) => {
    await game.importSave("station");
    await game.freeze();
    await game.openPanel("compute");
    const meter = page.getByTestId("cycles-meter");
    const cap = Number(await meter.getAttribute("data-max"));
    expect(cap).toBeGreaterThan(0);
    let highest = 0;
    for (let step = 0; step < 10; step += 1) {
      await game.fastForward(2);
      highest = Math.max(highest, Number(await meter.getAttribute("data-value")));
      expect(highest).toBeLessThanOrEqual(cap + 1e-6);
    }
    expect(highest).toBeGreaterThan(0);
  });

  test("a correct forecast pays insight", async ({ game, page }) => {
    const outcomes = forecastOutcomes("station", 100);
    const hit = outcomes.find((o) => o.isHit);
    expect(hit, "the seeded round has exactly one correct bucket").toBeDefined();
    if (hit === undefined) {
      return;
    }
    expect(outcomes.filter((o) => o.isHit)).toHaveLength(1);

    await game.importSave("station");
    await game.freeze();
    await game.openPanel("forecast");
    await page.getByTestId(`forecast-bucket-${hit.bucket}`).click();
    await expect(page.getByTestId("forecast-commit")).toBeEnabled();
    await page.getByTestId("forecast-commit").click();
    await expect(page.getByTestId("forecast-pick")).toBeVisible();

    await game.fastForward(31);
    await expect(page.getByTestId("log")).toContainText("The forecast was correct");
    await game.openPanel("compute");
    await expect(page.getByTestId("insight")).toHaveAttribute("data-value", String(hit.insight));
    expect(hit.insight).toBeGreaterThan(20);

    // Insight now covers the Auto-forecaster, whose purchase opens the Commit Policy node that depends on it.
    await game.openPanel("research");
    await expect(page.getByTestId("upgrade-u-commit-policy-row")).toBeHidden();
    const autoForecaster = page.getByTestId("upgrade-u-auto-forecaster");
    await expect(autoForecaster).toBeEnabled();
    await autoForecaster.click();
    await expect(page.getByTestId("upgrade-u-auto-forecaster-owned")).toBeVisible();
    await expect(page.getByTestId("upgrade-u-commit-policy-row")).toBeVisible();
  });

  test("a wrong forecast returns a quarter of the cycles", async ({ game, page }) => {
    const outcomes = forecastOutcomes("station", 100);
    const miss = outcomes.find((o) => !o.isHit);
    expect(miss).toBeDefined();
    if (miss === undefined) {
      return;
    }

    await game.importSave("station");
    await game.freeze();
    await game.openPanel("compute");
    const cyclesBefore = Number(await page.getByTestId("cycles-meter").getAttribute("data-value"));
    await game.openPanel("forecast");
    await page.getByTestId(`forecast-bucket-${miss.bucket}`).click();
    await page.getByTestId("forecast-commit").click();
    await expect(page.getByTestId("forecast-pick")).toBeVisible();

    await game.fastForward(31);
    await expect(page.getByTestId("log")).toContainText("The forecast was missed");
    await expect(page.getByTestId("log")).toContainText("25 cycles were returned");
    await game.openPanel("compute");
    await expect(page.getByTestId("insight")).toHaveAttribute("data-value", String(miss.insight));
    expect(miss.insight).toBe(20);
    // 100 committed, 25 returned: net -75, plus about 31 s of regeneration, never more than the starting 320.
    const cyclesAfter = Number(await page.getByTestId("cycles-meter").getAttribute("data-value"));
    expect(cyclesAfter).toBeGreaterThan(cyclesBefore - 100);
  });

  test("a quarter that met its target raises board confidence by the expected amount", async ({ game, page }) => {
    const expected = confidenceAfter("station-quarter-end", 3);
    expect(expected.after).toBeGreaterThan(expected.before);

    await game.importSave("station-quarter-end");
    await game.openPanel("board");
    await game.fastForward(3);
    await expect(page.getByTestId("confidence")).toHaveAttribute("data-value", String(expected.after));
    await expect(page.getByTestId("log")).toContainText("the quarterly target was met");
  });

  test("a mandate spends confidence and raises the cycle rate", async ({ game, page }) => {
    await game.importSave("station");
    await game.freeze();
    await game.openPanel("compute");
    const rateBefore = await cycleRate(page);
    const coresBefore = Number(await page.getByTestId("cores").getAttribute("data-value"));

    await game.openPanel("board");
    const confidenceBefore = Number(await page.getByTestId("confidence").getAttribute("data-value"));
    const core = page.getByTestId("mandate-m-core");
    await expect(core).toBeEnabled();
    await core.click();
    await expect
      .poll(async () => Number(await page.getByTestId("confidence").getAttribute("data-value")))
      .toBe(confidenceBefore - 3);

    await game.openPanel("compute");
    await expect(page.getByTestId("cores")).toHaveAttribute("data-value", String(coresBefore + 1));
    expect(await cycleRate(page)).toBeGreaterThan(rateBefore);
  });

  test("Unsupervised Operations, once confirmed, ends the human market and opens stage 3", async ({ game, page }) => {
    // BLOCKED BY AN APP BUG (reported in the T12 handback): after "Proceed" the stage becomes 3 and the stage card
    // opens, but the "Withdraw oversight?" alert dialog stays open on top of it and swallows every click, so the card
    // cannot be dismissed. Remove this line once the confirmation closes.
    test.fixme(true, "unsupervised-dialog stays open after unsupervised-confirm");
    await game.importEdited("station", { res: { confidence: 100 }, owned: { "r-self-audit": 1 } });
    await game.openPanel("board");
    const mandate = page.getByTestId("mandate-m-unsupervised");
    await expect(mandate).toBeEnabled();
    await mandate.click();
    await expect(page.getByTestId("unsupervised-dialog")).toBeVisible();
    await page.getByTestId("unsupervised-confirm").click();

    await expect(page.getByTestId("stage-unlock")).toBeVisible();
    await game.dismissStageCard();
    await expect(page.getByTestId("app-root")).toHaveAttribute("data-stage", "3");
    await expect(page.getByTestId("log")).toContainText("Human market closed");
    await game.openPanel("desk");
    await expect(page.getByTestId("market-closed")).toBeVisible();
  });
});
