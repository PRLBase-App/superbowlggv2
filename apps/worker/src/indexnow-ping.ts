import { prisma } from "@sbgg/db";
import { indexNowKey, submitIndexNow } from "@sbgg/seo";

const BASE = "https://superbowl.gg";
let since = new Date(Date.now() - 15 * 60_000);

/** Collect public URLs whose content changed since the last cycle and notify IndexNow engines. */
export async function pingChangedUrls(now = new Date()): Promise<void> {
  if (!indexNowKey()) return;
  const [games, articles] = await Promise.all([
    prisma.game.findMany({
      where: { updatedAt: { gt: since }, status: { in: ["LIVE", "FINAL"] } },
      select: { id: true, week: true, seasonType: true, status: true, homeTeam: { select: { slug: true } }, awayTeam: { select: { slug: true } } },
      take: 200,
    }),
    prisma.article.findMany({ where: { status: "PUBLISHED", publishedAt: { gt: since, lte: now } }, select: { slug: true }, take: 100 }),
  ]);
  const urls: string[] = [];
  for (const game of games) {
    urls.push(`${BASE}/games/${game.id}`, `${BASE}/nfl/teams/${game.homeTeam.slug}`, `${BASE}/nfl/teams/${game.awayTeam.slug}`);
    if (game.seasonType === "REGULAR") urls.push(`${BASE}/nfl/week/${game.week}`);
  }
  if (games.length) urls.push(`${BASE}/nfl/scores`, `${BASE}/predict`, `${BASE}/`);
  if (games.some((game) => game.status === "FINAL")) urls.push(`${BASE}/nfl/standings`, `${BASE}/nfl/playoffs`);
  for (const article of articles) urls.push(`${BASE}/blog/${article.slug}`);
  since = now;
  if (!urls.length) return;
  try {
    const result = await submitIndexNow(urls);
    if (result.submitted || result.status) console.info("[indexnow]", result);
  } catch (error) {
    console.warn("[indexnow] submission failed; pages will be found by regular crawling", error instanceof Error ? error.message : error);
  }
}
