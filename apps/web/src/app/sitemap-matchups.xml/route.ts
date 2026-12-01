import { sitemapBaseUrl, sitemapUrlSet } from "@/lib/sitemap-xml";

type Entry = Parameters<typeof sitemapUrlSet>[0][number];
import { getMatchupTeams, matchupSlug } from "@/lib/matchups";

export const dynamic = "force-dynamic";

/** All 496 head-to-head pages plus the rivalries index. */
export async function GET() {
  const teams = await getMatchupTeams();
  const now = new Date();
  const urls: Entry[] = [{ loc: `${sitemapBaseUrl}/nfl/matchups`, lastmod: now, changefreq: "weekly", priority: 0.6 }];
  teams.forEach((a, index) => teams.slice(index + 1).forEach((b) => urls.push({ loc: `${sitemapBaseUrl}/nfl/matchups/${matchupSlug(a, b)}`, lastmod: now, changefreq: "weekly", priority: a.division && a.division === b.division ? 0.7 : 0.5 })));
  return sitemapUrlSet(urls);
}
