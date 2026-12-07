import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Badge, TeamBadge, EmptyState } from "@/components/ui";
import { getTeam } from "@/lib/data";
import { kickoffDisplay, gameStatusLabel } from "@sbgg/core";
import { currentNflSeasonYear, gameWeekLabel } from "@/lib/season";
import { ExternalMarkets } from "@/components/external-markets";
import { NextGameCta } from "@/components/next-game-cta";
import { TeamFuturesCard } from "@/components/futures-markets";
import { RegionPartnerOffers } from "@/components/trade-actions";
import { getMatchupTeams, matchupSlug } from "@/lib/matchups";
import { cache } from "react";
import { prisma } from "@sbgg/db";
import { asOfDate, faqJsonLd, ordinal, recordText, teamSnapshot } from "@/lib/answers";
import { gamesBehind, sortStandings } from "@/lib/standings";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getPlayoffOddsBoard, oddsPercent } from "@/lib/playoff-odds";

const loadTeamPage = cache(async (slug: string) => {
  const team = await getTeam(slug);
  if (!team) return null;
  const seasonId = team.standings[0]?.seasonId;
  const divisionRows = team.division && seasonId
    ? await prisma.standing.findMany({ where: { seasonId, team: { division: team.division } }, include: { team: true } })
    : [];
  const games = [...team.homeGames, ...team.awayGames];
  // Market-implied playoff chance (Polymarket "make the postseason") for every division team, if fresh.
  const playoff = divisionRows.length ? await prisma.futuresMarket.findMany({
    where: { kind: "POSTSEASON", active: true, teamId: { in: divisionRows.map((row) => row.teamId) }, observedAt: { gt: new Date(Date.now() - 2 * 86_400_000) } },
    select: { teamId: true, yesPrice: true },
  }) : [];
  const board = await getPlayoffOddsBoard();
  // Simulation covers all 32 teams every week; market prices fill in only if the simulation has not run.
  const simulated = new Map((board?.teams ?? []).map((row) => [row.team.id, row]));
  const playoffPct = new Map(playoff.filter((row) => row.teamId).map((row) => [row.teamId!, Math.round(row.yesPrice * 100)]));
  for (const [id, row] of simulated) playoffPct.set(id, Math.round(row.playoff * 100));
  const oddsLabel = (id: string) => { const row = simulated.get(id); return row ? (row.clincher === "e" ? "out" : oddsPercent(row.playoff)) : playoffPct.has(id) ? `${playoffPct.get(id)}%` : "—"; };
  return { oddsLabel, simulatedWeek: board?.week ?? null, ownSim: simulated.get(team.id) ?? null, team, snapshot: teamSnapshot(team, divisionRows, games), divisionRows: sortStandings(divisionRows), playoffPct, asOf: team.standings[0]?.lastUpdated ?? null };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadTeamPage(slug);
  if (!data) return { title: "Team not found" };
  const { team, snapshot, playoffPct, asOf, ownSim } = data;
  const year = currentNflSeasonYear();
  const place = snapshot.divisionRank && snapshot.division ? `, ${ordinal(snapshot.divisionRank)} in ${snapshot.division}` : "";
  const odds = ownSim?.clincher === "e" ? undefined : playoffPct.get(team.id);
  const short = team.name.split(" ").at(-1) ?? team.name;
  const upcoming = [...team.homeGames, ...team.awayGames]
    .filter((g) => g.status === "SCHEDULED" || g.status === "LIVE")
    .sort((x, y) => x.scheduledAt.getTime() - y.scheduledAt.getTime())[0];
  const opp = upcoming ? (upcoming.homeTeamId === team.id ? upcoming.awayTeam.shortName : upcoming.homeTeam.shortName) : null;
  const isFranchise = team.conference === "AFC" || team.conference === "NFC";

  // Keep Team + Standings + Record + Year + W-L + Playoff Odds within 60 chars across all 32 teams.
  const title = snapshot.record
    ? odds != null
      ? [`${short} Standings & Record ${year} (${snapshot.record})`, `: ${odds}% Playoff Odds`, place]
      : [`${short} Standings & Record ${year} (${snapshot.record})`, place, " · Schedule"]
    : `${team.name} Standings, Record & Schedule ${year}`;
  const gb = snapshot.gamesBack && snapshot.divisionRank && snapshot.divisionRank > 1 && snapshot.leaderName ? `, ${snapshot.gamesBack} GB of ${snapshot.leaderName.split(" ").at(-1)}` : "";
  const description = snapshot.record
    ? `${team.name}: ${snapshot.record}${place}${gb}${asOf ? ` (updated ${asOfDate(asOf)})` : ""}.${odds != null ? ` ${odds}% playoff odds.` : ""} ${snapshot.division ?? "Division"} table, schedule${opp ? `, next vs ${opp}` : ""}, roster & odds.`
    : `${team.name} ${year} standings, record, schedule, roster, player stats and live odds.`;

  return buildPageMetadata({
    title,
    description,
    canonical: `/nfl/teams/${team.slug}`,
    robots: isFranchise ? undefined : { index: false, follow: true },
  });
}

export const revalidate = 300;

export default async function TeamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await loadTeamPage(slug);
  if (!data) notFound();
  const { team, snapshot, divisionRows, oddsLabel, simulatedWeek, ownSim } = data;
  const allTeams = await getMatchupTeams();
  const upcomingOpponents = [...team.homeGames, ...team.awayGames].filter((g) => g.status === "SCHEDULED").sort((x, y) => x.scheduledAt.getTime() - y.scheduledAt.getTime()).map((g) => (g.homeTeamId === team.id ? g.awayTeamId : g.homeTeamId));
  const rivals = [...new Map([...allTeams.filter((t) => t.id !== team.id && t.division && t.division === team.division), ...upcomingOpponents.slice(0, 3).map((id) => allTeams.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => Boolean(t))].map((t) => [t.id, t])).values()];

  const games = [...team.homeGames, ...team.awayGames].sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
  const standing = team.standings[0];

  const teamSchema = {
    "@context": "https://schema.org",
    "@type": "SportsTeam",
    name: team.name,
    alternateName: team.abbreviation,
    url: `https://superbowl.gg/nfl/teams/${team.slug}`,
    ...(team.logoUrl ? { logo: team.logoUrl } : {}),
    sport: "American football",
    memberOf: { "@type": "SportsOrganization", name: "National Football League" },
    ...(team.stadium ? { location: { "@type": "StadiumOrArena", name: team.stadium } } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(teamSchema) }} />
      {snapshot.faq.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(snapshot.faq)) }} /> : null}
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Teams", href: "/nfl/teams" }, { label: team.name }]} />
      <SeoHubShell
        title={team.name}
        description={`${currentNflSeasonYear()} NFL season · ${team.division ?? team.conference ?? "NFL"}${standing ? ` · Record\u00a0${standing.wins}\u2011${standing.losses}${standing.ties ? `\u2011${standing.ties}` : ""}` : " · Record unavailable"}`}
        links={[
          { href: `/nfl/teams/${team.slug}/schedule`, label: `${currentNflSeasonYear()} schedule` },
          { href: `/nfl/teams/${team.slug}/roster`, label: "Roster" },
          { href: `/nfl/teams/${team.slug}/predictions`, label: "Team predictions" },
          { href: "#team-stats", label: "Team stats" },
          { href: `/nfl/standings#${team.conference?.toLowerCase() ?? "nfc"}`, label: `${team.conference ?? "NFL"} standings` },
        ]}
      >
        {divisionRows.length ? (
          <section className="card mb-6 !p-4" aria-labelledby="division-standings">
            <h2 id="division-standings" className="font-display text-xl font-semibold text-brand-text">{team.division} standings</h2>
            <p className="mt-1 text-sm leading-6 text-brand-muted" data-answer>{snapshot.answer.split(/(?<=\.)\s/)[0]}</p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-2 pr-2 font-semibold">Team</th><th className="py-2 pr-2 text-right font-semibold">W-L</th><th className="py-2 pr-2 text-right font-semibold">GB</th><th className="hidden py-2 pr-2 text-right font-semibold sm:table-cell">PF</th><th className="hidden py-2 pr-2 text-right font-semibold sm:table-cell">PA</th><th className="py-2 text-right font-semibold">Playoffs</th></tr></thead>
                <tbody className="divide-y divide-brand-border">
                  {divisionRows.map((row) => {
                    const leader = divisionRows[0]!;
                    const gb = gamesBehind(row.wins, row.losses, row.ties, leader.wins, leader.losses, leader.ties);
                    const own = row.teamId === team.id;
                    return (
                      <tr key={row.teamId} className={own ? "bg-brand-primary/5 font-semibold" : ""}>
                        <td className="py-2 pr-2"><Link href={`/nfl/teams/${row.team.slug}`} className="flex items-center gap-2 hover:text-brand-primary"><TeamBadge abbr={row.team.abbreviation} color={row.team.primaryColor} logoUrl={row.team.logoUrl} size="sm" /><span className="truncate">{row.team.name.split(" ").at(-1)}</span></Link></td>
                        <td className="scoreboard-num py-2 pr-2 text-right">{recordText(row)}</td>
                        <td className="scoreboard-num py-2 pr-2 text-right">{gb ? gb : "—"}</td>
                        <td className="scoreboard-num hidden py-2 pr-2 text-right sm:table-cell">{row.pointsFor}</td>
                        <td className="scoreboard-num hidden py-2 pr-2 text-right sm:table-cell">{row.pointsAgainst}</td>
                        <td className="scoreboard-num py-2 text-right"><Link href={`/nfl/playoffs/scenarios/${row.team.slug}`} className="hover:text-brand-primary hover:underline">{oddsLabel(row.teamId)}</Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {ownSim ? (
              <Link href={`/nfl/playoffs/scenarios/${team.slug}`} className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-brand-primary/30 bg-brand-primary/5 px-3 py-2.5 text-sm font-semibold text-brand-text hover:border-brand-primary">
                <span>{ownSim.clincher === "e" ? `${team.shortName} playoff status: eliminated` : `What the ${team.shortName} need in Week ${simulatedWeek}: ${oddsPercent(ownSim.playoff)} playoff chance`}</span>
                <span className="shrink-0 text-brand-primary">Scenarios →</span>
              </Link>
            ) : null}
            <p className="mt-2 text-[11px] text-brand-muted">{ownSim ? "Playoff chances come from 5,000 simulations of the remaining schedule with NFL tiebreakers." : "Playoff chances are market-implied from Polymarket prices."} <Link href={`/nfl/standings#${team.conference?.toLowerCase() ?? "nfc"}`} className="underline">Full {team.conference ?? "NFL"} standings</Link> · <Link href="/nfl/playoff-predictor" className="underline">Playoff predictor</Link></p>
          </section>
        ) : <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{snapshot.answer}</p>}
        <NextGameCta teamId={team.id} sticky />
        <TeamFuturesCard teamId={team.id} teamName={team.name} />
        <div className="mb-6"><RegionPartnerOffers placement="team_page" heading={`Play ${team.shortName} picks & odds`} max={2} /></div>
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2">
            <section id="team-stats" className="card mb-6 scroll-mt-20 space-y-2">
              <h2 className="font-display text-xl font-semibold">{team.name} record &amp; points</h2>
              {standing ? <><p>Regular-season record: <strong data-team-record>{standing.wins}-{standing.losses}{standing.ties ? `-${standing.ties}` : ""}</strong> · Points scored: {standing.pointsFor} · Points allowed: {standing.pointsAgainst}</p><p className="text-xs text-brand-muted">Standings last updated {standing.lastUpdated.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} ET. <Link href="/data-methodology" className="underline">Data methodology</Link></p></> : <p>Current-season standings are not available yet.</p>}
            </section>
            <h2 className="font-display mb-3 text-xl font-semibold">{currentNflSeasonYear()} schedule and results</h2>
            {games.length === 0 ? (
              <EmptyState title="No games yet" />
            ) : (
              <div className="space-y-2">
                {games.map((g) => {
                  const isHome = g.homeTeamId === team.id;
                  const opp = isHome ? g.awayTeam : g.homeTeam;
                  const ownScore = isHome ? g.homeScore : g.awayScore;
                  const oppScore = isHome ? g.awayScore : g.homeScore;
                  const won = g.status === "FINAL" && ownScore > oppScore;
                  return (
                    <Link key={g.id} href={`/games/${g.id}`} className="card card-hover flex items-center justify-between !p-3">
                      <div className="flex items-center gap-3">
                        <TeamBadge abbr={opp.abbreviation} color={opp.primaryColor} logoUrl={opp.logoUrl} size="sm" />
                        <span className="text-sm text-brand-muted">{isHome ? "vs" : "@"} {opp.name}</span>
                        <Badge tone="slate">{gameWeekLabel(g.seasonType, g.week)}</Badge>
                      </div>
                      <div className="text-right">
                        {g.status === "FINAL" || g.status === "LIVE" ? (
                          <p className={`scoreboard-num text-lg font-bold ${won ? "text-brand-success" : "text-brand-danger"}`}>{ownScore}–{oppScore}</p>
                        ) : (
                          <p className="text-xs text-brand-muted">{kickoffDisplay(g.scheduledAt)}</p>
                        )}
                        <p className="text-[11px] text-brand-muted">{gameStatusLabel(g.status)}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
          <aside className="space-y-6">
            {games.find((game) => game.status === "SCHEDULED" || game.status === "LIVE") ? <ExternalMarkets gameId={games.find((game) => game.status === "SCHEDULED" || game.status === "LIVE")!.id} /> : null}
            <section>
              <h2 className="font-display mb-3 text-xl font-semibold">Players</h2>
              <div className="space-y-2">
                {team.players.slice(0, 8).map((p) => (
                  <Link key={p.id} href={`/nfl/players/${p.slug}`} className="card card-hover flex items-center justify-between !p-3 text-sm">
                    <span className="font-medium text-brand-text">{p.name}</span>
                    <span className="badge bg-brand-surface2 text-brand-muted ring-1 ring-brand-border">{p.position} · #{p.jerseyNumber}</span>
                  </Link>
                ))}
              </div>
            </section>
            <section>
              <h2 className="font-display mb-3 text-xl font-semibold">Context</h2>
              <div className="card text-sm text-brand-muted">
                {team.stadium ? <p><span className="font-semibold text-brand-text">Stadium:</span> {team.stadium}</p> : null}
                <p className="mt-1"><span className="font-semibold text-brand-text">Division:</span> {team.division ?? team.conference ?? "Not available"}</p>
                {standing ? (
                  <p className="mt-1"><span className="font-semibold text-brand-text">Record:</span> {standing.wins}-{standing.losses}{standing.ties ? `-${standing.ties}` : ""} · PF {standing.pointsFor} / PA {standing.pointsAgainst}</p>
                ) : null}
              </div>
            </section>
          </aside>
        </div>
        <section className="mt-8">
          <h2 className="font-display mb-3 text-xl font-semibold">{team.name} head-to-head</h2>
          <div className="flex flex-wrap gap-2">
            {rivals.map((rival) => <Link key={rival.id} href={`/nfl/matchups/${matchupSlug(team, rival)}`} className="rounded-full border border-brand-border px-3 py-1.5 text-sm font-semibold text-brand-text hover:border-brand-primary hover:text-brand-primary">{team.shortName} vs {rival.shortName}</Link>)}
            <Link href="/nfl/matchups" className="rounded-full px-3 py-1.5 text-sm font-semibold text-brand-primary hover:underline">All rivalries →</Link>
          </div>
        </section>
        {snapshot.faq.length ? (
          <section className="mt-8">
            <h2 className="font-display mb-3 text-xl font-semibold">{team.name} FAQ</h2>
            <div className="space-y-2">{snapshot.faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}</div>
          </section>
        ) : null}
        <RelatedNflHubs context="team" excludeHref={`/nfl/teams/${team.slug}`} />
      </SeoHubShell>
    </>
  );
}
