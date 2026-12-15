import { prisma } from "@sbgg/db";
import { LOCALES, DEFAULT_LOCALE, languageAlternates, localizePath } from "@/i18n/config";
import { sitemapBaseUrl, sitemapUrlSet, type SitemapEntry } from "@/lib/sitemap-xml";

export const dynamic = "force-dynamic";

type Page = { path: string; changefreq: SitemapEntry["changefreq"]; priority: number; lastmod?: Date };

const HUBS: Page[] = [
  { path: "/", changefreq: "hourly", priority: 1 },
  { path: "/games", changefreq: "hourly", priority: 0.8 },
  { path: "/nfl", changefreq: "hourly", priority: 0.7 },
  { path: "/nfl/teams", changefreq: "weekly", priority: 0.6 },
  { path: "/nfl/news", changefreq: "hourly", priority: 0.6 },
  { path: "/nfl/injuries", changefreq: "hourly", priority: 0.6 },
  { path: "/nfl/players", changefreq: "daily", priority: 0.5 },
  { path: "/nfl/power-rankings", changefreq: "daily", priority: 0.6 },
  { path: "/nfl/stats", changefreq: "daily", priority: 0.6 },
  { path: "/nfl/odds", changefreq: "hourly", priority: 0.7 },
  { path: "/super-bowl", changefreq: "daily", priority: 0.7 },
  { path: "/super-bowl/odds", changefreq: "hourly", priority: 0.6 },
  { path: "/super-bowl/squares", changefreq: "weekly", priority: 0.6 },
  { path: "/super-bowl/winners", changefreq: "monthly", priority: 0.5 },
  { path: "/super-bowl/history", changefreq: "monthly", priority: 0.5 },
  { path: "/super-bowl/schedule", changefreq: "monthly", priority: 0.5 },
  ...Array.from({ length: 18 }, (_, index): Page => ({ path: `/nfl/week/${index + 1}`, changefreq: "daily", priority: 0.5 })),
  { path: "/nfl/standings", changefreq: "hourly", priority: 0.8 },
  { path: "/nfl/scores", changefreq: "hourly", priority: 0.8 },
  { path: "/nfl/schedule", changefreq: "daily", priority: 0.7 },
  { path: "/nfl/tv-schedule", changefreq: "daily", priority: 0.7 },
  { path: "/nfl/playoffs", changefreq: "hourly", priority: 0.8 },
  { path: "/nfl/playoffs/eliminated", changefreq: "daily", priority: 0.7 },
  { path: "/nfl/playoff-predictor", changefreq: "daily", priority: 0.7 },
  { path: "/nfl/draft-order", changefreq: "daily", priority: 0.6 },
  { path: "/plus", changefreq: "weekly", priority: 0.6 },
  { path: "/pools", changefreq: "daily", priority: 0.6 },
];

/** Translated pages (es, pt, fr, de) with hreflang alternates. English URLs stay in their own sitemaps. */
export async function GET() {
  const teams = await prisma.team.findMany({
    where: { league: { slug: "NFL" }, conference: { in: ["AFC", "NFC"] } },
    select: { slug: true, updatedAt: true },
    orderBy: { name: "asc" },
  });
  const pages: Page[] = [
    ...HUBS,
    ...teams.flatMap((team): Page[] => [
      { path: `/nfl/teams/${team.slug}`, changefreq: "daily", priority: 0.6, lastmod: team.updatedAt },
      { path: `/nfl/playoffs/scenarios/${team.slug}`, changefreq: "daily", priority: 0.6 },
      { path: `/nfl/teams/${team.slug}/schedule`, changefreq: "daily", priority: 0.5 },
      { path: `/nfl/teams/${team.slug}/roster`, changefreq: "weekly", priority: 0.4 },
    ]),
  ];
  const entries: SitemapEntry[] = pages.flatMap((page) => {
    const alternates = languageAlternates(page.path, sitemapBaseUrl);
    return LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).map((locale) => ({
      loc: `${sitemapBaseUrl}${localizePath(page.path, locale)}`,
      lastmod: page.lastmod,
      changefreq: page.changefreq,
      priority: page.priority,
      alternates,
    }));
  });
  return sitemapUrlSet(entries);
}
