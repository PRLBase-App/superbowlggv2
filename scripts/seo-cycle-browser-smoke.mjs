import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const require = createRequire(resolve("apps/web/package.json"));
const { chromium } = require("playwright");
const browser = await chromium.launch({ headless: true });
const html = readFileSync("docs/seo/cycles/2026-09-26-article-preview.html", "utf8");
const rows = [];
try {
  for (const width of [320, 375, 768]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "networkidle" });
    const result = await page.evaluate(() => ({
      h1Count: document.querySelectorAll("h1").length,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      tableRows: document.querySelectorAll(".article-table-wrap tbody tr").length,
      officialWeekLinks: [...document.querySelectorAll("tbody a")].map((a) => a.getAttribute("href")),
      internalLinks: [...document.querySelectorAll(".article-copy a[href]")].map((a) => a.getAttribute("href")).filter((href) => href.startsWith("/")),
    }));
    rows.push({ width, ...result });
    if (result.h1Count !== 1 || result.horizontalOverflow || result.tableRows !== 10 ||
        result.officialWeekLinks.length !== 10 || !result.internalLinks.includes("/nfl/schedule")) {
      throw new Error("Draft component smoke failed: " + JSON.stringify(result));
    }
    if (width === 375) await page.screenshot({ path: "docs/seo/cycles/2026-09-26-mobile.png" });
    await page.close();
  }
} finally {
  await browser.close();
  writeFileSync("docs/seo/cycles/2026-09-26-browser-smoke.json", JSON.stringify({
    verifiedAt: new Date().toISOString(),
    scope: "Static unpublished ArticleContent preview with built CSS, not a DB-backed full-page E2E test",
    rows,
  }, null, 2) + "\n");
}
console.log(JSON.stringify({ passed: true, checks: rows.length }));
