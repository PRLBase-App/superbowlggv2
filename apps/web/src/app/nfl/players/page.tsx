import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { prisma, type Prisma } from "@sbgg/db";
import { getTeams } from "@/lib/data";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";

export const metadata: Metadata = buildPageMetadata({
  title: ["NFL Players: Search Stats, Rosters", " & Game Logs"],
  description: "Search NFL player profiles by name or team for live season stats, game logs, jersey numbers, depth charts and injury status.",
  canonical: "/nfl/players",
});
export const revalidate = 600;

export default async function NflPlayersPage({ searchParams }: { searchParams: Promise<{ team?: string; q?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const rosterYear = currentNflSeasonYear();
  const hasSeasonRoster = await prisma.player.count({ where: { league: { slug: "NFL" }, rosterSeason: rosterYear } }) > 0;
  const where: Prisma.PlayerWhereInput = {
    league: { slug: "NFL" },
    ...(sp.team ? { teamId: sp.team } : {}),
    ...(q
      ? { name: { contains: q, mode: "insensitive" } }
      : hasSeasonRoster ? { rosterSeason: rosterYear } : { rosterSeason: null, teamId: { not: null } }),
  };
  const [count, teams] = await Promise.all([prisma.player.count({ where }), getTeams()]);
  const pages = Math.max(1, Math.ceil(count / 48));
  const page = Math.min(pages, Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1));
  const players = await prisma.player.findMany({ where, include: { team: true }, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * 48, take: 48 });
  const pageUrl = (next: number) => `/nfl/players?${new URLSearchParams({ ...(sp.team ? { team: sp.team } : {}), ...(q ? { q } : {}), page: String(next) })}`;
  return <><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Players" }]} />
    <SeoHubShell title="NFL Players" description="Search NFL player profiles, season statistics, game logs and current team rosters.">
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="text-sm">Player name<input name="q" defaultValue={q} maxLength={100} placeholder="Search players" className="ml-2 rounded border border-brand-border bg-brand-surface p-2" /></label>
        <label className="text-sm">Team<select name="team" defaultValue={sp.team ?? ""} className="ml-2 rounded border border-brand-border bg-brand-surface p-2"><option value="">All teams</option>{teams.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
        <button type="submit" className="tab">Search</button>
      </form>
      <p className="text-sm text-brand-muted">{count.toLocaleString("en-US")} matching profiles. Search by name to include archived profiles.{!hasSeasonRoster && !q ? " The current roster sync is still being verified, so unstamped team associations are shown temporarily." : ""}</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{players.map(p => <Link key={p.id} href={`/nfl/players/${p.slug}`} className="card card-hover !p-3"><p className="font-semibold">{p.name}</p><p className="text-xs text-brand-muted">{p.position ?? "Position unavailable"}{p.rosterSeason === currentNflSeasonYear() && p.team ? ` · ${p.team.abbreviation}` : " · Archived roster association"}</p></Link>)}</div>
      {!players.length ? <p>No matching roster profiles are available. Try a name search or check again after the next roster update.</p> : null}
      <nav aria-label="Player directory pages" className="flex gap-4 text-sm">{page > 1 ? <Link href={pageUrl(page - 1)} className="underline">Previous</Link> : null}<span>Page {page} of {pages}</span>{page < pages ? <Link href={pageUrl(page + 1)} className="underline">Next</Link> : null}</nav>
    </SeoHubShell></>;
}
