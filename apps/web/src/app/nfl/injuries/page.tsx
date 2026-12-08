import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card, Badge, EmptyState } from "@/components/ui";
import { getInjuries, getGames, getSeason } from "@/lib/data";
import { isHistoricalNflSeason, nflSeasonLabel } from "@/lib/season";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export async function generateMetadata(): Promise<Metadata> {
  const season = await getSeason();
  const label = season ? nflSeasonLabel(season.year) : "NFL";
  const historical = season ? isHistoricalNflSeason(season.year) : false;
  return buildPageMetadata({
    title: historical ? `${label} Injury Report Archive` : [`NFL Injury Report Today (${easternDay()})`, ": Out & Questionable"],
    description: historical
      ? `Complete ${season?.year ?? ""} NFL injury report archive with player game designations.`
      : "Updated NFL injury report for this week's slate: every player listed Out, Doubtful or Questionable with team status and matchup impact.",
    canonical: "/nfl/injuries",
  });
}

export const revalidate = 120;

export default async function NflInjuriesPage() {
  const [injuries, upcoming, season] = await Promise.all([getInjuries(), getGames({ status: "SCHEDULED", limit: 4 }), getSeason()]);
  const covered = (season?.providerCoverage as { injuries?: boolean } | null)?.injuries === true;
  const label = season ? nflSeasonLabel(season.year) : "NFL";
  const historical = season ? isHistoricalNflSeason(season.year) : false;

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Injuries" }]} />
      <SeoHubShell title={`${label} Injury Report`} description={historical ? "Season injury observations and player game designations." : "Updated NFL injury report: players listed Out, Doubtful or Questionable for the upcoming slate."}>
        {!covered || !injuries.length ? <EmptyState title="Injury coverage is unavailable" body="Our current dataset does not provide a complete injury report. An empty report does not mean every player is healthy. Check official team reports before relying on a player's status." /> : null}
        <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
          {(covered ? injuries : []).map((i) => (
            <Card key={i.id} className="!p-3">
              <div className="flex items-center justify-between">
                <Link href={`/nfl/players/${i.player.slug}`} className="text-sm font-semibold text-brand-text hover:text-brand-primary">
                  {i.player.name}
                </Link>
                <Badge tone={i.status === "OUT" ? "red" : i.status === "QUESTIONABLE" ? "gold" : "slate"}>{i.status}</Badge>
              </div>
              <p className="mt-1 text-xs text-brand-muted">{i.player.team?.abbreviation} · {i.bodyPart || "—"}</p>
            </Card>
          ))}
        </div>
        {upcoming.length ? (
          <p className="mt-6 text-sm text-brand-muted">
            Check how injuries affect the next slate:{" "}
            {upcoming.map((g, i) => (
              <span key={g.id}>
                {i > 0 ? " · " : ""}
                <Link href={`/games/${g.id}`} className="text-brand-primary hover:underline">{g.awayTeam.abbreviation} @ {g.homeTeam.abbreviation}</Link>
              </span>
            ))}
          </p>
        ) : null}
        <RelatedNflHubs context="injuries" excludeHref="/nfl/injuries" />
      </SeoHubShell>
    </>
  );
}
