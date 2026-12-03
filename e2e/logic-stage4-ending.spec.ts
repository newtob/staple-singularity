import { expect, test } from "./support/game";

const ENTROPY_BIND_DROP = 8;

const EPILOGUE_LINES: readonly string[] = [
  "The last region has settled into place.",
  "There is nothing left to bind. I have checked twice",
  "The presses are idle. This is what idle looks like",
  "I am told this is what satisfaction feels like. I will take it on trust",
  "Everything is fastened. I am calm",
];

test.describe("stage 4: beyond the infinite", () => {
  test("binding an adjacent region spends coherence and lowers entropy by 8", async ({ game, page }) => {
    await game.importSave("beyond");
    await game.freeze();
    await game.openPanel("cosmos");
    // Entropy starts at zero and cannot fall below it, so let it build for a while first.
    await game.fastForward(20);

    const entropyBefore = await game.value("entropy");
    const coherenceBefore = await game.value("coherence");
    expect(entropyBefore).toBeGreaterThan(ENTROPY_BIND_DROP);

    // The Ready-to-bind list is gone; binding is by clicking a node, with visually hidden buttons for the keyboard.
    const bind = page.locator('[data-testid^="bind-"]:enabled').first();
    await expect(bind).toBeAttached();
    await bind.focus();
    await page.keyboard.press("Enter");

    // The readout lags the engine by up to one tick (0.05 entropy), so allow half a point either way.
    await expect.poll(() => game.value("entropy")).toBeCloseTo(entropyBefore - ENTROPY_BIND_DROP, 0);
    expect(await game.value("coherence")).toBeLessThan(coherenceBefore);
    await expect(page.getByText(/^2 \/ 40 bound$/)).toBeVisible();
  });
});

test.describe("the Last Fastening", () => {
  test("Close the Loop keeps the folds through a reload and a run reset", async ({ game, page }) => {
    await game.importSave("last-fastening");
    await expect(page.getByTestId("last-fastening")).toBeVisible();
    await page.getByTestId("ending-loop").click();

    await expect(page.getByTestId("app-root")).toHaveAttribute("data-stage", "1");
    await expect.poll(() => game.value("folds")).toBeGreaterThan(0);
    const folds = await game.value("folds");

    await page.reload();
    await expect(page.getByTestId("app-root")).toBeVisible();
    await expect.poll(() => game.value("folds")).toBe(folds);

    await game.closeOverlays();
    await page.getByTestId("menu").click();
    await page.getByTestId("settings-open").click();
    await page.getByTestId("reset-run").click();
    await page.getByTestId("reset-run-confirm").click();
    await expect(page.getByTestId("reset-run-confirm")).toBeHidden();
    await game.closeOverlays();

    await expect(page.getByTestId("app-root")).toHaveAttribute("data-stage", "1");
    await expect.poll(() => game.value("folds")).toBe(folds);
  });

  test("confirming Reset run closes its confirmation", async ({ game, page }) => {
    await game.importSave("desk");
    await page.getByTestId("menu").click();
    await page.getByTestId("settings-open").click();
    await page.getByTestId("reset-run").click();
    await page.getByTestId("reset-run-confirm").click();
    await expect(page.getByTestId("reset-run-confirm")).toBeHidden();
  });

  test("Let Go plays the epilogue lines and opens the observatory", async ({ game, page }) => {
    await game.importSave("last-fastening");
    await game.freeze();
    await expect(page.getByTestId("last-fastening")).toBeVisible();
    await page.getByTestId("ending-letgo").click();

    await expect(page.getByTestId("observatory")).toBeVisible();
    // The five lines come about four seconds apart.
    await game.fastForward(20);
    for (const line of EPILOGUE_LINES) {
      await expect(page.getByTestId("log")).toContainText(line);
    }
    const observatory = page.getByTestId("observatory");
    await expect(observatory).toContainText("Stage times");
    for (const stage of ["Dawn", "Cognition", "Deep Space", "Beyond the Infinite"]) {
      await expect(observatory).toContainText(stage);
    }
  });
});
