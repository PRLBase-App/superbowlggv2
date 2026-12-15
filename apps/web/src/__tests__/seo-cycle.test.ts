import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { hasRemoteMatch } from "next/dist/shared/lib/match-remote-pattern";
import { nflWeekLinks, parseNflWeek } from "../lib/nfl-week";
import { SEED_KEYWORDS } from "../../../../packages/seo/src/keywords";
import { editorialSeedArticles } from "../../../../packages/db/prisma/blog-seed";
import { generateMetadata as weekMetadata } from "../app/nfl/week/[week]/page";
import { generateMetadata as predictionsMetadata } from "../app/nfl/week/[week]/predictions/page";

vi.mock("@/i18n/server", async () => {
  const { makeI18n } = await import("@/i18n/translate");
  return { getI18n: async () => makeI18n("en"), getLocale: async () => "en" };
});

// Metadata requires no provider/DB access; fail the test if it accidentally does.
vi.mock("../lib/data", () => ({
  getGames: vi.fn(() => { throw new Error("Metadata must not query data"); }),
  getSeason: vi.fn(() => { throw new Error("Metadata must not query data"); }),
  getPredictionFeed: vi.fn(() => { throw new Error("Metadata must not query data"); }),
}));

describe("September 26 SEO cycle regressions", () => {
  it("allows the observed headshot provider without opening arbitrary image hosts or paths", async () => {
    const { default: config } = await import(new URL("../../next.config.mjs", import.meta.url).href);
    expect(hasRemoteMatch([], config.images.remotePatterns, new URL("https://media.api-sports.io/american-football/players/12.png"))).toBe(true);
    for (const url of [
      "http://media.api-sports.io/american-football/players/12.png",
      "https://media.api-sports.io.evil.example/american-football/players/12.png",
      "https://media.api-sports.io/private/12.png",
      "https://media.api-sports.io:8443/american-football/players/12.png",
      "https://media.api-sports.io/american-football/players/12.png?redirect=private",
    ]) expect(hasRemoteMatch([], config.images.remotePatterns, new URL(url))).toBe(false);
  });
  it("gives the canonical game center one visible matchup heading", () => {
    const page = readFileSync(new URL("../app/games/[gameId]/page.tsx", import.meta.url), "utf8");
    expect(page.match(/<h1\b/g)).toHaveLength(1);
    expect(page).toMatch(/<h1[^>]*>\s*\{t\("gm\.pageTitle", \{ away: game\.awayTeam\.name, home: game\.homeTeam\.name \}\)\}\s*<\/h1>/);
  });
  it("renders normalized canonical metadata for week and predictions owners", async () => {
    const params = Promise.resolve({ week: "04" });
    expect((await weekMetadata({ params })).alternates?.canonical).toBe("/nfl/week/4");
    expect((await predictionsMetadata({ params })).alternates?.canonical).toBe("/nfl/week/4/predictions");
    await expect(predictionsMetadata({ params: Promise.resolve({ week: "19" }) })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });
  it("bounds regular-season weeks and normalizes leading zero aliases", () => {
    expect(parseNflWeek("04")).toBe(4);
    expect(parseNflWeek("18")).toBe(18);
    for (const invalid of ["0", "19", "-1", "1.5", "1e1", "foo", "", " 4"]) {
      expect(parseNflWeek(invalid), invalid).toBeNull();
    }
  });

  it("uses canonical week links without week zero or nineteen", () => {
    expect(nflWeekLinks(1).map((link) => link.href)).not.toContain("/nfl/week/0");
    expect(nflWeekLinks(18).map((link) => link.href)).not.toContain("/nfl/week/19");
    expect(nflWeekLinks(4).map((link) => link.href)).toEqual([
      "/nfl/week/3", "/nfl/week/4/predictions", "/nfl/odds", "/nfl/schedule", "/nfl/week/5",
    ]);
  });

  it("keeps researched intent owners off redirect aliases", () => {
    const expected = {
      "nfl picks": "/nfl/predictions",
      "nfl playoff picture": "/nfl/playoffs",
      "nfl prediction leaderboard": "/leaderboard/all-time",
      "nfl week 1 schedule": "/nfl/week/1",
      "nfl week 1 odds": "/nfl/week/1",
      "nfl schedule this week": "/nfl/schedule",
      "[team] vs [team] prediction": "/games/[gameId]",
    };
    for (const [keyword, targetUrl] of Object.entries(expected)) {
      expect(SEED_KEYWORDS.find((seed) => seed.keyword === keyword)?.targetUrl).toBe(targetUrl);
    }
  });

  it("adds one dated, directly sourced bye calendar without medical or betting claims", () => {
    const articles = editorialSeedArticles.filter((article) =>
      article.slug === "2026-nfl-bye-week-schedule-team-calendar-guide");
    expect(articles).toHaveLength(1);
    const article = articles[0]!;
    expect(article.publishedAt).toBeNull(); // First publication is assigned by the seed, not backdated to drafting.
    expect(editorialSeedArticles.filter((entry) => entry.slug !== article.slug)
      .every((entry) => typeof entry.publishedAt === "string")).toBe(true);
    expect(article.sourceLinks).toHaveLength(10);
    expect(article.body).toContain("Facts last checked: 2026-10-03");
    expect(article.body).toContain("240 − 168");
    expect(article.body).not.toContain("medical treatments");
    expect(article.body).not.toContain("Injured Reserve");
    const teams = article.body.split("\n")
      .filter((line) => line.startsWith("| [Week "))
      .flatMap((line) => (line.split("|")[2] ?? "").trim().split(",").map((team) => team.trim()))
      .filter((team) => team !== "None");
    expect(teams).toHaveLength(32);
    expect(new Set(teams).size).toBe(32);
    for (let week = 5; week <= 14; week += 1) {
      expect(article.sourceLinks.some((source) =>
        source.url === "https://www.nfl.com/schedules/2026/by-week/week-" + week)).toBe(true);
    }
  });
});
