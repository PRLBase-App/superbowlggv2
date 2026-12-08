import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card, TeamBadge, Badge, EmptyState } from "@/components/ui";
import { getGames, getStandings, getSeason, getInjuries } from "@/lib/data";
import { kickoffDisplay } from "@sbgg/core";
import { GameOddsCard } from "@/components/game-odds-card";
import { getSlateGames } from "@/lib/prediction-data";
import { sideMarketsFor } from "@/lib/ticker";
import { currentNflSeasonYear, nflSeasonLabel } from "@/lib/season";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";

export function generateMetadata(): Metadata {
  return buildPageMetadata({
    title: [`NFL Today (${easternDay()}): Scores, Schedule`, ", Standings & Odds"],
    description: "Complete 2026 NFL hub: live scores, TV schedule, AFC & NFC standings, playoff picture, odds, player stat leaders, rosters and injury reports.",
    canonical: "/nfl",
  });
}

export const revalidate = 60;

export default async function NflHubPage() {
  const [games, standings, season, injuries] = await Promise.all([getGames({ status: "SCHEDULED", limit: 12 }), getStandings(), getSeason(), getInjuries()]);
  const oddsIds = games.slice(0, 6).map((game) => game.id);
  const [slate, sideMarkets] = await Promise.all([getSlateGames({ gameIds: oddsIds }), sideMarketsFor(oddsIds)]);
  const slateById = new Map(slate.map((game) => [game.id, game]));
  const week = season?.currentWeek ?? 1;
  const label = season ? nflSeasonLabel(season.year) : `${currentNflSeasonYear()} NFL season`;

  const links = [
    { href: "/nfl/schedule", label: "Schedule" },
    { href: "/nfl/scores", label: "Scores" },
    { href: "/nfl/news", label: "News" },
    { href: "/blog", label: "Analysis" },
    { href: "/nfl/standings", label: "Standings" },
    { href: "/nfl/predictions", label: "Predictions" },
    { href: "/nfl/odds", label: "Odds" },
    { href: "/nfl/odds-calculator", label: "Odds Calculator" },
    { href: "/nfl/matchups", label: "Matchups" },
    { href: "/nfl/tv-schedule", label: "TV Schedule" },
    { href: "/nfl/stats", label: "Stats" },
    { href: "/nfl/teams", label: "Teams" },
    { href: "/nfl/players", label: "Players" },
    { href: "/nfl/injuries", label: "Injuries" },
    { href: "/nfl/week/1", label: "Weeks" },
    { href: "/nfl/playoffs", label: "Playoffs" },
    { href: "/nfl/power-rankings", label: "Power Rankings" },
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
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL" }]} />
      <SeoHubShell title={`${currentNflSeasonYear()} NFL`} description={`The complete ${label}: current news, schedules, scores, standings, odds, community predictions and analytics in one place. Week ${week} is featured below.`} links={links}>
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2">
            <h2 className="font-display mb-3 text-xl font-semibold">Upcoming games (Week {week})</h2>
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
                    <p className="mt-2 text-xs text-brand-muted">{kickoffDisplay(g.scheduledAt)}</p>
                  </Link>
                ))}
              </div>
            ) : <EmptyState title="The 2026 schedule is synchronizing" body="Historical games are not substituted for the current season." />}
            {injuries.length ? <>
              <h2 className="font-display mb-3 mt-8 text-xl font-semibold">{currentNflSeasonYear()} injury watch</h2>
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
            <h2 className="font-display mb-3 text-xl font-semibold">Standings snapshot</h2>
            <div className="space-y-2">
              {standings.slice(0, 10).map((s) => (
                <Link key={s.id} href={`/nfl/teams/${s.team.slug}`} className="card card-hover flex items-center justify-between !p-3 text-sm">
                  <TeamBadge abbr={s.team.abbreviation} name={s.team.name} color={s.team.primaryColor} logoUrl={s.team.logoUrl} size="sm" />
                  <span className="scoreboard-num text-brand-text">{s.wins}-{s.losses}{s.ties ? `-${s.ties}` : ""}</span>
                </Link>
              ))}
            </div>
            <p className="mt-4 text-sm text-brand-muted">
              Community predictions settle automatically — check the <Link href="/leaderboard" className="text-brand-primary hover:underline">leaderboard</Link> for the best predictors. New to picking? Start with <Link href="/nfl/predictions" className="text-brand-primary hover:underline">NFL predictions and picks</Link> or see how the <Link href="/nfl/playoffs" className="text-brand-primary hover:underline">playoff race</Link> shapes each matchup.
            </p>
          </aside>
        </div>
      </SeoHubShell>
    </>
  );
}
