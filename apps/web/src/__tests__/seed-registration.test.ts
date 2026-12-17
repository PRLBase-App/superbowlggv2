import { describe, expect, it } from "vitest";
import { editorialSeedArticles } from "../../../../packages/db/prisma/blog-seed";
import { dailySeedArticlesPart1 } from "../../../../packages/db/prisma/blog-seed-daily-2026-12-part1";
import { dailySeedArticlesPart2 } from "../../../../packages/db/prisma/blog-seed-daily-2026-12-part2";
import { dailySeedArticlesPart3 } from "../../../../packages/db/prisma/blog-seed-daily-2026-12-part3";
import { featureSeedArticles } from "../../../../packages/db/prisma/blog-seed-features-2026-12";

/** Every article file must actually be in the seed list, otherwise it never reaches the database. */
describe("seed registration", () => {
  const slugs = new Set(editorialSeedArticles.map((article) => article.slug));
  it("includes all 30 daily articles", () => {
    for (const article of [...dailySeedArticlesPart1, ...dailySeedArticlesPart2, ...dailySeedArticlesPart3]) expect(slugs.has(article.slug), article.slug).toBe(true);
  });
  it("includes the feature launch articles", () => {
    for (const article of featureSeedArticles) expect(slugs.has(article.slug), article.slug).toBe(true);
  });
});
