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
