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
import { getMatchupTeams, matchupSlug } from "@/lib/matchups";
import { cache } from "react";
import { prisma } from "@sbgg/db";
import { faqJsonLd, ordinal, teamSnapshot } from "@/lib/answers";

const loadTeamPage = cache(async (slug: string) => {
  const team = await getTeam(slug);
  if (!team) return null;
  const seasonId = team.standings[0]?.seasonId;
  const divisionRows = team.division && seasonId
    ? await prisma.standing.findMany({ where: { seasonId, team: { division: team.division } }, include: { team: true } })
    : [];
  const games = [...team.homeGames, ...team.awayGames];
  return { team, snapshot: teamSnapshot(team, divisionRows, games) };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadTeamPage(slug);
  if (!data) return { title: "Team not found" };
  const { team, snapshot } = data;
  const year = currentNflSeasonYear();
  const place = snapshot.divisionRank && snapshot.division ? `, ${ordinal(snapshot.divisionRank)} in ${snapshot.division}` : "";
  return {
    // Keyword first ("<Team> standings"), then the live answer people search for: record and place.
    title: snapshot.record ? `${team.name} Standings ${year}: ${snapshot.record}${place}` : `${team.name} Standings, Schedule & Stats ${year}`,
    description: `${team.name} ${year} record${snapshot.record ? ` ${snapshot.record}` : ""}${place ? ` (${place.slice(2)})` : ""}. Live standings, schedule, scores${snapshot.nextGame ? ", next game" : ""} and team stats, updated after every game.`,
    alternates: { canonical: `/nfl/teams/${team.slug}` },
  };
}

export const revalidate = 300;

export default async function TeamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await loadTeamPage(slug);
  if (!data) notFound();
  const { team, snapshot } = data;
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
        description={`${currentNflSeasonYear()} NFL season · ${team.division ?? team.conference ?? "NFL"}${standing ? ` · Record ${standing.wins}-${standing.losses}${standing.ties ? `-${standing.ties}` : ""}` : " · Record unavailable"}`}
        links={[
          { href: `/nfl/teams/${team.slug}/schedule`, label: `${currentNflSeasonYear()} schedule` },
          { href: `/nfl/teams/${team.slug}/roster`, label: "Roster" },
          { href: `/nfl/teams/${team.slug}/predictions`, label: "Team predictions" },
          { href: "#team-stats", label: "Team stats" },
          { href: `/nfl/standings#${team.conference?.toLowerCase() ?? "nfc"}`, label: `${team.conference ?? "NFL"} standings` },
        ]}
      >
        <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{snapshot.answer}{snapshot.nextGame ? <> <Link href={`/predict`} className="font-semibold text-brand-primary hover:underline">Pick this game free</Link>.</> : null}</p>
        <NextGameCta teamId={team.id} sticky />
        <TeamFuturesCard teamId={team.id} teamName={team.name} />
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2">
            <section id="team-stats" className="card mb-6 scroll-mt-20 space-y-2">
              <h2 className="font-display text-xl font-semibold">{team.name} standings</h2>
              {standing ? <><p>Regular-season record: <strong data-team-record>{standing.wins}-{standing.losses}{standing.ties ? `-${standing.ties}` : ""}</strong> · Points scored: {standing.pointsFor} · Points allowed: {standing.pointsAgainst}</p><p className="text-xs text-brand-muted">Standings last synced {standing.lastUpdated.toLocaleString("en-US", { timeZone: "UTC" })} UTC. <Link href="/data-methodology" className="underline">Data methodology</Link></p></> : <p>Current-season standings are not available yet.</p>}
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
      </SeoHubShell>
    </>
  );
}
