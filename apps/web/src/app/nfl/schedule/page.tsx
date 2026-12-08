import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getCurrentSlateWeek } from "@/lib/prediction-data";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { GamesList } from "@/components/games-list";
import { ExternalMarkets } from "@/components/external-markets";
import { getGames, getSeason } from "@/lib/data";
import { isHistoricalNflSeason } from "@/lib/season";
import { getI18n } from "@/i18n/server";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ type?: string }> }): Promise<Metadata> {
  const { t, locale } = await getI18n();
  const sp = await searchParams;
  const season = await getSeason();
  const label = season ? t(isHistoricalNflSeason(season.year) ? "common.archiveLabel" : "common.seasonLabel", { year: season.year }) : "NFL";
  const preseason = sp.type === "pre";
  const slate = !preseason ? await getCurrentSlateWeek() : null;
  const current = slate?.seasonType === "REGULAR" ? t("common.week", { week: slate.week }) : slate ? t("common.playoffs") : null;
  const historical = season ? isHistoricalNflSeason(season.year) : false;
  const title = preseason
    ? t("schedule.metaPreseason", { label })
    : historical
      ? t("schedule.metaHistorical", { label })
      : [t("schedule.metaTitle", { year: season?.year ?? "" }).trim(), current ? t("schedule.metaTitleWeek", { week: current }) : t("schedule.metaTitleFallback")];
  const description = historical
    ? t("schedule.metaDescriptionHistorical", { year: season?.year ?? "" })
    : t("schedule.metaDescription", { what: preseason ? t("schedule.metaPreseasonWhat") : t("schedule.metaWhat", { label }), starting: current ? t("schedule.metaStarting", { week: current }) : "" });
  return buildPageMetadata({
    title,
    description,
    canonical: "/nfl/schedule",
    locale,
  });
}

export const revalidate = 60;

export default async function NflSchedulePage({ searchParams }: { searchParams: Promise<{ week?: string; type?: string }> }) {
  const i18n = await getI18n();
  const { t } = i18n;
  const sp = await searchParams;
  const season = await getSeason();
  const label = season ? t(isHistoricalNflSeason(season.year) ? "common.archiveLabel" : "common.seasonLabel", { year: season.year }) : "NFL";
  const historical = season ? isHistoricalNflSeason(season.year) : false;

  const preGames = await getGames({ seasonType: "PRE", limit: 60 });
  const hasPre = preGames.length > 0;
  const preWeeks = [...new Set(preGames.map((game) => game.week))].sort((a, b) => a - b);

  const typeParam = sp.type === "pre" || sp.type === "reg" ? sp.type : null;
  const weekParam = sp.week ? Number(sp.week) : undefined;

  // Preserve legacy /nfl/schedule?week=N semantics: a week with regular-season
  // games is the regular season; otherwise fall back to preseason.
  let type: "pre" | "reg";
  if (typeParam) {
    type = typeParam;
  } else if (weekParam != null) {
    const regularInWeek = await getGames({ week: weekParam, seasonType: "REGULAR", limit: 1 });
    type = regularInWeek.length > 0 ? "reg" : hasPre ? "pre" : "reg";
  } else {
    // Preseason is the default only while preseason games are still ahead; afterwards the regular season.
    type = preGames.some((game) => game.scheduledAt >= new Date()) ? "pre" : "reg";
  }

  const now = new Date();
  const slate = type === "reg" && weekParam == null ? await getCurrentSlateWeek(now) : null;
  const week = weekParam ?? (type === "pre"
    ? preWeeks.find((w) => preGames.some((game) => game.week === w && game.scheduledAt >= now)) ?? preWeeks[0] ?? 1
    : slate?.seasonType === "REGULAR" ? slate.week : slate ? 18 : Math.max(1, season?.currentWeek ?? 1));

  // The whole regular-season schedule is published in advance: offer all 18 weeks.
  const weeks = type === "pre" ? preWeeks : Array.from({ length: 18 }, (_, i) => i + 1);

  const games = await getGames({ week, seasonType: type === "pre" ? "PRE" : "REGULAR", limit: 40 });

  const schedSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: type === "pre" ? t("schedule.listNamePre", { week }) : t("schedule.listName", { week }),
    itemListElement: games.map((g, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: { "@type": "SportsEvent", name: `${g.awayTeam.name} at ${g.homeTeam.name}`, startDate: g.scheduledAt.toISOString() },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schedSchema) }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.schedule") }]} />
      <SeoHubShell title={t("schedule.title", { label })} description={historical ? t("schedule.historicalShell") : t("schedule.description")}>
        <nav className="mb-3 flex flex-wrap gap-2" aria-label={t("schedule.seasonPart")}>
          <Link href="/nfl/schedule?type=pre" className={`tab ${type === "pre" ? "tab-active" : ""}`}>{t("schedule.preseason")}</Link>
          <Link href="/nfl/schedule?type=reg" className={`tab ${type === "reg" ? "tab-active" : ""}`}>{t("schedule.regular")}</Link>
        </nav>
        <nav className="mb-4 flex flex-wrap gap-2" aria-label={t("schedule.weekSelection")}>
          {weeks.map((w) => (
            <Link key={w} href={`/nfl/schedule?type=${type}&week=${w}`} className={`tab ${week === w ? "tab-active" : ""}`}>
              {type === "pre" ? t("common.preseasonShort", { week: w }) : t("common.week", { week: w })}
            </Link>
          ))}
        </nav>
        <GamesList games={games} showVenue />
        {season?.year === 2026 ? (
          <p className="mt-4 text-sm text-brand-muted">
            {t("schedule.byeWeek")}{" "}
            <Link href="/blog/2026-nfl-bye-week-schedule-team-calendar-guide" className="font-semibold text-brand-primary hover:underline">
              {t("schedule.byeWeekLink")}
            </Link>.
          </p>
        ) : null}
        {games.find((game) => game.status === "SCHEDULED" || game.status === "LIVE") ? <ExternalMarkets gameId={games.find((game) => game.status === "SCHEDULED" || game.status === "LIVE")!.id} /> : null}
        <p className="mt-4 text-sm text-brand-muted">{t("schedule.after1")} <Link href="/nfl/scores" className="font-semibold text-brand-primary hover:underline">{t("schedule.afterScores")}</Link>{t("schedule.after2")} <Link href="/nfl/predictions" className="font-semibold text-brand-primary hover:underline">{t("schedule.afterPredictions")}</Link>.</p>
        <RelatedNflHubs context="schedule" excludeHref="/nfl/schedule" />
      </SeoHubShell>
    </>
  );
}
