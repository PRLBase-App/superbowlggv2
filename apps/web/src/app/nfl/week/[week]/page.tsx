import type { Metadata } from "next";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";
import Link from "@/components/link";
import { notFound, permanentRedirect } from "next/navigation";
import { nflWeekLinks, parseNflWeek } from "@/lib/nfl-week";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Badge, TeamBadge, EmptyState } from "@/components/ui";
import { getGames, getSeason } from "@/lib/data";
import { kickoffDisplay, gameStatusLabel } from "@sbgg/core";
import { Spoiler } from "@/components/spoiler";

export async function generateMetadata({ params }: { params: Promise<{ week: string }> }): Promise<Metadata> {
  const { week: rawWeek } = await params;
  const weekNum = parseNflWeek(rawWeek);
  if (weekNum === null) notFound();
  const week = String(weekNum);
  const year = currentNflSeasonYear();
  return buildPageMetadata({
    title: [`NFL Week ${week} Schedule & Odds (${year})`, ": Scores & Picks"],
    description: `NFL Week ${week} (${year}): every matchup with Sunday, Monday & Thursday kickoff times (ET), TV channels, live scores, odds & free picks.`,
    canonical: `/nfl/week/${week}`,
  });
}

export const revalidate = 60;

export default async function NflWeekPage({ params }: { params: Promise<{ week: string }> }) {
  const { week } = await params;
  const weekNum = parseNflWeek(week);
  if (weekNum === null) notFound();
  if (week !== String(weekNum)) permanentRedirect("/nfl/week/" + weekNum);
  const [games, season] = await Promise.all([getGames({ week: weekNum, limit: 40 }), getSeason()]);

  const weekSchema = { "@context": "https://schema.org", "@type": "ItemList", name: `NFL Week ${weekNum}`, itemListElement: games.map((g, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "SportsEvent", name: `${g.awayTeam.name} at ${g.homeTeam.name}`, startDate: g.scheduledAt.toISOString() } })) };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(weekSchema) }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: `Week ${weekNum}` }]} />
      <SeoHubShell
        title={`NFL Week ${weekNum}`}
        description={`Every NFL Week ${weekNum} game with scores, odds and community predictions.`}
        links={nflWeekLinks(weekNum)}
      >
        {games.length === 0 ? (
          <EmptyState title={`No games in week ${weekNum}`} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {games.map((g) => (
              <Link key={g.id} href={`/games/${g.id}`} className="card card-hover">
                <div className="flex items-center justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-4">
                      <TeamBadge abbr={g.awayTeam.abbreviation} color={g.awayTeam.primaryColor} logoUrl={g.awayTeam.logoUrl} size="sm" />
                      <Spoiler id={g.id} className="scoreboard-num text-brand-text">{g.awayScore}</Spoiler>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <TeamBadge abbr={g.homeTeam.abbreviation} color={g.homeTeam.primaryColor} logoUrl={g.homeTeam.logoUrl} size="sm" />
                      <Spoiler id={g.id} className="scoreboard-num text-brand-text">{g.homeScore}</Spoiler>
                    </div>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-brand-muted">
                  <Badge tone={g.status === "LIVE" ? "red" : g.status === "FINAL" ? "slate" : "blue"}>{gameStatusLabel(g.status)}</Badge>
                  <span>{kickoffDisplay(g.scheduledAt)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
        {season && weekNum < (season.currentWeek ?? 4) + 1 ? (
          <p className="text-sm text-brand-muted">
            Week {weekNum} links:{" "}
            <Link href={`/nfl/week/${weekNum}/predictions`} className="text-brand-primary hover:underline">community predictions</Link> ·{" "}
            <Link href="/nfl/odds" className="text-brand-primary hover:underline">odds board</Link> ·{" "}
            <Link href="/nfl/scores" className="text-brand-primary hover:underline">scores</Link>
          </p>
        ) : null}
      </SeoHubShell>
    </>
  );
}
