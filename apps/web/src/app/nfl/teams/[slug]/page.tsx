import type { Metadata } from "next";
import Link from "@/components/link";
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
import { faqJsonLd, recordText, teamSnapshot } from "@/lib/answers";
import { gamesBehind, sortStandings } from "@/lib/standings";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { AlertPromo } from "@/components/alert-promo";
import { getPlayoffOddsBoard, oddsPercent } from "@/lib/playoff-odds";
import { getI18n } from "@/i18n/server";
import { Spoiler, SpoilerBlock } from "@/components/spoiler";

const loadTeamPage = cache(async (slug: string) => {
  const i18n = await getI18n();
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
  const oddsLabel = (id: string) => { const row = simulated.get(id); return row ? (row.clincher === "e" ? i18n.t("common.out") : oddsPercent(row.playoff)) : playoffPct.has(id) ? `${playoffPct.get(id)}%` : "—"; };
  return { oddsLabel, simulatedWeek: board?.week ?? null, ownSim: simulated.get(team.id) ?? null, team, snapshot: teamSnapshot(team, divisionRows, games, new Date(), i18n), divisionRows: sortStandings(divisionRows), playoffPct, asOf: team.standings[0]?.lastUpdated ?? null };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadTeamPage(slug);
  if (!data) return { title: "Team not found" };
  const { t, locale, ...i18n } = await getI18n();
  const { team, snapshot, playoffPct, asOf, ownSim } = data;
  const year = currentNflSeasonYear();
  const place = snapshot.divisionRank && snapshot.division ? t("team.metaPlace", { rank: i18n.ordinal(snapshot.divisionRank), division: snapshot.division }) : "";
  const odds = ownSim?.clincher === "e" ? undefined : playoffPct.get(team.id);
  const short = team.name.split(" ").at(-1) ?? team.name;
  const upcoming = [...team.homeGames, ...team.awayGames]
    .filter((g) => g.status === "SCHEDULED" || g.status === "LIVE")
    .sort((x, y) => x.scheduledAt.getTime() - y.scheduledAt.getTime())[0];
  const opp = upcoming ? (upcoming.homeTeamId === team.id ? upcoming.awayTeam.shortName : upcoming.homeTeam.shortName) : null;
  const isFranchise = team.conference === "AFC" || team.conference === "NFC";

  // Keep Team + Standings + Record + Year + W-L + Playoff Odds within 60 chars across all 32 teams.
  // French searches use the full name ("équipe miami dolphins"), so the French title leads with it.
  const head = t("team.metaTitle", { short: locale === "fr" ? team.name : short, year, record: snapshot.record ?? "" });
  const title = snapshot.record
    ? odds != null
      ? [head, t("team.metaOdds", { odds }), place]
      : [head, place, t("team.metaSchedule")]
    : t("team.metaTitleNoRecord", { team: team.name, year });
  const gb = snapshot.gamesBack && snapshot.divisionRank && snapshot.divisionRank > 1 && snapshot.leaderName ? t("team.metaGb", { gb: i18n.number(snapshot.gamesBack), leader: snapshot.leaderName.split(" ").at(-1) ?? "" }) : "";
  const description = snapshot.record
    ? t("team.metaDescription", {
      team: team.name,
      record: snapshot.record,
      place,
      gb,
      updated: asOf ? t("team.metaUpdated", { date: i18n.date(asOf, { month: "long", day: "numeric", year: "numeric" }) }) : "",
      odds: odds != null ? t("team.metaOddsSentence", { odds }) : "",
      division: snapshot.division ?? "NFL",
      next: opp ? t("team.metaNext", { opponent: opp }) : "",
    })
    : t("team.metaDescriptionNoRecord", { team: team.name, year });

  return buildPageMetadata({
    title,
    description,
    canonical: `/nfl/teams/${team.slug}`,
    locale,
    robots: isFranchise ? undefined : { index: false, follow: true },
  });
}

export const revalidate = 300;

export default async function TeamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await loadTeamPage(slug);
  if (!data) notFound();
  const i18n = await getI18n();
  const { t } = i18n;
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
    url: `https://superbowl.gg${i18n.href(`/nfl/teams/${team.slug}`)}`,
    ...(team.logoUrl ? { logo: team.logoUrl } : {}),
    sport: "American football",
    memberOf: { "@type": "SportsOrganization", name: "National Football League" },
    ...(team.stadium ? { location: { "@type": "StadiumOrArena", name: team.stadium } } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(teamSchema) }} />
      {snapshot.faq.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(snapshot.faq)) }} /> : null}
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.teams"), href: "/nfl/teams" }, { label: team.name }]} />
      <SeoHubShell
        title={team.name}
        description={standing
          ? t("team.shellDescription", { year: currentNflSeasonYear(), division: team.division ?? team.conference ?? "NFL", record: `${standing.wins}\u2011${standing.losses}${standing.ties ? `\u2011${standing.ties}` : ""}` })
          : t("team.shellNoRecord", { year: currentNflSeasonYear(), division: team.division ?? team.conference ?? "NFL" })}
        links={[
          { href: `/nfl/teams/${team.slug}/schedule`, label: t("team.linkSchedule", { year: currentNflSeasonYear() }) },
          { href: `/nfl/teams/${team.slug}/roster`, label: t("team.linkRoster") },
          { href: `/nfl/teams/${team.slug}/predictions`, label: t("team.linkPredictions") },
          { href: "#team-stats", label: t("team.linkStats") },
          { href: `/nfl/standings#${team.conference?.toLowerCase() ?? "nfc"}`, label: t("team.linkStandings", { conference: team.conference ?? "NFL" }) },
        ]}
      >
        {divisionRows.length ? (
          <section className="card mb-6 !p-4" aria-labelledby="division-standings">
            <h2 id="division-standings" className="font-display text-xl font-semibold text-brand-text">{t("team.divisionStandings", { division: team.division ?? "" })}</h2>
            <p className="mt-1 text-sm leading-6 text-brand-muted" data-answer>{snapshot.headline}</p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-2 pr-2 font-semibold">{t("team.col.team")}</th><th className="py-2 pr-2 text-right font-semibold">{t("team.col.wl")}</th><th className="py-2 pr-2 text-right font-semibold">{t("team.col.gb")}</th><th className="hidden py-2 pr-2 text-right font-semibold sm:table-cell">{t("team.col.pf")}</th><th className="hidden py-2 pr-2 text-right font-semibold sm:table-cell">{t("team.col.pa")}</th><th className="py-2 text-right font-semibold">{t("team.col.playoffs")}</th></tr></thead>
                <tbody className="divide-y divide-brand-border">
                  {divisionRows.map((row) => {
                    const leader = divisionRows[0]!;
                    const gb = gamesBehind(row.wins, row.losses, row.ties, leader.wins, leader.losses, leader.ties);
                    const own = row.teamId === team.id;
                    return (
                      <tr key={row.teamId} className={own ? "bg-brand-primary/5 font-semibold" : ""}>
                        <td className="py-2 pr-2"><Link href={`/nfl/teams/${row.team.slug}`} className="flex items-center gap-2 hover:text-brand-primary"><TeamBadge abbr={row.team.abbreviation} color={row.team.primaryColor} logoUrl={row.team.logoUrl} size="sm" /><span className="truncate">{row.team.name.split(" ").at(-1)}</span></Link></td>
                        <td className="scoreboard-num py-2 pr-2 text-right">{recordText(row)}</td>
                        <td className="scoreboard-num py-2 pr-2 text-right">{gb ? i18n.number(gb) : "—"}</td>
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
                <span>{ownSim.clincher === "e" ? t("team.eliminatedCta", { team: team.shortName }) : t("team.needCta", { team: team.shortName, week: simulatedWeek ?? "", odds: oddsPercent(ownSim.playoff) })}</span>
                <span className="shrink-0 text-brand-primary">{t("team.scenarios")}</span>
              </Link>
            ) : null}
            <p className="mt-2 text-[11px] text-brand-muted">{ownSim ? t("team.simNote") : t("team.marketNote")} <Link href={`/nfl/standings#${team.conference?.toLowerCase() ?? "nfc"}`} className="underline">{t("team.fullStandings", { conference: team.conference ?? "NFL" })}</Link> · <Link href="/nfl/playoff-predictor" className="underline">{t("team.predictor")}</Link></p>
          </section>
        ) : (
          <SpoilerBlock when={Boolean(snapshot.lastGame)} id={snapshot.lastGame?.id ?? "team-summary"} title={t("ui.spoiler.summaryTitle")} reveal={t("ui.spoiler.reveal")} className="mb-6">
            <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{snapshot.answer}</p>
          </SpoilerBlock>
        )}
        <NextGameCta teamId={team.id} sticky />
        <TeamFuturesCard teamId={team.id} teamName={team.name} />
        <div className="mb-6"><RegionPartnerOffers placement="team_page" heading={t("team.partnerHeading", { team: team.shortName })} max={2} /></div>
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2">
            <section id="team-stats" className="card mb-6 scroll-mt-20 space-y-2">
              <h2 className="font-display text-xl font-semibold">{t("team.recordHeading", { team: team.name })}</h2>
              {standing ? <><p>{t("team.recordLine")} <strong data-team-record>{standing.wins}-{standing.losses}{standing.ties ? `-${standing.ties}` : ""}</strong> · {t("team.pointsScored", { pf: standing.pointsFor })} · {t("team.pointsAllowed", { pa: standing.pointsAgainst })}</p><p className="text-xs text-brand-muted">{t("team.lastUpdated", { date: i18n.date(standing.lastUpdated, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) })} <Link href="/data-methodology" className="underline">{t("team.dataMethodology")}</Link></p></> : <p>{t("team.noStandings")}</p>}
            </section>
            <h2 className="font-display mb-3 text-xl font-semibold">{t("team.scheduleHeading", { year: currentNflSeasonYear() })}</h2>
            {games.length === 0 ? (
              <EmptyState title={t("team.noGames")} />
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
                        <span className="text-sm text-brand-muted">{isHome ? t("common.vs") : "@"} {opp.name}</span>
                        <Badge tone="slate">{i18n.locale === "en" ? gameWeekLabel(g.seasonType, g.week) : i18n.weekBadge(g.seasonType, g.week)}</Badge>
                      </div>
                      <div className="text-right">
                        {g.status === "FINAL" || g.status === "LIVE" ? (
                          <p className={`scoreboard-num text-lg font-bold ${won ? "text-brand-success" : "text-brand-danger"}`}><Spoiler id={g.id}>{ownScore}–{oppScore}</Spoiler></p>
                        ) : (
                          <p className="text-xs text-brand-muted">{i18n.locale === "en" ? kickoffDisplay(g.scheduledAt) : i18n.kickoff(g.scheduledAt)}</p>
                        )}
                        <p className="text-[11px] text-brand-muted">{i18n.locale === "en" ? gameStatusLabel(g.status) : i18n.status(g.status)}</p>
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
              <h2 className="font-display mb-3 text-xl font-semibold">{t("team.players")}</h2>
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
              <h2 className="font-display mb-3 text-xl font-semibold">{t("team.context")}</h2>
              <div className="card text-sm text-brand-muted">
                {team.stadium ? <p><span className="font-semibold text-brand-text">{t("team.stadium")}</span> {team.stadium}</p> : null}
                <p className="mt-1"><span className="font-semibold text-brand-text">{t("team.division")}</span> {team.division ?? team.conference ?? t("team.notAvailable")}</p>
                {standing ? (
                  <p className="mt-1"><span className="font-semibold text-brand-text">{t("team.record")}</span> {standing.wins}-{standing.losses}{standing.ties ? `-${standing.ties}` : ""} · PF {standing.pointsFor} / PA {standing.pointsAgainst}</p>
                ) : null}
              </div>
            </section>
          </aside>
        </div>
        <section className="mt-8">
          <h2 className="font-display mb-3 text-xl font-semibold">{t("team.headToHead", { team: team.name })}</h2>
          <div className="flex flex-wrap gap-2">
            {rivals.map((rival) => <Link key={rival.id} href={`/nfl/matchups/${matchupSlug(team, rival)}`} className="rounded-full border border-brand-border px-3 py-1.5 text-sm font-semibold text-brand-text hover:border-brand-primary hover:text-brand-primary">{team.shortName} {t("common.vs")} {rival.shortName}</Link>)}
            <Link href="/nfl/matchups" className="rounded-full px-3 py-1.5 text-sm font-semibold text-brand-primary hover:underline">{t("team.allRivalries")}</Link>
          </div>
        </section>
        {snapshot.faq.length ? (
          <section className="mt-8">
            <h2 className="font-display mb-3 text-xl font-semibold">{t("team.faqTitle", { team: team.name })}</h2>
            <div className="space-y-2">{snapshot.faq.map((item) => {
              const answer = <p className="mt-2 text-sm text-brand-muted">{item.answer}</p>;
              return (
                <details key={item.question} className="card">
                  <summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary>
                  {item.spoilerId ? <SpoilerBlock id={item.spoilerId} title={t("ui.spoiler.summaryTitle")} reveal={t("ui.spoiler.reveal")} className="mt-2">{answer}</SpoilerBlock> : answer}
                </details>
              );
            })}</div>
          </section>
        ) : null}
        <AlertPromo team={team.shortName} slug={team.slug} className="mt-8" />
        <RelatedNflHubs context="team" excludeHref={`/nfl/teams/${team.slug}`} />
      </SeoHubShell>
    </>
  );
}
