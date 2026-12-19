import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildPageMetadata, fitDescription, fitTitle, stripBrandSuffix } from "@/lib/seo-titles";
import { editorialSeedArticles } from "../../../../packages/db/prisma/blog-seed";
import { expansionSeedArticles } from "../../../../packages/db/prisma/blog-seed-expansion";
import { LOCALES } from "@/i18n/config";
import { MESSAGES, type MessageKey } from "@/i18n/messages";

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

function renderTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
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
      title: renderTemplate(MESSAGES.en["standings.metaTitle"], { year: "2026" }),
      description: "AFC & NFC standings.",
      canonical: "/nfl/standings",
    });
    expect(standingsMeta.title).toBe("NFL Standings 2026: AFC/NFC Divisions & Playoff Odds");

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

  it("keeps high-intent keywords in home, standings and Super Bowl odds titles in every locale", () => {
    const rendered: Record<string, string[]> = {};

    for (const locale of LOCALES) {
      const messages = MESSAGES[locale];
      const raw = [
        messages["home.metaTitle"] + messages["home.metaTitleSuffix"],
        renderTemplate(messages["standings.metaTitle"], { year: "2026" }),
        messages["sbOdds.metaTitle"],
      ];
      const titles = [
        buildPageMetadata({ title: [messages["home.metaTitle"], messages["home.metaTitleSuffix"]], description: "NFL" }).title,
        buildPageMetadata({ title: raw[1], description: "NFL" }).title,
        buildPageMetadata({ title: raw[2], description: "NFL" }).title,
      ] as string[];
      rendered[locale] = titles;
      for (let index = 0; index < raw.length; index += 1) {
        expect(raw[index]!.length, `${locale}: ${raw[index]}`).toBeLessThanOrEqual(62);
        expect(titles[index], `${locale}: title was trimmed: ${raw[index]}`).toBe(raw[index]);
      }
      expect(titles[0]).toContain("LXI");
      expect(titles[1]).toContain("2026");
      expect(titles[1]).toMatch(/AFC.*NFC|NFC.*AFC/);
      expect(titles[2]).toContain("2027");
      expect(titles[2]).not.toMatch(/spread/i);
    }

    expect(rendered.en).toEqual([
      "Super Bowl LXI Odds & Lines | NFL Picks, Scores, Standings",
      "NFL Standings 2026: AFC/NFC Divisions & Playoff Odds",
      "Super Bowl LXI 2027 Odds: Favorites, Futures & Probabilities",
    ]);
  });

  it("does not trim localized hub, playoff, team, draft or Super Bowl titles", () => {
    const days = { en: "Dec 19", de: "19. Dez.", es: "19 dic", fr: "19 déc.", pt: "19 de dez." } as const;
    const weeks = { en: " (Week 18)", de: " (Woche 18)", es: " (Semana 18)", fr: " (semaine 18)", pt: " (Semana 18)" } as const;
    const cases: Array<{ keys: [MessageKey, MessageKey | null]; vars?: Record<string, string>; required?: string[] }> = [
      { keys: ["nflHub.metaTitle", "nflHub.metaTitleSuffix"] },
      { keys: ["teamsIdx.metaTitle", "teamsIdx.metaTitleSuffix"], required: ["32"] },
      { keys: ["playoffs.metaTitle", "playoffs.metaTitleSuffix"], required: ["2026", "1–7"] },
      { keys: ["sbSq.metaTitle", "sbSq.metaTitleSuffix"], required: ["LXI", "10×10"] },
      { keys: ["sbHist.metaTitle", "sbHist.metaTitleSuffix"], required: ["MVP", "1967"] },
      { keys: ["sbWin.metaTitle", "sbWin.metaTitleSuffix"], required: ["1967–2026"] },
      { keys: ["plus.metaTitle", null] },
      { keys: ["eliminated.metaTitle", "eliminated.metaTitleSuffix"], required: ["18"] },
      { keys: ["draft.metaTitle", "draft.metaTitleSuffix"], vars: { year: "2027" }, required: ["2027", "Top 3"] },
    ];

    for (const locale of LOCALES) {
      const messages = MESSAGES[locale];
      for (const testCase of cases) {
        const vars = { year: "2026", count: "3", day: days[locale], week: weeks[locale], ...testCase.vars };
        const parts = testCase.keys.flatMap((key) => key ? [renderTemplate(messages[key], vars)] : []);
        const raw = parts.join("");
        const emitted = buildPageMetadata({ title: parts, description: "NFL" }).title;
        const label = `${locale} ${testCase.keys[0]}: ${raw}`;
        expect(raw.length, label).toBeLessThanOrEqual(62);
        expect(emitted, `${label} was trimmed`).toBe(raw);
        for (const token of testCase.required ?? []) expect(raw, `${label} lost ${token}`).toContain(token);
      }
    }
  });
});
