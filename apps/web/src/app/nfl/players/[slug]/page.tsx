import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card, EmptyState } from "@/components/ui";
import { getPlayer } from "@/lib/data";
import { currentNflSeasonYear } from "@/lib/season";
import { observedStat, sumObserved } from "@sbgg/core";
import { prisma } from "@sbgg/db";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const player = await prisma.player.findUnique({ where: { slug } });
  if (!player) return { title: "Player not found" };
  return { title: `${player.name} — Stats & Game Log`, description: `${player.name}: season-specific NFL statistics and game logs, with coverage and missing values explained.`, alternates: { canonical: `/nfl/players/${player.slug}` } };
}

export const revalidate = 600;

export default async function PlayerPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ season?: string; phase?: string; page?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const current = currentNflSeasonYear();
  const requested = Number(query.season);
  const year = Number.isInteger(requested) && requested >= 1920 && requested <= current ? requested : current;
  const phase = query.phase === "PRE" || query.phase === "POST" ? query.phase : "REGULAR";
  const player = await getPlayer(slug, year, phase);
  if (!player) notFound();
  const pageCount = Math.max(1, Math.ceil(player.gameStats.length / 10));
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1));
  const rows = player.gameStats.slice((page - 1) * 10, page * 10);
  const availableSeasons = await prisma.season.findMany({ where: { league: { slug: "NFL" }, year: { lte: current } }, orderBy: { year: "desc" }, select: { year: true } });
  const years = [...new Set([current, year, ...availableSeasons.map(s => s.year)])].sort((a, b) => b - a);
  const statKeys = ["passingYards", "passingTds", "rushingYards", "receptions", "receivingYards", "fantasyPoints"] as const;
  const totals = Object.fromEntries(statKeys.map(key => [key, sumObserved(player.gameStats.map(s => s[key]))]));
  const phaseLabel = phase === "PRE" ? "Preseason" : phase === "POST" ? "Postseason" : "Regular season";
  const offense = ["QB", "RB", "FB", "WR", "TE"].includes(player.position ?? "");
  const pageUrl = (next: number) => `/nfl/players/${slug}?season=${year}&phase=${phase}&page=${next}`;
  const schema = { "@context": "https://schema.org", "@type": "Person", name: player.name, jobTitle: player.position ?? undefined, url: `https://superbowl.gg/nfl/players/${player.slug}` };

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Players", href: "/nfl/players" }, { label: player.name }]} />
    <SeoHubShell title={player.name} description={`${player.position ?? "Player"} · ${year} ${phaseLabel.toLowerCase()} statistics`}>
      <form className="flex flex-wrap items-end gap-3" method="get">
        <label className="text-sm">Season<select name="season" defaultValue={year} className="ml-2 rounded border border-brand-border bg-brand-surface p-2">{years.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="text-sm">Phase<select name="phase" defaultValue={phase} className="ml-2 rounded border border-brand-border bg-brand-surface p-2"><option value="REGULAR">Regular season</option><option value="PRE">Preseason</option><option value="POST">Playoffs</option></select></label>
        <button className="tab" type="submit">Show statistics</button>
      </form>
      <div className="grid min-w-0 gap-6 lg:grid-cols-3">
        <section className="min-w-0 space-y-3 lg:col-span-2">
          <h2 className="font-display text-xl font-semibold">{year} game log</h2>
          {!rows.length ? <EmptyState title="Statistics unavailable for this selection" body="No completed-game statistics have been supplied for this season and phase. This does not mean the player appeared in zero games." /> : <>
            <div className="max-w-full overflow-x-auto rounded-xl border border-brand-border" role="region" aria-label="Scrollable player game log" tabIndex={0}>
              <table className="w-full min-w-[740px] text-sm">
                <caption className="sr-only">{player.name}, {year} {phaseLabel}. A dash means unavailable.</caption>
                <thead><tr>{["Date / game", "Pass yds", "Pass TD", "INT", "Rush yds", "Rec", "Rec yds", "Fantasy"].map(label => <th scope="col" key={label} className="bg-brand-surface px-3 py-3 text-left">{label}</th>)}</tr></thead>
                <tbody>{rows.map(s => <tr key={s.id} className="border-t border-brand-border">
                  <td className="px-3 py-3"><Link className="text-brand-primary" href={`/games/${s.gameId}`}>{s.game.awayTeam.abbreviation} @ {s.game.homeTeam.abbreviation}</Link><p className="text-xs text-brand-muted">{s.game.scheduledAt.toLocaleDateString("en-US", { timeZone: "America/New_York" })} · Week {s.game.week}</p></td>
                  {[s.passingYards, s.passingTds, s.interceptions, s.rushingYards, s.receptions, s.receivingYards, s.fantasyPoints].map((value, i) => <td key={i} className="scoreboard-num px-3 py-3">{observedStat(value, i === 6 ? 1 : undefined)}</td>)}
                </tr>)}</tbody>
              </table>
            </div>
            <nav aria-label="Game log pages" className="flex items-center gap-4 text-sm">{page > 1 ? <Link href={pageUrl(page - 1)} className="underline">Previous</Link> : null}<span>Page {page} of {pageCount}</span>{page < pageCount ? <Link href={pageUrl(page + 1)} className="underline">Next</Link> : null}</nav>
          </>}
        </section>
        <aside className="space-y-3">
          <h2 className="font-display text-xl font-semibold">{year} season totals</h2>
          <Card>
            <p className="mb-3 text-sm text-brand-muted">{phaseLabel} · {player.gameStats.length} available game {player.gameStats.length === 1 ? "record" : "records"}. Totals include every available record, across all log pages.</p>
            {player.gameStats.length > 0 && offense ? <dl className="grid grid-cols-2 gap-3 text-sm">
              {player.position === "QB" ? <><div><dt>Passing yards</dt><dd className="scoreboard-num text-lg">{observedStat(totals.passingYards)}</dd></div><div><dt>Passing TD</dt><dd className="scoreboard-num text-lg">{observedStat(totals.passingTds)}</dd></div></> : null}
              <div><dt>Rushing yards</dt><dd className="scoreboard-num text-lg">{observedStat(totals.rushingYards)}</dd></div>
              {player.position !== "QB" ? <><div><dt>Receptions</dt><dd className="scoreboard-num text-lg">{observedStat(totals.receptions)}</dd></div><div><dt>Receiving yards</dt><dd className="scoreboard-num text-lg">{observedStat(totals.receivingYards)}</dd></div></> : null}
              <div><dt>Fantasy points</dt><dd className="scoreboard-num text-lg">{observedStat(totals.fantasyPoints, 1)}</dd></div>
            </dl> : <p className="text-sm text-brand-muted">Position-appropriate season totals are not available in this dataset.</p>}
          </Card>
        </aside>
      </div>
      <p className="text-sm leading-6 text-brand-muted">A dash means a value is unavailable or the aggregate has missing observations. A measured zero is displayed as 0. Available game records do not prove complete season coverage. Team abbreviations in the log describe that game, including games before a transfer. <Link href="/data-methodology" className="underline">Data sources and corrections</Link>.</p>
    </SeoHubShell>
  </>;
}
