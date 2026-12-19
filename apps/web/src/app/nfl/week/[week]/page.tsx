import type { Metadata } from "next";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";
import Link from "@/components/link";
import { notFound, permanentRedirect } from "next/navigation";
import { nflWeekLinks, parseNflWeek } from "@/lib/nfl-week";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Badge, TeamBadge, EmptyState } from "@/components/ui";
import { getGames, getSeason } from "@/lib/data";
import { Spoiler } from "@/components/spoiler";
import { getI18n } from "@/i18n/server";
import { absoluteSiteUrl, buildWebPageItemListJsonLd } from "@/lib/event-schema";

export async function generateMetadata({ params }: { params: Promise<{ week: string }> }): Promise<Metadata> {
  const { week: rawWeek } = await params;
  const weekNum = parseNflWeek(rawWeek);
  if (weekNum === null) notFound();
  const week = String(weekNum);
  const year = currentNflSeasonYear();
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("weekPage.metaTitle", { week, year }), t("weekPage.metaTitleSuffix")],
    description: t("weekPage.metaDescription", { week, year }),
    canonical: `/nfl/week/${week}`,
    locale,
  });
}

export const revalidate = 60;

export default async function NflWeekPage({ params }: { params: Promise<{ week: string }> }) {
  const { week } = await params;
  const weekNum = parseNflWeek(week);
  if (weekNum === null) notFound();
  const [games, season, { t, kickoff, status, href }] = await Promise.all([getGames({ week: weekNum, limit: 40 }), getSeason(), getI18n()]);
  if (week !== String(weekNum)) permanentRedirect(href("/nfl/week/" + weekNum));

  const weekSchema = buildWebPageItemListJsonLd(
    t("weekPage.title", { week: weekNum }),
    games.map((game) => ({
      name: `${game.awayTeam.name} at ${game.homeTeam.name}`,
      url: absoluteSiteUrl(href(`/games/${game.id}`)),
    })),
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(weekSchema) }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.week", { week: weekNum }) }]} />
      <SeoHubShell
        title={t("weekPage.title", { week: weekNum })}
        description={t("weekPage.description", { week: weekNum })}
        links={nflWeekLinks(weekNum, { week: (week) => t("common.week", { week }), predictions: t("weekPage.weekPredictions"), odds: t("weekPage.nflOdds"), schedule: t("weekPage.nflSchedule") })}
      >
        {games.length === 0 ? (
          <EmptyState title={t("weekPage.empty", { week: weekNum })} />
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
                  <Badge tone={g.status === "LIVE" ? "red" : g.status === "FINAL" ? "slate" : "blue"}>{status(g.status)}</Badge>
                  <span>{kickoff(g.scheduledAt)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
        {season && weekNum < (season.currentWeek ?? 4) + 1 ? (
          <p className="text-sm text-brand-muted">
            {t("weekPage.links", { week: weekNum })}{" "}
            <Link href={`/nfl/week/${weekNum}/predictions`} className="text-brand-primary hover:underline">{t("weekPage.predictions")}</Link> ·{" "}
            <Link href="/nfl/odds" className="text-brand-primary hover:underline">{t("weekPage.oddsBoard")}</Link> ·{" "}
            <Link href="/nfl/scores" className="text-brand-primary hover:underline">{t("common.scores")}</Link>
          </p>
        ) : null}
      </SeoHubShell>
    </>
  );
}
