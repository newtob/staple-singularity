import { CREDITS_URL } from "../src/ui/about";
import { IMAGES } from "../src/ui/assets/images";
import { REVALIDATE_CACHE_CONTROL, SECURITY } from "../src/ui/security-headers";
import type { PanelName } from "./support/game";
import { expect, test } from "./support/game";

// Runs only against a deployment (E2E_BASE_URL starting with https://). Locally the whole file is skipped.
const isDeployed = process.env["E2E_BASE_URL"]?.startsWith("https://") === true;
test.skip(!isDeployed, "deployed.spec.ts runs only against an https E2E_BASE_URL");

const SMOKE_SECONDS = 30;
const ALL_PANELS: readonly PanelName[] = [
  "desk",
  "market",
  "orders",
  "automation",
  "compute",
  "forecast",
  "board",
  "research",
  "supply",
  "belt",
  "power",
  "cosmos",
];

test.describe("deployed site", () => {
  test("the page carries exactly the security headers and revalidates", async ({ request }) => {
    const response = await request.get("/");
    expect(response.status()).toBe(200);
    const headers = response.headers();
    for (const { key, value } of SECURITY) {
      expect(headers[key.toLowerCase()], key).toBe(value);
    }
    expect(headers["cache-control"]).toContain("must-revalidate");
    expect(headers["cache-control"]).toBe(REVALIDATE_CACHE_CONTROL);
  });

  test("the site is served over HTTPS with HSTS", async ({ request, baseURL }) => {
    expect(baseURL?.startsWith("https://")).toBe(true);
    // One slow connect should not fail the check, so a timed-out request is retried once.
    const get = (): ReturnType<typeof request.get> => request.get("/", { timeout: 20_000 });
    const response = await get().catch(get);
    expect(response.headers()["strict-transport-security"]).toMatch(/max-age=\d+/);
  });

  test("every hashed asset is cached as immutable", async ({ game, page }) => {
    const assets: { readonly url: string; readonly cacheControl: string | undefined }[] = [];
    page.on("response", (response) => {
      if (new URL(response.url()).pathname.startsWith("/assets/")) {
        assets.push({ url: response.url(), cacheControl: response.headers()["cache-control"] });
      }
    });
    await game.goto();
    await page.waitForLoadState("networkidle");
    expect(assets.length).toBeGreaterThan(0);
    for (const asset of assets) {
      expect(asset.cacheControl, asset.url).toContain("immutable");
    }
  });

  test("an unknown path is a 404", async ({ request }) => {
    const response = await request.get("/does-not-exist");
    expect(response.status()).toBe(404);
  });

  test("every image is served as webp", async ({ request }) => {
    const urls: readonly string[] = Object.values(IMAGES);
    for (const url of urls) {
      const response = await request.get(url);
      expect(response.status(), url).toBe(200);
      expect(response.headers()["content-type"], url).toContain("image/webp");
    }
    test.info().annotations.push({ type: "images checked", description: String(urls.length) });
  });

  test("the About dialog credits the genre at the right address", async ({ game, page }) => {
    await game.goto();
    await page.getByTestId("menu").click();
    await page.getByTestId("about-open").click();
    await expect(page.getByTestId("about-credit-link")).toHaveAttribute("href", CREDITS_URL);
  });

  test("a 30 second smoke run raises no errors and no CSP violations", async ({ game, page }) => {
    test.setTimeout(120_000);
    // The shared `page` fixture fails the test on any console error or securitypolicyviolation event.
    await game.goto();
    for (let i = 0; i < 5; i += 1) {
      await page.getByTestId("press").click();
    }
    await expect(page.getByTestId("staples-count")).toHaveAttribute("data-value", "5");

    // Press and buy on the belt, then walk every panel once the later stages are open.
    await game.importSave("belt");
    await game.openPanel("belt");
    await page.getByTestId("build-collector-1").click();
    await expect(page.getByTestId("count-collector")).toContainText("3");
    for (const id of ALL_PANELS.filter((panel) => panel !== "cosmos")) {
      await game.openPanel(id);
    }
    await game.importSave("beyond");
    for (const id of ALL_PANELS) {
      await game.openPanel(id);
    }
    // Let the game run for the rest of the half minute.
    await game.waitForTicks(SMOKE_SECONDS * 10 - 30);
    await expect(page.getByTestId("app-root")).toBeVisible();
  });
});
