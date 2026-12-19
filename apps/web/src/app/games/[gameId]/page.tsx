import type { Metadata } from "next";
import { pickOddsLabel, selectionLabel } from "@/lib/prediction-label";
import { buildPageMetadata } from "@/lib/seo-titles";
import { marketsFor } from "@/lib/ticker";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { getGameWithOdds, getGame, getInjuries } from "@/lib/data";
import { getPredictionOptions } from "@/lib/prediction-data";
import { getSessionUser } from "@/lib/session";
import { Badge, Card, SectionTitle, TeamBadge, OddsCell, EmptyState } from "@/components/ui";
import { PredictionBuilder } from "@/components/prediction-builder";
import { LiveGamePoller } from "@/components/live-game-poller";
import { gameWeekHref } from "@/lib/season";
import { observedStat } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { ExternalMarkets } from "@/components/external-markets";
import { RegionPartnerOffers } from "@/components/trade-actions";
import { PoolPromo } from "@/components/pool-promo";
import { squaresWindow } from "@/lib/squares";
import { Breadcrumbs } from "@/components/seo-shell";
import { LiveCenter } from "@/components/live-center";
import { getLiveCenterState } from "@/lib/live-state";
import { matchupSlug } from "@/lib/matchups";
import { Spoiler, SpoilerBlock, WatchRating } from "@/components/spoiler";
import { getSpoilerFree, hasResult, watchLabelKey } from "@/lib/spoiler";
import { getI18n } from "@/i18n/server";
import type { I18n } from "@/i18n/translate";
import { absoluteSiteUrl, buildSportsEventJsonLd } from "@/lib/event-schema";

export async function generateMetadata({ params }: { params: Promise<{ gameId: string }> }): Promise<Metadata> {
  const { gameId } = await params;
  const [g, { t, locale, date }] = await Promise.all([getGameWithOdds(gameId), getI18n()]);
  if (!g) return { title: t("gm.notFound") };
  const week = gameWeekText(t, g.seasonType, g.week);
  const away = g.awayTeam.shortName ?? g.awayTeam.name;
  const home = g.homeTeam.shortName ?? g.homeTeam.name;
  const day = date(g.scheduledAt, { month: "short", day: "numeric" });
  const kickoff = date(g.scheduledAt, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
  const canonical = `/games/${g.id}`;
  // Search-intent titles that fit Google's display: before kickoff odds, prediction and TV channel (plus the
  // market favourite's chance, which no other result shows); during and after the game, the score first.
  const market = g.status === "FINAL" ? undefined : (await marketsFor([g.id], new Date())).get(g.id);
  // Spoiler-free SBGG+ members get a title without the score (browser tab, history, share sheet).
  if (hasResult(g.status) && (await getSpoilerFree())) {
    return buildPageMetadata({ title: [t("gm.titleSpoilerFree", { away, home, day }), t("gm.titleSpoilerFreeSuffix", { week })], description: t("gm.descSpoilerFree", { away: g.awayTeam.name, home: g.homeTeam.name, week }), canonical, locale });
  }
  const scores = { awayScore: g.awayScore, homeScore: g.homeScore };
  const titleParts = g.status === "FINAL"
    ? [t("gm.titleFinal", { away, home, day, ...scores }), t("gm.titleFinalSuffix"), t("gm.titleFinalSuffixShort")]
    : g.status === "LIVE"
      ? [t("gm.titleLive", { away, home, ...scores }), t("gm.titleLiveSuffix")]
      : [t("gm.titleScheduled", { away, home, day }), t("gm.titleScheduledSuffix"), market ? t("gm.titleMarket", { team: market.team, cents: market.cents }) : null];
  const description = g.status === "FINAL"
    ? t("gm.descFinal", { away: g.awayTeam.name, home: g.homeTeam.name, week, ...scores })
    : t("gm.descScheduled", { away: g.awayTeam.name, home: g.homeTeam.name, kickoff, tv: g.broadcast ? t("gm.descTv", { tv: g.broadcast }) : "", market: market ? t("gm.descMarket", { team: market.team, cents: market.cents }) : "" });
  return buildPageMetadata({
    title: titleParts,
    description,
    canonical,
    locale,
  });
}

/** "NFL Week 5" / "Preseason Week 2" in the reader's language. */
function gameWeekText(t: I18n["t"], seasonType?: string | null, week?: number | null): string {
  return seasonType === "PRE" ? t("gm.preWeek", { week: week ?? "" }) : t("weekPage.title", { week: week ?? "" });
}

export const revalidate = 30;

function normalizedName(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
}

export default async function GameCenterPage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const [game, full, user, injuries, predictionOptions, linkedArticles] = await Promise.all([
    getGameWithOdds(gameId), getGame(gameId), getSessionUser(), getInjuries(), getPredictionOptions(gameId),
    prisma.articleGame.findMany({ where: { gameId, article: { status: "PUBLISHED", publishedAt: { lte: new Date() } } }, include: { article: true }, orderBy: { createdAt: "asc" } }),
  ]);
  if (!game || !full) notFound();

  const gameInjuries = injuries.filter((i) => i.player?.teamId === game.homeTeamId || i.player?.teamId === game.awayTeamId);
  const markets = predictionOptions?.markets ?? [];
  const h2h = markets.find((m) => m.key === "h2h");
  const spreads = markets.find((m) => m.key === "spreads");
  const totals = markets.find((m) => m.key === "totals");

  const [liveCenter, i18n] = await Promise.all([getLiveCenterState(game.id), getI18n()]);
  const { t, kickoff, status: statusText, tag, href } = i18n;
  const weekTitle = gameWeekText(t, game.seasonType, game.week);
  const meta = buildSportsEventJsonLd({
    name: `${game.awayTeam.name} at ${game.homeTeam.name}`,
    url: absoluteSiteUrl(href(`/games/${game.id}`)),
    startDate: game.scheduledAt,
    status: game.status,
    venue: game.venue,
    homeTeam: { name: game.homeTeam.name, url: absoluteSiteUrl(href(`/nfl/teams/${game.homeTeam.slug}`)) },
    awayTeam: { name: game.awayTeam.name, url: absoluteSiteUrl(href(`/nfl/teams/${game.awayTeam.slug}`)) },
    description: hasResult(game.status)
      ? t("gm.descFinal", { away: game.awayTeam.name, home: game.homeTeam.name, week: weekTitle, awayScore: game.awayScore, homeScore: game.homeScore })
      : t("gm.descScheduled", {
        away: game.awayTeam.name,
        home: game.homeTeam.name,
        week: weekTitle,
        kickoff: kickoff(game.scheduledAt),
        tv: game.broadcast ? t("gm.descTv", { tv: game.broadcast }) : "",
        market: "",
      }),
    image: absoluteSiteUrl(`/games/${game.id}/opengraph-image`),
    league: game.league,
    week: game.week,
    seasonType: game.seasonType,
  });
  const awayShort = game.awayTeam.shortName;
  const homeShort = game.homeTeam.shortName;
  const confidenceText = (value: string) => (value === "LOW" || value === "MEDIUM" || value === "HIGH" ? t(`pred.conf.${value}`) : value);
  return (
    <div className="space-y-8">
      {meta ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(meta).replace(/</g, "\\u003c") }} /> : null}
      <Breadcrumbs items={[
        { label: t("common.home"), href: "/" },
        { label: t("common.nfl"), href: "/nfl" },
        { label: weekTitle, href: gameWeekHref(game.seasonType, game.week) },
        { label: t("gm.pageTitle", { away: awayShort, home: homeShort }) },
      ]} />

      <h1 className="font-display text-2xl font-bold tracking-tight text-brand-text sm:text-3xl">
        {t("gm.pageTitle", { away: game.awayTeam.name, home: game.homeTeam.name })}
      </h1>

      {/* scoreboard */}
      <section className="card yardlines relative overflow-hidden">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-4 sm:gap-8">
            <div className="text-center">
              <TeamBadge abbr={game.awayTeam.abbreviation} color={game.awayTeam.primaryColor} logoUrl={game.awayTeam.logoUrl} size="lg" />
              <p className="mt-2 max-w-28 text-sm font-medium text-brand-text">{game.awayTeam.name}</p>
            </div>
            <span className="scoreboard-num text-4xl text-brand-text sm:text-5xl">
              {hasResult(game.status) ? <Spoiler id={game.id}>{game.awayScore}</Spoiler> : "—"}
            </span>
            <span className="font-display text-lg text-brand-muted">@</span>
            <span className="scoreboard-num text-4xl text-brand-text sm:text-5xl">
              {hasResult(game.status) ? <Spoiler id={game.id}>{game.homeScore}</Spoiler> : "—"}
            </span>
            <div className="text-center">
              <TeamBadge abbr={game.homeTeam.abbreviation} color={game.homeTeam.primaryColor} logoUrl={game.homeTeam.logoUrl} size="lg" />
              <p className="mt-2 max-w-28 text-sm font-medium text-brand-text">{game.homeTeam.name}</p>
            </div>
          </div>
          <div className="flex flex-col items-center gap-2 text-center">
            <Badge tone={game.status === "LIVE" ? "red" : game.status === "FINAL" ? "slate" : "blue"}>{statusText(game.status)}</Badge>
            {game.status === "FINAL" && game.watchability ? <WatchRating value={game.watchability} label={t(watchLabelKey(game.watchability))} className="text-sm" /> : null}
            <p className="text-sm text-brand-muted">{weekTitle} · {kickoff(game.scheduledAt)}</p>
            <p className="text-xs text-brand-muted">{game.venue || game.homeTeam.stadium}{game.broadcast ? ` · ${game.broadcast}` : ""}</p>
            {predictionOptions && (predictionOptions.groups.length || predictionOptions.community.available) ? <Link href="#make-pick" className="btn-primary min-h-11">{t("gm.makePick")}</Link> : null}
          </div>
        </div>

        {/* quick odds */}
        {(h2h || spreads || totals) ? (
          <div className="mt-6 grid gap-2 border-t border-brand-border pt-4 sm:grid-cols-3">
            {h2h ? (
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{t("gm.moneyline", { book: h2h.bookmaker })}</p>
                <div className="flex gap-1.5">
                  <OddsCell price={h2h.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.awayTeam.name))?.price} label={game.awayTeam.abbreviation} />
                  <OddsCell price={h2h.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.homeTeam.name))?.price} label={game.homeTeam.abbreviation} />
                </div>
              </div>
            ) : null}
            {spreads ? (
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{t("gm.spread", { book: spreads.bookmaker })}</p>
                <div className="flex gap-1.5">
                  <OddsCell price={spreads.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.awayTeam.name))?.price} point={spreads.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.awayTeam.name))?.point} label={game.awayTeam.abbreviation} />
                  <OddsCell price={spreads.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.homeTeam.name))?.price} point={spreads.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.homeTeam.name))?.point} label={game.homeTeam.abbreviation} />
                </div>
              </div>
            ) : null}
            {totals ? (
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{t("gm.total", { book: totals.bookmaker })}</p>
                <div className="flex gap-1.5">
                  <OddsCell price={totals.outcomes.find((o) => o.name === "Over")?.price} point={totals.outcomes.find((o) => o.name === "Over")?.point} label={t("pred.over")} />
                  <OddsCell price={totals.outcomes.find((o) => o.name === "Under")?.price} point={totals.outcomes.find((o) => o.name === "Under")?.point} label={t("pred.under")} />
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <nav aria-label={t("gm.sectionsLabel")} className="sticky top-16 z-30 -mx-3 flex gap-1 overflow-x-auto border-y border-brand-border bg-brand-surface px-3 py-2 text-xs font-semibold md:top-24 md:mx-0 md:rounded-xl md:border" >
        {(["live", "plays", "stats", "players", "markets", "analysis"] as const).map((tab) => <a key={tab} href={`#${tab}`} className="whitespace-nowrap rounded-lg px-3 py-2 text-brand-primary hover:bg-brand-surface2">{t(`gm.tab.${tab}`)}</a>)}
        <Link href={`/widgets?widget=game&gameId=${game.id}`} className="ml-auto whitespace-nowrap rounded-lg px-3 py-2 text-brand-muted hover:bg-brand-surface2 hover:text-brand-primary">{t("gm.embed")}</Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <p className="text-sm"><Link href={`/nfl/matchups/${matchupSlug(game.awayTeam, game.homeTeam)}`} className="font-semibold text-brand-primary hover:underline">{t("gm.h2h", { away: awayShort, home: homeShort })}</Link></p>
          <SpoilerBlock when={hasResult(game.status)} id={game.id} title={t("ui.spoiler.hiddenTitle")} reveal={t("ui.spoiler.reveal")} contentClassName="space-y-8">
            {liveCenter ? <LiveCenter gameId={game.id} initial={liveCenter} home={game.homeTeam.abbreviation} away={game.awayTeam.abbreviation} /> : null}
            {game.status !== "FINAL" ? <LiveGamePoller gameId={game.id} home={game.homeTeam.abbreviation} away={game.awayTeam.abbreviation} /> : null}
            <div id="markets" className="scroll-mt-40 space-y-6">
              <ExternalMarkets gameId={game.id} />
              <RegionPartnerOffers
                placement="game_center"
                gameId={game.id}
                heading={t("gm.partners", { away: awayShort, home: homeShort })}
              />
            </div>
            {game.status === "SCHEDULED" && game.league.slug === "NFL" && squaresWindow(game.scheduledAt) ? <PoolPromo squaresGameId={game.id} /> : game.status !== "FINAL" ? <PoolPromo /> : null}
            {/* predictions tab */}
            <section>
              <SectionTitle sub={t("gm.predictionsSub")}>{t("gm.predictions")}</SectionTitle>
              {full.predictions.length === 0 ? (
                game.status === "FINAL"
                  ? <EmptyState title={t("gm.closedTitle")} body={t("gm.closedBody")} action={{ href: "/predict", label: t("gm.closedCta") }} />
                  : <EmptyState title={t("gm.noneTitle")} body={t("gm.noneBody")} action={{ href: "#make-pick", label: t("gm.makePick") }} />
              ) : (
                <div className="space-y-3">
                  {full.predictions.map((p) => (
                    <Link key={p.id} href={`/predictions/${p.id}`} className="card card-hover block">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-semibold text-brand-text">@{p.user.profile?.username ?? t("home.predictor")}</span>
                          <Badge tone={p.status === "SETTLED" ? (p.result === "WIN" ? "green" : p.result === "LOSS" ? "red" : "slate") : "blue"}>
                            {p.status === "SETTLED" ? (p.result === "WIN" || p.result === "LOSS" || p.result === "PUSH" ? t(`gm.result.${p.result}`) : p.result) : t("gm.pending")}
                          </Badge>
                        </div>
                        <span className="text-xs font-semibold text-brand-primary">{pickOddsLabel(p.oddsAtCreation, t)}</span>
                      </div>
                      <p className="mt-2 text-sm text-brand-text"><strong>{selectionLabel({ ...p, game }, t)}</strong></p>
                      {p.analysis ? <p className="mt-1 line-clamp-2 text-xs text-brand-muted">{p.analysis}</p> : null}
                      <p className="mt-2 text-xs text-brand-muted">{p.virtualUnits === 1 ? t("gm.unitOne", { conf: confidenceText(p.confidence) }) : t("gm.units", { n: p.virtualUnits, conf: confidenceText(p.confidence) })} · {p.publishedAt.toLocaleDateString(tag)}</p>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* stats */}
            <section id="stats" className="scroll-mt-40">
              <SectionTitle sub={t("gm.statsSub")}>{t("gm.statsTitle")}</SectionTitle>
              {liveCenter?.teamStats ? (
                // One set of numbers: the official box score from the game feed is shown in the game center above.
                <p className="text-sm text-brand-muted">{t("gm.boxNote")} <Link href="#live-center" className="font-semibold text-brand-primary hover:underline">{t("gm.boxLink")}</Link>.</p>
              ) : full.teamStats.length === 0 ? (
                <EmptyState title={t("gm.statsEmptyTitle")} body={t("gm.statsEmptyBody")} />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-brand-border">
                  <table className="w-full min-w-[620px] text-sm">
                    <thead className="bg-brand-surface">
                      <tr>
                        <th className="table-head px-4 py-2.5">{t("gm.col.team")}</th>
                        <th className="table-head px-4 py-2.5">{t("gm.col.total")}</th>
                        <th className="table-head px-4 py-2.5">{t("gm.col.pass")}</th>
                        <th className="table-head px-4 py-2.5">{t("gm.col.rush")}</th>
                        <th className="table-head px-4 py-2.5">{t("gm.col.to")}</th>
                        <th className="table-head px-4 py-2.5">{t("gm.col.first")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-border">
                      {full.teamStats.map((ts) => {
                        const team = ts.teamId === game.homeTeamId ? game.homeTeam : game.awayTeam;
                        return (
                          <tr key={ts.id}>
                            <td className="px-4 py-2.5 font-medium text-brand-text">{team.abbreviation}</td>
                            <td className="scoreboard-num px-4 py-2.5">{observedStat(ts.totalYards)}</td>
                            <td className="scoreboard-num px-4 py-2.5">{observedStat(ts.passYards)}</td>
                            <td className="scoreboard-num px-4 py-2.5">{observedStat(ts.rushYards)}</td>
                            <td className="scoreboard-num px-4 py-2.5">{observedStat(ts.turnovers)}</td>
                            <td className="scoreboard-num px-4 py-2.5">{observedStat(ts.firstDowns)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* players */}
            <section id="players" className="scroll-mt-40">
              <SectionTitle sub={t("gm.playersSub")}>{t("gm.playersTitle")}</SectionTitle>
              {full.playerStats.length === 0 ? (
                <EmptyState title={t("gm.playersEmpty")} />
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {full.playerStats
                    .filter((ps) => [ps.passingYards, ps.rushingYards, ps.receivingYards, ps.receptions, ps.passingTds, ps.interceptions, ps.fantasyPoints].some((value) => value != null && value !== 0))
                    .sort((a, b) => (b.fantasyPoints ?? 0) - (a.fantasyPoints ?? 0))
                    .slice(0, 12)
                    .map((ps) => (
                    <Card key={ps.id}>
                      <p className="text-sm font-semibold text-brand-text"><Link href={`/nfl/players/${ps.player.slug}`} className="hover:text-brand-primary">{ps.player.name}</Link> <span className="text-brand-muted">· {ps.player.position}</span></p>
                      <div className="mt-1.5 grid grid-cols-2 gap-1 text-xs text-brand-muted">
                        <span className="text-brand-text">{t("gm.p.pass", { yds: observedStat(ps.passingYards), td: observedStat(ps.passingTds) })}</span>
                        <span className="text-brand-text">{t("gm.p.int", { n: observedStat(ps.interceptions) })}</span>
                        <span className="text-brand-text">{t("gm.p.rush", { yds: observedStat(ps.rushingYards) })}</span>
                        <span className="text-brand-text">{t("gm.p.rec", { n: observedStat(ps.receptions), yds: observedStat(ps.receivingYards) })}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-brand-gold">{t("gm.p.fantasy", { n: observedStat(ps.fantasyPoints, 1) })}</p>
                    </Card>
                  ))}
                </div>
              )}
            </section>
            <section id="analysis" className="scroll-mt-40 space-y-3">
              <SectionTitle sub={t("gm.analysisSub")}>{t("gm.tab.analysis")}</SectionTitle>
              {linkedArticles.length ? <div className="grid gap-3 sm:grid-cols-2">{linkedArticles.map(({ article, role }) => <Link key={article.id} href={`/blog/${article.slug}`} className="card card-hover block"><Badge tone="blue">{role === "RECAP" || role === "PREVIEW" ? t(`gm.role.${role}`) : t("gm.role.ANALYSIS")}</Badge><h3 className="mt-2 font-display text-lg font-semibold">{article.title}</h3><p className="mt-2 text-sm text-brand-muted">{article.excerpt}</p></Link>)}</div> : <p className="text-sm text-brand-muted">{t("gm.analysisEmpty")}</p>}
            </section>
          </SpoilerBlock>
        </div>

        {/* sidebar */}
        <aside className="order-first space-y-6 lg:order-last" id="make-pick">
          <section>
            <SectionTitle sub={user ? t("gm.makeSubAuth") : t("gm.makeSubAnon")}>{t("gm.makePrediction")}</SectionTitle>
            {predictionOptions && (predictionOptions.groups.length || predictionOptions.community.available) ? (
              <PredictionBuilder authenticated={Boolean(user)} game={{ id: game.id, homeAbbr: game.homeTeam.abbreviation, awayAbbr: game.awayTeam.abbreviation }} options={predictionOptions} />
            ) : (
              <Card>
                <p className="font-display text-lg text-brand-text">{predictionOptions?.availability === "STALE" ? t("gm.refreshing") : game.status === "SCHEDULED" ? t("gm.notOpen") : t("gm.closed")}</p>
                <p className="mt-1 text-sm text-brand-muted">{predictionOptions?.reason ?? t("gm.noMarkets")}</p>
                <Link href="/predict" className="btn-secondary mt-4 min-h-11">{t("gm.openBoard")}</Link>
              </Card>
            )}
          </section>

          {gameInjuries.length ? (
            <section>
              <SectionTitle sub={t("gm.bothSides")}>{t("gm.injuries")}</SectionTitle>
              <div className="space-y-2">
                {gameInjuries.map((i) => (
                  <Card key={i.id} className="!p-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-brand-text">{i.player.name}</span>
                      <Badge tone={i.status === "OUT" ? "red" : "gold"}>{i.status === "OUT" || i.status === "DOUBTFUL" || i.status === "QUESTIONABLE" ? t(`inj.status.${i.status}`) : i.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-brand-muted">{i.player.team?.abbreviation} · {i.bodyPart || "—"}</p>
                  </Card>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <SectionTitle sub={t("gm.linksSub")}>{t("gm.links")}</SectionTitle>
            <div className="space-y-1 text-sm">
              <Link href={`/nfl/teams/${game.homeTeam.slug}`} className="block text-brand-primary hover:underline">{t("gm.teamLink", { team: game.homeTeam.name })}</Link>
              <Link href={`/nfl/teams/${game.awayTeam.slug}`} className="block text-brand-primary hover:underline">{t("gm.teamLink", { team: game.awayTeam.name })}</Link>
              <Link href={gameWeekHref(game.seasonType, game.week)} className="block text-brand-primary hover:underline">{t("gm.weekAll", { week: weekTitle })}</Link>
              <Link href={`${gameWeekHref(game.seasonType, game.week)}${game.seasonType === "PRE" ? "" : "/predictions"}`} className="block text-brand-primary hover:underline">{t("gm.weekPredictions", { week: weekTitle })}</Link>
              <Link href="/nfl/standings" className="block text-brand-primary hover:underline">{t("common.standings")}</Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
