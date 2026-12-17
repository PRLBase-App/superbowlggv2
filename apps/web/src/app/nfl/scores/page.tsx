import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Badge, TeamBadge, EmptyState } from "@/components/ui";
import { getGames, getSeason } from "@/lib/data";
import { kickoffDisplay } from "@sbgg/core";
import { isHistoricalNflSeason, gameWeekLabel } from "@/lib/season";
import { faqJsonLd } from "@/lib/answers";
import { KeyGamesStrip } from "@/components/next-game-cta";
import { CryptoTradingStrip, GameOddsCard } from "@/components/game-odds-card";
import { getSlateGames } from "@/lib/prediction-data";
import { sideMarketsFor } from "@/lib/ticker";
import { prisma } from "@sbgg/db";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { PlusPromo } from "@/components/plus-promo";
import { getI18n } from "@/i18n/server";
import { Spoiler, SpoilerBlock, WatchRating } from "@/components/spoiler";
import { watchLabelKey } from "@/lib/spoiler";

/** Latest completed week (regular season or playoffs) for the current season. */
async function latestFinalWeek() {
  const season = await getSeason();
  if (!season) return null;
  return prisma.game.findFirst({ where: { seasonId: season.id, status: "FINAL", seasonType: { not: "PRE" } }, orderBy: { scheduledAt: "desc" }, select: { seasonType: true, week: true } });
}

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  const season = await getSeason();
  const label = season ? t(isHistoricalNflSeason(season.year) ? "common.archiveLabel" : "common.seasonLabel", { year: season.year }) : "NFL";
  const historical = season ? isHistoricalNflSeason(season.year) : false;
  if (historical) {
    return buildPageMetadata({
      title: t("scores.historicalTitle", { label }),
      description: t("scores.historicalDescription", { year: season?.year ?? "" }),
      canonical: "/nfl/scores",
      locale,
    });
  }
  const latest = await latestFinalWeek();
  const recent = latest ? await getGames({ status: "FINAL", limit: 3, order: "desc", seasonType: latest.seasonType }) : [];
  const line = recent.map((g) => (g.homeScore >= g.awayScore ? `${g.homeTeam.shortName} ${g.homeScore}-${g.awayScore} ${g.awayTeam.shortName}` : `${g.awayTeam.shortName} ${g.awayScore}-${g.homeScore} ${g.homeTeam.shortName}`)).join(", ");
  return buildPageMetadata({
    // Dated title: "today" queries reward visible freshness. Revalidates every 30 seconds.
    title: [t("scores.metaTitle", { day: easternDay(new Date(), locale) }), latest ? t("scores.metaTitleWeek", { week: latest.week }) : t("scores.metaTitleFallback")],
    description: t("scores.metaDescription", { week: latest?.week ?? "", latest: line ? t("scores.metaLatest", { line }) : "" }),
    canonical: "/nfl/scores",
    locale,
  });
}

export const revalidate = 30;

export default async function NflScoresPage() {
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const en = locale === "en";
  const latest = await latestFinalWeek();
  const [finalGames, liveGames, upcoming, season] = await Promise.all([
    // Newest finals first. (Ascending order used to surface August preseason games as "final scores".)
    getGames({ status: "FINAL", limit: 32, order: "desc", ...(latest ? { seasonType: latest.seasonType } : {}) }),
    getGames({ status: "LIVE", limit: 5 }),
    getGames({ status: "SCHEDULED", limit: 12 }),
    getSeason(),
  ]);
  const label = season ? t(isHistoricalNflSeason(season.year) ? "common.archiveLabel" : "common.seasonLabel", { year: season.year }) : "NFL";
  const historical = season ? isHistoricalNflSeason(season.year) : false;
  // Odds and Polymarket prices for live games and the next kickoffs (the money section of this page).
  const marketIds = [...liveGames.map((g) => g.id), ...upcoming.slice(0, 6).map((g) => g.id)];
  const [slate, sideMarkets] = historical ? [[], new Map()] as const : await Promise.all([getSlateGames({ gameIds: marketIds }), sideMarketsFor(marketIds)]);
  const slateById = new Map(slate.map((game) => [game.id, game]));
  const liveDetail = new Map(liveGames.map((g) => [g.id, { quarter: g.quarter, clock: g.clock }]));
  const latestWeekGames = latest ? finalGames.filter((game) => game.week === latest.week && game.seasonType === latest.seasonType) : [];
  const weekName = latest ? (latest.seasonType === "POST" ? t("scores.weekPlayoff") : t("common.week", { week: latest.week })) : "";
  const resultLine = (g: (typeof finalGames)[number]) => {
    const homeWon = g.homeScore > g.awayScore;
    const winner = homeWon ? g.homeTeam : g.awayTeam;
    const loser = homeWon ? g.awayTeam : g.homeTeam;
    const hi = Math.max(g.homeScore, g.awayScore); const lo = Math.min(g.homeScore, g.awayScore);
    return g.homeScore === g.awayScore ? t("scores.tiedLine", { away: g.awayTeam.shortName, home: g.homeTeam.shortName, hi, lo }) : t("scores.beat", { winner: winner.shortName, loser: loser.shortName, hi, lo });
  };
  const answer = latestWeekGames.length
    ? t("scores.answer", {
      week: weekName,
      updated: latestWeekGames[0] ? t("scores.answerUpdated", { date: i18n.date(latestWeekGames[0].scheduledAt, { month: "long", day: "numeric", year: "numeric" }) }) : "",
      results: latestWeekGames.slice(0, 8).map(resultLine).join("; "),
      more: latestWeekGames.length > 8 ? t("scores.answerMore", { count: latestWeekGames.length - 8 }) : "",
    })
    : null;
  const faq = latestWeekGames.length ? [
    { question: t("scores.faqWeekQ", { week: weekName }), answer: `${latestWeekGames.map(resultLine).join("; ")}.` },
    ...(liveGames.length ? [{ question: t("scores.faqLiveQ"), answer: liveGames.map((g) => `${g.awayTeam.shortName} ${g.awayScore}, ${g.homeTeam.shortName} ${g.homeScore}`).join("; ") + "." }] : []),
  ] : [];
  const scoreListGames = [...liveGames, ...latestWeekGames.slice(0, 8), ...upcoming.slice(0, 6)];
  const scoresSchema = scoreListGames.length ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `NFL Scores ${weekName || label}`,
    itemListElement: scoreListGames.map((g, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "SportsEvent",
        name: `${g.awayTeam.name} at ${g.homeTeam.name}`,
        url: `https://superbowl.gg/games/${g.id}`,
        startDate: g.scheduledAt.toISOString(),
        eventStatus: g.status === "LIVE" ? "https://schema.org/EventInProgress" : g.status === "FINAL" ? "https://schema.org/EventCompleted" : "https://schema.org/EventScheduled",
      },
    })),
  } : null;

  return (
    <>
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.scores") }]} />
      {scoresSchema ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(scoresSchema).replace(/</g, "\\u003c") }} /> : null}
      {faq.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} /> : null}
      <SeoHubShell title={historical || !season ? t("scores.title", { label }) : t("scores.titleCurrent", { year: season.year })} description={historical ? t("scores.historicalShell") : t("scores.description")} links={[{ href: "/nfl/tv-schedule", label: t("scores.linkTv") }, { href: "/nfl/standings", label: t("scores.linkStandings") }, { href: "/widgets?widget=live-scores", label: t("scores.linkEmbed") }]}>
        <p className="spoiler-only mb-4 w-full rounded-xl bg-brand-gold/10 px-4 py-2 text-sm text-brand-text ring-1 ring-brand-gold/40">{t("ui.spoiler.tapHint")}</p>
        {liveGames.length ? (
          <section className="mb-8 space-y-3">
            <h2 className="font-display text-xl font-semibold text-brand-danger">{t("scores.liveNow")}</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {liveGames.map((g) => {
                const game = slateById.get(g.id);
                return game ? <GameOddsCard key={g.id} game={game} sides={sideMarkets.get(g.id) ?? []} {...liveDetail.get(g.id)} /> : null;
              })}
            </div>
          </section>
        ) : null}
        {!historical && marketIds.length ? <div className="mb-8"><CryptoTradingStrip /></div> : null}

        {answer && !historical ? (
          <SpoilerBlock id="scores-summary" title={t("ui.spoiler.summaryTitle")} reveal={t("ui.spoiler.reveal")} className="mb-6">
            <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{answer} <Link href="/predict" className="font-semibold text-brand-primary hover:underline">{t("scores.pickNext")}</Link>.</p>
          </SpoilerBlock>
        ) : null}
        {!historical ? <KeyGamesStrip title={t("scores.liveAndNext")} /> : null}
        <section className="mb-8">
          <h2 className="font-display mb-3 text-xl font-semibold">{t("scores.finalScores")}{weekName ? t("scores.newestFirst") : ""}</h2>
          {finalGames.length === 0 ? (
            <EmptyState title={t("scores.noFinals")} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {finalGames.map((g) => (
                <Link key={g.id} href={`/games/${g.id}`} className="card card-hover">
                  <div className="flex items-center justify-between">
                    <TeamBadge abbr={g.awayTeam.abbreviation} color={g.awayTeam.primaryColor} logoUrl={g.awayTeam.logoUrl} size="sm" />
                    <Spoiler id={g.id} className="scoreboard-num text-xl text-brand-text">{g.awayScore}</Spoiler>
                  </div>
                  <div className="flex items-center justify-between">
                    <TeamBadge abbr={g.homeTeam.abbreviation} color={g.homeTeam.primaryColor} logoUrl={g.homeTeam.logoUrl} size="sm" />
                    <Spoiler id={g.id} className="scoreboard-num text-xl text-brand-text">{g.homeScore}</Spoiler>
                  </div>
                  <p className="mt-2 flex items-center justify-between text-xs text-brand-muted">
                    <span className="flex items-center gap-2"><Badge tone="slate">{t("common.final")}</Badge>{g.watchability ? <WatchRating value={g.watchability} label={t(watchLabelKey(g.watchability))} /> : null}</span>
                    <span>{en ? gameWeekLabel(g.seasonType, g.week) : i18n.weekBadge(g.seasonType, g.week)}</span>
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>

        <p className="mb-6 text-sm text-brand-muted">{t("scores.after1")} <Link href="/nfl/predictions" className="font-semibold text-brand-primary hover:underline">{t("scores.afterPredictions")}</Link>{t("scores.after2")} <Link href="/nfl/odds" className="font-semibold text-brand-primary hover:underline">{t("scores.afterOdds")}</Link>{t("scores.after3")} <Link href="/nfl/power-rankings" className="font-semibold text-brand-primary hover:underline">{t("scores.afterRankings")}</Link>.</p>

        <section>
          <h2 className="font-display mb-3 text-xl font-semibold">{t("scores.upNext")}</h2>
          {upcoming.some((g) => slateById.has(g.id)) ? (
            <div className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {upcoming.slice(0, 6).map((g) => {
                const game = slateById.get(g.id);
                return game ? <GameOddsCard key={g.id} game={game} sides={sideMarkets.get(g.id) ?? []} /> : null;
              })}
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.filter((g) => !slateById.has(g.id)).map((g) => (
              <Link key={g.id} href={`/games/${g.id}`} className="card card-hover">
                <div className="flex items-center justify-between text-sm">
                  <TeamBadge abbr={g.awayTeam.abbreviation} color={g.awayTeam.primaryColor} logoUrl={g.awayTeam.logoUrl} size="sm" />
                  <span className="text-brand-muted">@</span>
                  <TeamBadge abbr={g.homeTeam.abbreviation} color={g.homeTeam.primaryColor} logoUrl={g.homeTeam.logoUrl} size="sm" />
                </div>
                <p className="mt-2 text-xs text-brand-muted">{en ? kickoffDisplay(g.scheduledAt) : i18n.kickoff(g.scheduledAt)}</p>
              </Link>
            ))}
          </div>
        </section>
        <PlusPromo variant="scores" />
        <RelatedNflHubs context="scores" excludeHref="/nfl/scores" />
      </SeoHubShell>
    </>
  );
}
