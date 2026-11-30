import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const [origin, output, ...paths] = process.argv.slice(2);
if (!["https://superbowl.gg", "https://hostagentics.com"].includes(origin) || !output || !paths.length) {
  throw new Error("Usage: owned production origin, output JSON, read-only page paths");
}
const require = createRequire(resolve("apps/web/package.json"));
const { chromium } = require("playwright");
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
// Do not send synthetic visits to analytics or perform any authenticated mutation.
await context.route("**/*", async (route) => {
  const request = route.request();
  const url = new URL(request.url());
  const analytics = /(?:analytics|collect|gtag|pixel|telemetry)/i.test(url.pathname);
  const owned = url.origin === origin && !analytics;
  const publicImage = request.resourceType() === "image" && url.protocol === "https:" &&
    ["nfl.com", "nflstatic.com", "espncdn.com"].some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  if (!["GET", "HEAD"].includes(request.method()) || (!owned && !publicImage)) return route.abort();
  return route.continue();
});
const rows = [];
try {
  for (const width of [320, 375, 768]) {
    const page = await context.newPage();
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      const accessedAt = new Date().toISOString();
      const liveResponse = path.startsWith("/games/") ? page.waitForResponse((response) => new URL(response.url()).pathname === `/api${path}/live` && response.request().method() === "GET", { timeout: 15_000 }) : null;
      const response = await page.goto(origin + path, { waitUntil: "domcontentloaded", timeout: 30_000 });
      await page.locator("h1").waitFor({ timeout: 10_000 });
      await page.evaluate(() => document.fonts.ready);
      if (path.startsWith("/nfl/players/")) {
        await page.waitForFunction(() =>
          [...document.querySelectorAll('img[alt$=" headshot"]')].some((img) => img.complete && img.naturalWidth > 0) ||
          Boolean(document.querySelector('[aria-label^="No headshot available"]')), null, { timeout: 15_000 });
      }
      let liveObservation = null;
      if (liveResponse) {
        await page.locator('[aria-label="Live game updates"]').waitFor({ timeout: 15_000 });
        const feedResponse = await liveResponse;
        const feed = await feedResponse.json();
        if (!feedResponse.ok() || typeof feed.status !== "string" || !Array.isArray(feed.updates)) throw new Error("Observed game feed is unavailable or malformed");
        const scoreAnnouncementExpected = feed.status === "LIVE" || feed.status === "FINAL";
        // Scheduled games have no observed running score to announce. Do not
        // turn a correct scheduled state into a false failed release check.
        if (scoreAnnouncementExpected) await page.locator('[aria-live="polite"][aria-atomic="true"]').waitFor({ timeout: 15_000 });
        liveObservation = { url: feedResponse.url(), status: feed.status, source: feed.source, freshness: feed.freshness, scoreAnnouncementExpected };
      }
      if (process.env.SBGG_EXPECT_MARKETS_GAME === path) await page.locator('[aria-label="External prediction markets"]').waitFor({ timeout: 15_000 });
      const result = await page.evaluate(() => ({
        h1Count: document.querySelectorAll("h1").length,
        viewportWidth: window.innerWidth,
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        jsonLdCount: document.querySelectorAll('script[type="application/ld+json"]').length,
        jsonLdValid: [...document.querySelectorAll('script[type="application/ld+json"]')].every((s) => {
          try { JSON.parse(s.textContent); return true; } catch { return false; }
        }),
        mainInternalLinks: [...document.querySelectorAll('main a[href^="/"], article a[href^="/"]')].map((a) => a.getAttribute("href")),
        tableRows: document.querySelectorAll(".article-table-wrap tbody tr").length,
        headshotLoaded: [...document.querySelectorAll('img[alt$=" headshot"]')].some((img) => img.complete && img.naturalWidth > 0),
        accessibleHeadshotFallback: Boolean(document.querySelector('[aria-label^="No headshot available"]')),
        profileFactLabels: [...document.querySelectorAll("dl dt")].map((node) => node.textContent),
        ambiguousProfileNote: document.body.textContent.includes("No replacement value has been inferred."),
        marketCards: [...document.querySelectorAll('[aria-label="External prediction markets"] .card')].map((card) => ({ text: card.textContent, destination: card.querySelector('a[target="_blank"]')?.getAttribute("href"), tradeButton: Boolean(card.querySelector("button")) })),
        gameSectionLinks: [...document.querySelectorAll('nav[aria-label="Game center sections"] a')]
          .map((a) => ({ label: a.textContent, href: a.getAttribute("href"), targetExists: Boolean(document.querySelector(a.getAttribute("href"))) })),
      }));
      const row = { url: origin + path, accessedAt, width, status: response?.status(), liveObservation, ...result };
      rows.push(row);
      if (row.status !== 200 || row.viewportWidth !== width || row.h1Count !== 1 || row.horizontalOverflow || !row.jsonLdValid ||
          !row.jsonLdCount || row.canonical !== origin + path) throw new Error("Browser check failed: " + JSON.stringify(row));
      if (path.endsWith("/2026-nfl-bye-week-schedule-team-calendar-guide") && row.tableRows !== 10) {
        throw new Error("Published calendar table is incomplete");
      }
      if (path.endsWith("/hermes-agent-cron-jobs-production") && !row.mainInternalLinks.includes("/blog/what-is-hermes-agent")) {
        throw new Error("Published article internal links are missing");
      }
      if (path.startsWith("/nfl/players/") && !row.headshotLoaded && !row.accessibleHeadshotFallback) {
        throw new Error("Neither an observed player image nor its neutral accessible fallback rendered");
      }
      if (path.endsWith("/nfl/players/mack-hollins-12") && !row.headshotLoaded) {
        throw new Error("The observed available API-Sports headshot is still not loading");
      }
      if (path.endsWith("/nfl/players/mack-hollins-12") &&
          (row.profileFactLabels.includes("Height") || row.profileFactLabels.includes("Roster status") || !row.ambiguousProfileNote)) {
        throw new Error("Ambiguous legacy profile measurements/status are still being presented as verified facts");
      }
      if (width === 375 && path.startsWith("/nfl/players/")) await page.screenshot({ path: output.replace(/\.json$/, "-player-375.png") });
      if (width === 375 && path.startsWith("/games/")) await page.screenshot({ path: output.replace(/\.json$/, "-game-375.png") });
      if (path.startsWith("/games/")) {
        if (process.env.SBGG_EXPECT_MARKETS_GAME === path && (row.marketCards.length !== 2 || row.marketCards.some((card) => !card.destination?.startsWith("https://polymarket.com/event/") || card.tradeButton))) {
          throw new Error("Expected two real indicative market outcomes with order buttons gated");
        }
        if (row.gameSectionLinks.length !== 6 || row.gameSectionLinks.some((link) => !link.targetExists)) {
          throw new Error("Game section navigation has missing targets");
        }
        for (const link of row.gameSectionLinks) {
          await page.locator(`nav[aria-label="Game center sections"] a[href="${link.href}"]`).click();
          if (new URL(page.url()).hash !== link.href) throw new Error("Game section navigation failed");
        }
      }
      if (width === 375 && path.startsWith("/blog/")) await page.screenshot({ path: output.replace(/\.json$/, "-375.png") });
    }
    await page.close();
  }
} finally {
  await context.close();
  await browser.close();
  writeFileSync(output, JSON.stringify({
    origin, verifiedAt: new Date().toISOString(), rows,
    scope: "Unauthenticated production layout/SEO reads; analytics and all mutations blocked; no wallet, checkout or real trading E2E",
  }, null, 2) + "\n");
}
console.log(JSON.stringify({ passed: true, checks: rows.length }));
