import { expect, test } from "playwright/test";
import fs from "node:fs";
import path from "node:path";

const viewports = [
  ["mobile-320x568", 320, 568], ["mobile-360x800", 360, 800],
  ["mobile-375x667", 375, 667], ["mobile-390x844", 390, 844],
  ["mobile-430x932", 430, 932], ["landscape-844x390", 844, 390],
  ["tablet-768x1024", 768, 1024], ["tablet-1024x768", 1024, 768],
  ["desktop-1366x768", 1366, 768], ["desktop-1440x900", 1440, 900],
  ["desktop-1920x1080", 1920, 1080],
] as const;
const crossBrowser = new Set(["mobile-360x800", "mobile-390x844", "tablet-768x1024", "desktop-1440x900"]);

async function stabilize(page: import("playwright/test").Page) {
  await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" });
  await page.evaluate(() => document.fonts.ready);
}

async function expectNoPageOverflow(page: import("playwright/test").Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

for (const [label, width, height] of viewports) {
  test(`Superbowl landing ${label}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "visual-chromium" && !crossBrowser.has(label));
    await page.setViewportSize({ width, height });
    const response = await page.goto("/how-it-works", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBeLessThan(400);
    await stabilize(page);
    await expect(page.getByRole("heading", { name: "How Superbowl.gg works" })).toBeVisible();
    await expectNoPageOverflow(page);
    const artifactDir = process.env.HERMES_VISUAL_ARTIFACT_DIR;
    if (!artifactDir) throw new Error("HERMES_VISUAL_ARTIFACT_DIR is required");
    fs.mkdirSync(artifactDir, { recursive: true });
    await page.screenshot({ path: path.join(artifactDir, `${testInfo.project.name}-${label}.png`), fullPage: true, animations: "disabled" });
  });

  test(`Standings ${label}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "visual-chromium" && !crossBrowser.has(label));
    await page.setViewportSize({ width, height });
    const response = await page.goto("/nfl/standings", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBeLessThan(400);
    await stabilize(page);
    await expect(page.getByRole("heading", { name: /NFL.*Standings/i }).first()).toBeVisible();
    await expectNoPageOverflow(page);
    const tables = page.getByRole("region", { name: "Scrollable standings table" });
    if (await tables.count()) {
      const first = tables.first();
      await expect(first).toBeVisible();
      if (width <= 430) {
        const dimensions = await first.evaluate((node) => ({ client: node.clientWidth, scroll: node.scrollWidth }));
        expect(dimensions.scroll).toBeGreaterThan(dimensions.client);
        await first.evaluate((node) => { node.scrollLeft = Math.max(1, node.scrollWidth - node.clientWidth); });
        expect(await first.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
      }
    }
    const artifactDir = process.env.HERMES_VISUAL_ARTIFACT_DIR!;
    fs.mkdirSync(artifactDir, { recursive: true });
    await page.screenshot({ path: path.join(artifactDir, `${testInfo.project.name}-standings-${label}.png`), fullPage: true, animations: "disabled" });
  });
}

for (const [label, width, height] of [["mobile-390x844", 390, 844], ["desktop-1440x900", 1440, 900]] as const) {
  test(`Team and player data pages ${label}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "visual-chromium");
    await page.setViewportSize({ width, height });
    let response = await page.goto("/nfl/teams/cleveland-browns", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBeLessThan(400);
    await stabilize(page);
    await expect(page.locator("[data-team-record]").or(page.getByText("Current-season standings are not available yet."))).toBeVisible();
    await expectNoPageOverflow(page);

    response = await page.goto("/nfl/players", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBeLessThan(400);
    await stabilize(page);
    await expect(page.getByRole("heading", { name: "NFL Players" })).toBeVisible();
    await expectNoPageOverflow(page);
    const firstProfile = page.locator('a[href^="/nfl/players/"]').first();
    if (await firstProfile.count()) {
      response = await page.goto(await firstProfile.getAttribute("href") ?? "/nfl/players", { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBeLessThan(400);
      await stabilize(page);
      await expectNoPageOverflow(page);
      await expect(page.getByText(/A dash means a value is unavailable/)).toBeVisible();
    }
  });
}

for (const [label, width, height] of [["mobile-320x568", 320, 568], ["mobile-375x667", 375, 667], ["tablet-768x1024", 768, 1024]] as const) {
  test(`Game center live navigation ${label}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "visual-chromium");
    await page.setViewportSize({ width, height });
    const schedule = await page.goto("/nfl/schedule", { waitUntil: "domcontentloaded" });
    expect(schedule?.status()).toBeLessThan(400);
    const gameHref = await page.locator('a[href^="/games/"]').first().getAttribute("href");
    expect(gameHref).toMatch(/^\/games\/[a-z0-9]+$/);
    const response = await page.goto(gameHref!, { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    await stabilize(page);
    const tabs = page.getByRole("navigation", { name: "Game center sections" });
    for (const name of ["Live", "Plays", "Stats", "Players", "Markets", "Analysis"]) await expect(tabs.getByRole("link", { name })).toBeVisible();
    await expect(page.getByRole("region", { name: "Live game updates" })).toBeVisible();
    await expectNoPageOverflow(page);
    const live = await page.request.get(`/api${gameHref}/live`);
    expect(live.status()).toBe(200);
    const snapshot = await live.json() as { freshness?: string; updates?: unknown[]; source?: string };
    expect(snapshot.freshness).toBeTruthy();
    expect(Array.isArray(snapshot.updates)).toBe(true);
    expect(snapshot.source).toBeTruthy();
  });
}

test("Comparison article has sources, disclosure and canonical metadata", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "visual-chromium");
  const response = await page.goto("/blog/polymarket-vs-kalshi-vs-draftkings-nfl", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Polymarket vs Kalshi vs DraftKings for NFL Betting: Markets, Fees, Wallets & Availability" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sources and further reading" })).toBeVisible();
  await expect(page.getByText("Affiliate disclosure:", { exact: false })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://superbowl.gg/blog/polymarket-vs-kalshi-vs-draftkings-nfl");
});

test("Player headshots and missing-image fallback use observed data", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "visual-chromium");
  const withImage = process.env.HERMES_E2E_HEADSHOT_SLUG;
  const withoutImage = process.env.HERMES_E2E_NO_HEADSHOT_SLUG;
  test.skip(!withImage || !withoutImage, "Provide player slugs from the test database");
  await page.goto(`/nfl/players/${withImage}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("img", { name: /headshot$/ })).toBeVisible();
  await page.goto(`/nfl/players/${withoutImage}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("img", { name: /^No headshot available for / })).toBeVisible();
});

test("Published analysis links back to its canonical game", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "visual-chromium");
  const articleSlug = process.env.HERMES_E2E_LINKED_ARTICLE_SLUG;
  const gameId = process.env.HERMES_E2E_LINKED_GAME_ID;
  test.skip(!articleSlug || !gameId, "Provide a published ArticleGame pair");
  const gamePath = `/games/${gameId}`;
  await page.goto(gamePath, { waitUntil: "domcontentloaded" });
  await expect(page.locator(`a[href="/blog/${articleSlug}"]`).first()).toBeVisible();
  await page.goto(`/blog/${articleSlug}`, { waitUntil: "domcontentloaded" });
  await expect(page.locator(`a[href="${gamePath}"]`).first()).toBeVisible();
  const structuredData = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(structuredData.some((value) => value.includes(`https://superbowl.gg${gamePath}`))).toBe(true);
});

test("Postgame play-by-play drains every live API cursor page", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "visual-chromium");
  const gameId = process.env.HERMES_E2E_PBP_GAME_ID;
  test.skip(!gameId, "Provide a final game with more than 100 verified plays");
  const response = await page.goto(`/games/${gameId}`, { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect.poll(() => page.locator("#plays li").count(), { timeout: 15_000 }).toBeGreaterThan(100);
  await expect(page.getByText("Full play by play appears after nflverse", { exact: false })).toHaveCount(0);
});
