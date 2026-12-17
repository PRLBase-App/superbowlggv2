import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { editorialSeedArticles } from "../../../../packages/db/prisma/blog-seed";
import { dailySeedArticlesPart1 } from "../../../../packages/db/prisma/blog-seed-daily-2026-12-part1";
import { dailySeedArticlesPart2 } from "../../../../packages/db/prisma/blog-seed-daily-2026-12-part2";
import { dailySeedArticlesPart3 } from "../../../../packages/db/prisma/blog-seed-daily-2026-12-part3";
import { articleInputSchema } from "@/lib/article-validation";
import { articleFaq, articleKeyTakeaways, articleWordCount } from "@/lib/articles";

const daily = [...dailySeedArticlesPart1, ...dailySeedArticlesPart2, ...dailySeedArticlesPart3];
const appDir = new URL("../app/", import.meta.url);
const existingSlugs = new Set(editorialSeedArticles.filter((article) => !daily.includes(article)).map((article) => article.slug));

/** Internal links must point at a real page: a static route under src/app, or an article in this library. */
function internalLinkResolves(href: string): boolean {
  const path = href.split(/[?#]/)[0]!.replace(/\/$/, "") || "/";
  if (path === "/") return true;
  const segments = path.split("/").filter(Boolean);
  if (segments[0] === "blog" && segments.length === 2) {
    return existingSlugs.has(segments[1]!) || daily.some((article) => article.slug === segments[1]);
  }
  return existsSync(new URL(`${segments.join("/")}/page.tsx`, appDir));
}

describe("daily article schedule", () => {
  it("publishes exactly one article per day from 19 Dec 2026 to 17 Jan 2027", () => {
    expect(daily.length).toBe(30);
    const dates = daily.map((article) => article.publishedAt?.slice(0, 10));
    expect(new Set(dates).size).toBe(30);
    const expected = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(Date.UTC(2026, 11, 19 + index, 12));
      return date.toISOString().slice(0, 10);
    });
    expect(dates).toEqual(expected);
  });

  it("publishes at 12:00 UTC and has unique, non-overlapping slugs", () => {
    for (const article of daily) expect(article.publishedAt, article.slug).toMatch(/T12:00:00\.000Z$/);
    expect(new Set(daily.map((article) => article.slug)).size).toBe(daily.length);
    for (const article of daily) expect(existingSlugs.has(article.slug), article.slug).toBe(false);
  });
});

describe("daily article structure", () => {
  for (const article of daily) {
    it(`${article.slug} follows the answer-first structure`, () => {
      expect(articleWordCount(article.body), article.slug).toBeGreaterThanOrEqual(700);
      expect(articleKeyTakeaways(article.body).length, `${article.slug} takeaways`).toBeGreaterThanOrEqual(3);
      expect(articleFaq(article.body).length, `${article.slug} faq`).toBeGreaterThanOrEqual(3);
      expect(article.sourceLinks.length, article.slug).toBeGreaterThanOrEqual(2);
      expect(article.body, article.slug).not.toContain("[[E:");
      expect(article.body.toLowerCase(), article.slug).not.toContain("lorem ipsum");
    });

    it(`${article.slug} validates against the publishing schema`, () => {
      const parsed = articleInputSchema.safeParse({
        authorId: "editorial-author",
        title: article.title,
        slug: article.slug,
        excerpt: article.excerpt,
        body: article.body,
        category: article.category,
        tags: article.tags,
        status: "PUBLISHED",
        featured: article.featured,
        heroImageUrl: "",
        heroImageAlt: "",
        seoTitle: article.seoTitle,
        seoDescription: article.seoDescription,
        sourceLinks: article.sourceLinks,
      });
      expect(parsed.success, parsed.success ? "" : parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")).toBe(true);
    });

    it(`${article.slug} links only to pages that exist`, () => {
      const hrefs = [...article.body.matchAll(/\]\((\/[^)\s]*)\)/g)].map((match) => match[1]!);
      expect(hrefs.length, `${article.slug} has no internal links`).toBeGreaterThanOrEqual(3);
      for (const href of hrefs) expect(internalLinkResolves(href), `${article.slug}: ${href}`).toBe(true);
    });
  }
});
