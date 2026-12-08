import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card, TeamBadge, Badge, EmptyState } from "@/components/ui";
import { getGames, getStandings, getSeason, getInjuries } from "@/lib/data";
import { GameOddsCard } from "@/components/game-odds-card";
import { getSlateGames } from "@/lib/prediction-data";
import { sideMarketsFor } from "@/lib/ticker";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("nflHub.metaTitle", { day: easternDay(new Date(), locale) }), t("nflHub.metaTitleSuffix")],
    description: t("nflHub.metaDescription", { year: currentNflSeasonYear() }),
    canonical: "/nfl",
    locale,
  });
}

export const revalidate = 60;

export default async function NflHubPage() {
  const [games, standings, season, injuries, { t, kickoff }] = await Promise.all([getGames({ status: "SCHEDULED", limit: 12 }), getStandings(), getSeason(), getInjuries(), getI18n()]);
  const oddsIds = games.slice(0, 6).map((game) => game.id);
  const [slate, sideMarkets] = await Promise.all([getSlateGames({ gameIds: oddsIds }), sideMarketsFor(oddsIds)]);
  const slateById = new Map(slate.map((game) => [game.id, game]));
  const week = season?.currentWeek ?? 1;
  const year = season?.year ?? currentNflSeasonYear();
  const label = t("common.seasonLabel", { year });

  const links = [
    { href: "/nfl/schedule", label: t("common.schedule") },
    { href: "/nfl/scores", label: t("common.scores") },
    { href: "/nfl/news", label: t("nflHub.link.news") },
    { href: "/blog", label: t("nflHub.link.analysis") },
    { href: "/nfl/standings", label: t("common.standings") },
    { href: "/nfl/predictions", label: t("nflHub.link.predictions") },
    { href: "/nfl/odds", label: t("nflHub.link.odds") },
    { href: "/nfl/odds-calculator", label: t("nflHub.link.calculator") },
    { href: "/nfl/matchups", label: t("nflHub.link.matchups") },
    { href: "/nfl/tv-schedule", label: t("common.tvSchedule") },
    { href: "/nfl/stats", label: t("nflHub.link.stats") },
    { href: "/nfl/teams", label: t("common.teams") },
    { href: "/nfl/players", label: t("nflHub.link.players") },
    { href: "/nfl/injuries", label: t("nflHub.link.injuries") },
    { href: "/nfl/week/1", label: t("nflHub.link.weeks") },
    { href: "/nfl/playoffs", label: t("common.playoffs") },
    { href: "/nfl/power-rankings", label: t("nflHub.link.powerRankings") },
  ];

  const nflSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "NFL Hub",
    about: { "@type": "SportsOrganization", name: "National Football League" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(nflSchema) }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl") }]} />
      <SeoHubShell title={`${year} NFL`} description={t("nflHub.description", { label, week })} links={links}>
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2">
            <h2 className="font-display mb-3 text-xl font-semibold">{t("nflHub.upcoming", { week })}</h2>
            {games.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {games.slice(0, 6).map((g) => {
                  const game = slateById.get(g.id);
                  return game ? <GameOddsCard key={g.id} game={game} sides={sideMarkets.get(g.id) ?? []} /> : null;
                })}
                {games.slice(6).map((g) => (
                  <Link key={g.id} href={`/games/${g.id}`} className="card card-hover">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <TeamBadge abbr={g.awayTeam.abbreviation} name={g.awayTeam.shortName ?? g.awayTeam.name} color={g.awayTeam.primaryColor} logoUrl={g.awayTeam.logoUrl} size="sm" />
                      <span className="text-xs text-brand-muted">@</span>
                      <TeamBadge abbr={g.homeTeam.abbreviation} name={g.homeTeam.shortName ?? g.homeTeam.name} color={g.homeTeam.primaryColor} logoUrl={g.homeTeam.logoUrl} size="sm" />
                    </div>
                    <p className="mt-2 text-xs text-brand-muted">{kickoff(g.scheduledAt)}</p>
                  </Link>
                ))}
              </div>
            ) : <EmptyState title={t("nflHub.syncTitle", { year })} body={t("nflHub.syncBody")} />}
            {injuries.length ? <>
              <h2 className="font-display mb-3 mt-8 text-xl font-semibold">{t("nflHub.injuries", { year })}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {injuries.slice(0, 6).map((i) => (
                  <Card key={i.id} className="!p-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-brand-text">{i.player.name}</span>
                      <Badge tone={i.status === "OUT" ? "red" : "gold"}>{i.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-brand-muted">{i.player.team?.abbreviation} · {i.bodyPart}</p>
                  </Card>
                ))}
              </div>
            </> : null}
          </section>
          <aside>
            <h2 className="font-display mb-3 text-xl font-semibold">{t("nflHub.standings")}</h2>
            <div className="space-y-2">
              {standings.slice(0, 10).map((s) => (
                <Link key={s.id} href={`/nfl/teams/${s.team.slug}`} className="card card-hover flex items-center justify-between !p-3 text-sm">
                  <TeamBadge abbr={s.team.abbreviation} name={s.team.name} color={s.team.primaryColor} logoUrl={s.team.logoUrl} size="sm" />
                  <span className="scoreboard-num text-brand-text">{s.wins}-{s.losses}{s.ties ? `-${s.ties}` : ""}</span>
                </Link>
              ))}
            </div>
            <p className="mt-4 text-sm text-brand-muted">
              {t("nflHub.community")}{" "}
              <Link href="/leaderboard" className="text-brand-primary hover:underline">{t("nflHub.leaderboard")}</Link> ·{" "}
              <Link href="/nfl/predictions" className="text-brand-primary hover:underline">{t("nflHub.picks")}</Link> ·{" "}
              <Link href="/nfl/playoffs" className="text-brand-primary hover:underline">{t("nflHub.race")}</Link>
            </p>
          </aside>
        </div>
      </SeoHubShell>
    </>
  );
}
