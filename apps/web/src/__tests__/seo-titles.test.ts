import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildPageMetadata, fitDescription, fitTitle, stripBrandSuffix } from "@/lib/seo-titles";
import { editorialSeedArticles } from "../../../../packages/db/prisma/blog-seed";
import { expansionSeedArticles } from "../../../../packages/db/prisma/blog-seed-expansion";

function collectPageFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (["admin", "auth", "settings", "notifications", "wallet", "funds", "api"].includes(entry.name)) continue;
      results.push(...collectPageFiles(full));
    } else if (entry.name === "page.tsx") {
      results.push(full);
    }
  }
  return results;
}

describe("search snippet fitting", () => {
  it("drops the least important trailing parts until the title fits", () => {
    expect(fitTitle(["Commanders vs Vikings (Dec 27): Odds, Prediction", " & TV Channel", " · Vikings 61%"])).toBe("Commanders vs Vikings (Dec 27): Odds, Prediction & TV Channel");
    expect(fitTitle(["Chiefs vs Rams (Dec 3): Odds, Prediction", " & TV Channel", " · Chiefs 56%"])).toBe("Chiefs vs Rams (Dec 3): Odds, Prediction & TV Channel");
    expect(fitTitle(["Jets vs Bills (Dec 3): Odds", " · Bills 71%"])).toBe("Jets vs Bills (Dec 3): Odds · Bills 71%");
    expect(fitTitle(["A very long base title that alone is already longer than sixty-two characters", " extra"])).toBe("A very long base title that alone is already longer than sixty-two characters");
    expect(fitTitle(["Base", null, false, " tail"])).toBe("Base tail");
  });

  it("trims descriptions on a word boundary", () => {
    const text = `${"word ".repeat(40)}end`;
    const fitted = fitDescription(text);
    expect(fitted.length).toBeLessThanOrEqual(158);
    expect(fitted.endsWith("…")).toBe(true);
    expect(fitted).not.toMatch(/ …$/);
    expect(fitDescription("short")).toBe("short");
  });

  it("strips brand suffixes and builds synchronized OpenGraph and Twitter metadata", () => {
    expect(stripBrandSuffix("AFC vs NFC Schedule Formula | Superbowl.gg")).toBe("AFC vs NFC Schedule Formula");
    const meta = buildPageMetadata({
      title: ["Cowboys Standings & Record 2026 (5-7)", ": 14% Playoff Odds", ", 3rd in NFC East"],
      description: "Dallas Cowboys 2026 record, NFC East standings, playoff odds, schedule and roster.",
      canonical: "/nfl/teams/dallas-cowboys",
    });
    expect(meta.title).toBe("Cowboys Standings & Record 2026 (5-7): 14% Playoff Odds");
    expect((meta.title as string).length).toBeLessThanOrEqual(62);
    expect(meta.alternates?.canonical).toBe("/nfl/teams/dallas-cowboys");
    expect(meta.openGraph?.title).toBe(meta.title);
    expect(meta.openGraph?.description).toBe(meta.description);
    expect(meta.twitter?.title).toBe(meta.title);
    expect(meta.twitter?.description).toBe(meta.description);

    const standingsMeta = buildPageMetadata({
      title: ["NFL Standings 2026 (Dec 7): AFC, NFC", " & Playoff Odds"],
      description: "AFC & NFC standings.",
      canonical: "/nfl/standings",
    });
    expect(standingsMeta.title).toBe("NFL Standings 2026 (Dec 7): AFC, NFC & Playoff Odds");

    const widgetsMeta = buildPageMetadata({
      title: ["Free NFL Live Score & Odds Widgets", " for Websites (Embed)"],
      description: "Embed NFL live widgets.",
      canonical: "/widgets",
    });
    expect(widgetsMeta.title).toBe("Free NFL Live Score & Odds Widgets for Websites (Embed)");
  });
});

describe("site-wide SEO & CTR hygiene", () => {
  it("keeps all editorial seed guide titles under 62 chars and descriptions between 100 and 160 chars", () => {
    expect(editorialSeedArticles.length).toBeGreaterThanOrEqual(36);
    for (const article of [...editorialSeedArticles, ...expansionSeedArticles]) {
      expect(article.seoTitle, article.slug).not.toMatch(/superbowl\.gg/i);
      expect(article.seoTitle.length, `${article.slug}: ${article.seoTitle}`).toBeLessThanOrEqual(62);
      expect(article.seoDescription.length, `${article.slug} desc too short`).toBeGreaterThanOrEqual(100);
      expect(article.seoDescription.length, `${article.slug} desc too long`).toBeLessThanOrEqual(160);
    }
  });

  it("excludes robotic developer phrases from public page metadata", () => {
    const appDir = new URL("../app", import.meta.url).pathname;
    const files = collectPageFiles(appDir);
    expect(files.length).toBeGreaterThan(30);
    const forbidden = [
      "configured sportsbook data providers",
      "from available completed regular-season game records",
      "with source coverage explained",
      "from the configured sports provider",
      "season-specific provider observation",
    ];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      for (const phrase of forbidden) {
        expect(content.toLowerCase(), `${file} contains "${phrase}"`).not.toContain(phrase);
      }
    }
  });
});
