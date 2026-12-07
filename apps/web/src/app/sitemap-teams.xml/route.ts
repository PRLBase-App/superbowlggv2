import { prisma } from "@sbgg/db";
import { sitemapBaseUrl, sitemapUrlSet } from "@/lib/sitemap-xml";

export const dynamic = "force-dynamic";

export async function GET() {
  const teams = await prisma.team.findMany({
    where: { league: { slug: "NFL" }, conference: { in: ["AFC", "NFC"] } },
    select: { slug: true, updatedAt: true },
    orderBy: { name: "asc" },
    take: 50_000,
  });
  return sitemapUrlSet(teams.flatMap((team) => [
    { loc: `${sitemapBaseUrl}/nfl/teams/${team.slug}`, lastmod: team.updatedAt, changefreq: "daily", priority: 0.7 },
    { loc: `${sitemapBaseUrl}/nfl/teams/${team.slug}/schedule`, lastmod: team.updatedAt, changefreq: "daily", priority: 0.6 },
    { loc: `${sitemapBaseUrl}/nfl/teams/${team.slug}/roster`, lastmod: team.updatedAt, changefreq: "weekly", priority: 0.5 },
    { loc: `${sitemapBaseUrl}/nfl/playoffs/scenarios/${team.slug}`, changefreq: "daily", priority: 0.7 },
  ]));
}
