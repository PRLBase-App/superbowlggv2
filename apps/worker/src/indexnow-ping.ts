import { prisma } from "@sbgg/db";
import { indexNowKey, submitIndexNow } from "@sbgg/seo";

const BASE = "https://superbowl.gg";
const LOCALE_PREFIXES = ["es", "pt", "fr", "de"] as const;
/** Paths with es/pt/fr/de editions (subset of apps/web LOCALIZED_ROUTES that changes after games). */
const LOCALIZED = [/^\/$/, /^\/games\/[a-z0-9]+$/, /^\/nfl\/teams\/[a-z0-9-]+$/, /^\/nfl\/(standings|scores|schedule|playoffs)$/, /^\/nfl\/playoffs\/(eliminated|scenarios\/[a-z0-9-]+)$/, /^\/nfl\/week\/\d{1,2}$/];

/** The English URL plus its language editions, so Bing/Yandex re-crawl every edition when the data changes. */
export function withLocaleEditions(urls: string[]): string[] {
  const out = new Set<string>();
  for (const url of urls) {
    out.add(url);
    const path = url.slice(BASE.length) || "/";
    if (!LOCALIZED.some((pattern) => pattern.test(path))) continue;
    for (const prefix of LOCALE_PREFIXES) out.add(`${BASE}/${prefix}${path === "/" ? "" : path}`);
  }
  return [...out];
}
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
    if (game.status === "FINAL" && game.seasonType === "REGULAR") urls.push(`${BASE}/nfl/playoffs/scenarios/${game.homeTeam.slug}`, `${BASE}/nfl/playoffs/scenarios/${game.awayTeam.slug}`);
    if (game.seasonType === "REGULAR") urls.push(`${BASE}/nfl/week/${game.week}`);
  }
  if (games.length) urls.push(`${BASE}/nfl/scores`, `${BASE}/predict`, `${BASE}/`);
  if (games.some((game) => game.status === "FINAL")) urls.push(`${BASE}/nfl/standings`, `${BASE}/nfl/playoffs`, `${BASE}/nfl/playoffs/eliminated`);
  for (const article of articles) urls.push(`${BASE}/blog/${article.slug}`);
  since = now;
  if (!urls.length) return;
  try {
    const result = await submitIndexNow(withLocaleEditions(urls));
    if (result.submitted || result.status) console.info("[indexnow]", result);
  } catch (error) {
    console.warn("[indexnow] submission failed; pages will be found by regular crawling", error instanceof Error ? error.message : error);
  }
}
