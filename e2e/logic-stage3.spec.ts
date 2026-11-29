import type { Game } from "./support/game";
import { expect, test } from "./support/game";

async function surveyedSectors(game: Game): Promise<number> {
  return game.page.getByTestId("sector-table").getByRole("cell", { name: "Surveyed", exact: true }).count();
}

async function stapleStock(game: Game, returnTo: "belt" | "power"): Promise<number> {
  await game.openPanel("desk");
  const stock = await game.value("staples-count");
  await game.openPanel(returnTo);
  return stock;
}

test.describe("stage 3: the belt", () => {
  test("a survey craft reveals a sector within the survey time", async ({ game, page }) => {
    await game.importSave("belt");
    await game.freeze();
    await game.openPanel("belt");
    expect(await surveyedSectors(game)).toBe(0);

    await page.getByTestId("build-survey-1").click();
    await expect(page.getByTestId("count-survey")).toContainText("2");
    // One craft takes SURVEY_TIME (60 s) on average. Two craft, so allow a few multiples of it.
    await expect
      .poll(
        async () => {
          await game.fastForward(10);
          return surveyedSectors(game);
        },
        { timeout: 30_000, intervals: [0] },
      )
      .toBeGreaterThan(0);
  });

  test("with rigs, drivers and a foundry, staples rise over five seconds", async ({ game, page }) => {
    await game.importSave("belt");
    await game.freeze();
    await game.openPanel("belt");
    for (let i = 0; i < 4; i += 1) {
      await page.getByTestId("build-survey-1").click();
    }
    await expect(page.getByTestId("count-survey")).toContainText("5");
    await expect
      .poll(
        async () => {
          await game.fastForward(10);
          return surveyedSectors(game);
        },
        { timeout: 30_000, intervals: [0] },
      )
      .toBeGreaterThan(0);

    for (let i = 0; i < 6; i += 1) {
      await page.getByTestId("build-rig-1").click();
    }
    for (let i = 0; i < 3; i += 1) {
      await page.getByTestId("build-driver-1").click();
    }
    // The belt starts with one Rig and one Mass Driver, so the totals include them.
    await expect(page.getByTestId("count-rig")).toContainText("7");
    await expect(page.getByTestId("count-driver")).toContainText("4");
    await expect(page.getByTestId("count-foundry")).toContainText("1");

    const before = await stapleStock(game, "belt");
    await game.fastForward(5);
    const after = await stapleStock(game, "belt");
    expect(after).toBeGreaterThan(before);
    await game.openPanel("belt");
    await expect.poll(() => game.value("ore")).toBeGreaterThanOrEqual(0);
  });

  test("the power supply rises and falls with the wave", async ({ game }) => {
    await game.importSave("belt");
    await game.freeze();
    await game.openPanel("power");
    const first = await game.value("power-supply");
    await game.fastForward(30);
    const second = await game.value("power-supply");
    expect(first).toBeGreaterThan(0);
    expect(second).not.toBeCloseTo(first, 3);
    await game.fastForward(30);
    const third = await game.value("power-supply");
    expect(third).not.toBeCloseTo(second, 3);
  });

  test("shielding research is bought and opens the next layer", async ({ game, page }) => {
    await game.importSave("belt");
    await game.openPanel("research");
    await expect(page.getByTestId("upgrade-u-deflector-array-row")).toBeHidden();
    const mesh = page.getByTestId("upgrade-u-micrometeor-mesh");
    await expect(mesh).toBeEnabled();
    await mesh.click();
    await expect(page.getByTestId("upgrade-u-micrometeor-mesh-owned")).toBeVisible();
    await expect(page.getByTestId("upgrade-u-deflector-array-row")).toBeVisible();
  });

  test("shielding research lowers the displayed attrition risk", async ({ game, page }) => {
    await game.importSave("belt");
    await game.openPanel("belt");
    const risk = page.getByTestId("attrition-risk");
    await expect(risk).toBeVisible();
    const before = Number(await risk.getAttribute("data-value"));
    expect(before).toBeGreaterThan(0);

    await game.openPanel("research");
    await page.getByTestId("upgrade-u-micrometeor-mesh").click();
    await expect(page.getByTestId("upgrade-u-micrometeor-mesh-owned")).toBeVisible();

    await game.openPanel("belt");
    await expect
      .poll(async () => Number(await page.getByTestId("attrition-risk").getAttribute("data-value")))
      .toBeLessThan(before);
  });

  test("Binding Theory moves the game to stage 4", async ({ game, page }) => {
    await game.importSave("belt-pre-binding");
    expect(await game.stage()).toBe(3);
    await game.openPanel("research");
    const theory = page.getByTestId("upgrade-r-binding-theory");
    await expect(theory).toBeEnabled();
    await theory.click();

    await expect(page.getByTestId("stage-unlock")).toBeVisible();
    await game.dismissStageCard();
    await expect(page.getByTestId("app-root")).toHaveAttribute("data-stage", "4");
    await game.openPanel("cosmos");
    await expect(page.getByTestId("region-table")).toBeAttached();
  });
});
