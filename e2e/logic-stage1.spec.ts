import type { Page } from "@playwright/test";
import { expect, test } from "./support/game";

/** Presses the real button `n` times in one go (a human would do the same with the Space key). */
async function pressTimes(page: Page, n: number): Promise<void> {
  await page.getByTestId("press").evaluate((el, count) => {
    for (let i = 0; i < count; i++) {
      if (el instanceof HTMLElement) {
        el.click();
      }
    }
  }, n);
}

test.describe("stage 1: the desk", () => {
  test("pressing ten times makes ten staples from the strip", async ({ game, page }) => {
    await game.gotoStocked();
    await pressTimes(page, 10);
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "110");
    await expect(page.getByTestId("strip-count")).toHaveAttribute("data-value", "990");
  });

  test("a maximum price stops orders; a sensible price brings them", async ({ game, page }) => {
    await game.goto();
    await game.fastForward(0);
    await game.openPanel("orders");
    const priceInput = page.getByTestId("price-input");
    await priceInput.fill("999");
    await priceInput.blur();
    await game.fastForward(20);
    await expect(page.getByTestId("orders-empty")).toBeVisible();
    await expect(page.getByTestId("log")).toContainText(
      /Pricing exceeds market tolerance|beyond market tolerance|declined|bear|staring at the price tag|too rich/,
    );

    await priceInput.fill("0.05");
    await priceInput.blur();
    // ORDER_INTERVAL_BASE is 8 s, so an order must appear within 16 s.
    await game.fastForward(16);
    await expect(page.locator('[data-testid^="order-row-"]').first()).toBeVisible();
  });

  test("filling an order pays qty x price and adds reputation", async ({ game, page }) => {
    await game.importSave("desk");
    const price = 0.0687;
    const rep0 = await game.value("reputation");
    const credits0 = await game.value("topbar-credits");

    // Order 4 is an office order for 168 staples. Make them by pressing, then fill it.
    await pressTimes(page, 170);
    await game.openPanel("orders");
    const row = page.getByTestId("order-row-4");
    await expect(row).toBeVisible();
    const fill = page.getByTestId("fill-4");
    await expect(fill).toBeEnabled();
    await fill.click();
    await expect(row).toBeHidden();

    await game.openPanel("desk");
    await expect.poll(() => game.value("topbar-credits")).toBeCloseTo(credits0 + 168 * price, 2);
    await expect.poll(() => game.value("reputation")).toBeCloseTo(rep0 + 2, 1);
  });

  test("an unfilled order expires and costs reputation", async ({ game, page }) => {
    await game.importSave("desk-order-expiring");
    await expect.poll(() => game.value("reputation"), { timeout: 15_000 }).toBeLessThan(10);
    expect(await game.value("reputation")).toBe(9);
    await game.openPanel("orders");
    await expect(page.getByTestId("orders-empty")).toBeVisible();
    await expect(page.locator('[data-testid^="order-row-"]')).toHaveCount(0);
  });

  test("the first credits unlock the bench press, which then makes staples unprompted", async ({ game, page }) => {
    await game.goto();
    await game.openPanel("automation");
    await expect(page.getByTestId("buy-bench")).toBeDisabled();

    // Price at the top of the office range, so any order of 75 staples or more pays the 6 credits a bench costs.
    await game.openPanel("orders");
    const priceInput = page.getByTestId("price-input");
    await priceInput.fill("0.08");
    await priceInput.blur();
    await game.openPanel("desk");
    await pressTimes(page, 240);
    await game.openPanel("orders");

    // Fill whichever order arrives until the credits are enough.
    await game.fastForward(0);
    for (let round = 0; round < 12; round += 1) {
      const fillable = page.locator('[data-testid^="fill-"]:enabled').first();
      if ((await fillable.count()) > 0) {
        await fillable.click();
      }
      await game.openPanel("desk");
      if ((await game.value("topbar-credits")) >= 6) {
        break;
      }
      await pressTimes(page, 240);
      await game.openPanel("orders");
      await game.fastForward(8);
    }
    expect(await game.value("topbar-credits")).toBeGreaterThanOrEqual(6);

    await game.openPanel("automation");
    const bench = page.getByTestId("buy-bench");
    await expect(bench).toBeEnabled();
    await bench.click();
    await expect(page.getByTestId("press-bench")).toContainText("1 owned");

    await game.openPanel("desk");
    const before = await game.value("staples-count");
    await game.fastForward(5);
    await expect.poll(() => game.value("staples-count")).toBeGreaterThan(before);
  });

  test("reputation 99 plus one order does not open stage 2; buying the AI Agent does", async ({ game, page }) => {
    await game.importEdited("desk-rep99", { res: { credits: 500 } });
    expect(await game.stage()).toBe(1);
    if (!game.isMobile) {
      await expect(page.getByTestId("sidebar-cognition")).toHaveAttribute("aria-disabled", "true");
    }
    await game.openPanel("orders");
    const fillable = page.locator('[data-testid^="fill-"]:enabled').first();
    await expect(fillable).toBeVisible();
    await fillable.click();

    // Reputation alone no longer moves the phase.
    await game.openPanel("desk");
    await expect(page.getByTestId("buy-ai-agent")).toBeVisible();
    expect(await game.stage()).toBe(1);

    await page.getByTestId("buy-ai-agent").click();
    await expect(page.getByTestId("stage-unlock")).toBeVisible();
    await game.dismissStageCard();
    await expect(page.getByTestId("app-root")).toHaveAttribute("data-stage", "2");
    await game.openPanel("cognition");
    await expect(page.getByTestId("cycles-meter")).toBeVisible();
  });
});

test.describe("shell: badges, top bar and log", () => {
  test("badge-orders counts fillable orders and hides when none can be filled", async ({ game, page }) => {
    await game.importSave("desk-rep99");
    const badge = page.locator('[data-testid="badge-orders"]:visible');
    await expect(badge).toHaveText(/\(\d+\)/);
    await game.importEdited("desk-rep99", { res: { staples: 0 } });
    await expect(badge).toHaveCount(0);
  });

  test("badge-market appears when strip is about to run out", async ({ game, page }) => {
    await game.importEdited("desk", { res: { strip: 25 } });
    await game.fastForward(3);
    await page.getByTestId("press").evaluate((el) => {
      for (let i = 0; i < 20; i++) {
        if (el instanceof HTMLElement) {
          el.click();
        }
      }
    });
    await game.fastForward(3);
    await expect(page.locator('[data-testid="badge-market"]:visible')).toHaveText("(1)");
  });

  test("the top bar shows the same credits as the desk after filling an order", async ({ game, page }) => {
    await game.importSave("desk-rep99");
    await game.openPanel("orders");
    await page.locator('[data-testid^="fill-"]:enabled').first().click();
    await game.openPanel("desk");
    const credits = await game.value("topbar-credits");
    expect(credits).toBeGreaterThan(0);
    await expect(page.getByTestId("topbar-credits")).toContainText(/\d.*Cr/);
    await expect(page.getByTestId("topbar-steel")).toContainText(/\d.*STEEL/);
    await expect(page.getByTestId("topbar-staples")).toContainText(/\d.*STAPLES/);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(page.viewportSize()?.width ?? 360);
  });

  test("the log is visible on the Desk, Market and Orders", async ({ game, page }) => {
    await game.goto();
    for (const id of ["desk", "market", "orders"] as const) {
      await game.openPanel(id);
      await expect(page.getByTestId("log")).toBeVisible();
    }
  });
});
