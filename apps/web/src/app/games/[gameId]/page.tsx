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
import { kickoffDisplay, gameStatusLabel } from "@sbgg/core";
import { gameWeekHref, gameWeekTitle } from "@/lib/season";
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

export async function generateMetadata({ params }: { params: Promise<{ gameId: string }> }): Promise<Metadata> {
  const { gameId } = await params;
  const g = await getGameWithOdds(gameId);
  if (!g) return { title: "Game not found" };
  const weekTitle = gameWeekTitle(g.seasonType, g.week);
  const away = g.awayTeam.shortName ?? g.awayTeam.name;
  const home = g.homeTeam.shortName ?? g.homeTeam.name;
  const day = g.scheduledAt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
  const kickoff = g.scheduledAt.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  // Search-intent titles that fit Google's display: before kickoff odds, prediction and TV channel (plus the
  // market favourite's chance, which no other result shows); during and after the game, the score first.
  const market = g.status === "FINAL" ? undefined : (await marketsFor([g.id], new Date())).get(g.id);
  // Spoiler-free SBGG+ members get a title without the score (browser tab, history, share sheet).
  if (hasResult(g.status) && (await getSpoilerFree())) {
    return buildPageMetadata({ title: [`${away} vs ${home} (${day})`, ` · ${weekTitle}`], description: `${g.awayTeam.name} at ${g.homeTeam.name}, ${weekTitle}.`, canonical: `/games/${g.id}` });
  }
  const titleParts = g.status === "FINAL"
    ? [`${away} vs ${home} Final Score (${day}): ${g.awayScore}-${g.homeScore}`, " Recap & Box Score", " Recap"]
    : g.status === "LIVE"
      ? [`${away} vs ${home} Live Score: ${g.awayScore}-${g.homeScore}`, " · Live Odds & Stats"]
      : [`${away} vs ${home} (${day}): Odds, Prediction`, " & TV Channel", market ? ` · ${market.team} ${market.cents}%` : null];
  const description = g.status === "FINAL"
    ? `${g.awayTeam.name} ${g.awayScore}, ${g.homeTeam.name} ${g.homeScore} (${weekTitle}). Final score, scoring plays, win probability, box score and player stats.`
    : `${g.awayTeam.name} at ${g.homeTeam.name}, ${kickoff} ET${g.broadcast ? ` on ${g.broadcast}` : ""}.${market ? ` Polymarket: ${market.team} ${market.cents}% to win.` : ""} Live odds, free one-tap pick and live game center.`;
  return buildPageMetadata({
    title: titleParts,
    description,
    canonical: `/games/${g.id}`,
  });
}

export const revalidate = 30;

function normalizedName(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
}

function schemaEventStatus(status: string): string {
  if (status === "LIVE") return "https://schema.org/EventInProgress";
  if (status === "FINAL") return "https://schema.org/EventCompleted";
  if (status === "CANCELLED") return "https://schema.org/EventCancelled";
  if (status === "POSTPONED" || status === "SUSPENDED") return "https://schema.org/EventPostponed";
  return "https://schema.org/EventScheduled";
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

  const locationName = game.venue || game.homeTeam.stadium;
  const meta = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: `${game.awayTeam.name} at ${game.homeTeam.name}`,
    startDate: game.scheduledAt.toISOString(),
    ...(locationName ? { location: { "@type": "StadiumOrArena", name: locationName } } : {}),
    homeTeam: { "@type": "SportsTeam", name: game.homeTeam.name },
    awayTeam: { "@type": "SportsTeam", name: game.awayTeam.name },
    eventStatus: schemaEventStatus(game.status),
  };

  const [liveCenter, { t }] = await Promise.all([getLiveCenterState(game.id), getI18n()]);
  return (
    <div className="space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(meta) }} />
      <Breadcrumbs items={[
        { label: "Home", href: "/" },
        { label: "NFL", href: "/nfl" },
        { label: gameWeekTitle(game.seasonType, game.week), href: gameWeekHref(game.seasonType, game.week) },
        { label: `${game.awayTeam.shortName} vs ${game.homeTeam.shortName}` },
      ]} />

      <h1 className="font-display text-2xl font-bold tracking-tight text-brand-text sm:text-3xl">
        {game.awayTeam.name} vs {game.homeTeam.name}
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
            <Badge tone={game.status === "LIVE" ? "red" : game.status === "FINAL" ? "slate" : "blue"}>{gameStatusLabel(game.status)}</Badge>
            {game.status === "FINAL" && game.watchability ? <WatchRating value={game.watchability} label={t(watchLabelKey(game.watchability))} className="text-sm" /> : null}
            <p className="text-sm text-brand-muted">{gameWeekTitle(game.seasonType, game.week)} · {kickoffDisplay(game.scheduledAt)}</p>
            <p className="text-xs text-brand-muted">{game.venue || game.homeTeam.stadium}{game.broadcast ? ` · ${game.broadcast}` : ""}</p>
            {predictionOptions && (predictionOptions.groups.length || predictionOptions.community.available) ? <Link href="#make-pick" className="btn-primary min-h-11">Make a pick</Link> : null}
          </div>
        </div>

        {/* quick odds */}
        {(h2h || spreads || totals) ? (
          <div className="mt-6 grid gap-2 border-t border-brand-border pt-4 sm:grid-cols-3">
            {h2h ? (
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">Moneyline · {h2h.bookmaker}</p>
                <div className="flex gap-1.5">
                  <OddsCell price={h2h.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.awayTeam.name))?.price} label={game.awayTeam.abbreviation} />
                  <OddsCell price={h2h.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.homeTeam.name))?.price} label={game.homeTeam.abbreviation} />
                </div>
              </div>
            ) : null}
            {spreads ? (
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">Spread · {spreads.bookmaker}</p>
                <div className="flex gap-1.5">
                  <OddsCell price={spreads.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.awayTeam.name))?.price} point={spreads.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.awayTeam.name))?.point} label={game.awayTeam.abbreviation} />
                  <OddsCell price={spreads.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.homeTeam.name))?.price} point={spreads.outcomes.find((o) => normalizedName(o.name) === normalizedName(game.homeTeam.name))?.point} label={game.homeTeam.abbreviation} />
                </div>
              </div>
            ) : null}
            {totals ? (
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">Total · {totals.bookmaker}</p>
                <div className="flex gap-1.5">
                  <OddsCell price={totals.outcomes.find((o) => o.name === "Over")?.price} point={totals.outcomes.find((o) => o.name === "Over")?.point} label="Over" />
                  <OddsCell price={totals.outcomes.find((o) => o.name === "Under")?.price} point={totals.outcomes.find((o) => o.name === "Under")?.point} label="Under" />
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <nav aria-label="Game center sections" className="sticky top-16 z-30 -mx-3 flex gap-1 overflow-x-auto border-y border-brand-border bg-brand-surface px-3 py-2 text-xs font-semibold md:top-24 md:mx-0 md:rounded-xl md:border" >
        {["Live", "Plays", "Stats", "Players", "Markets", "Analysis"].map((tab) => <a key={tab} href={`#${tab.toLowerCase()}`} className="whitespace-nowrap rounded-lg px-3 py-2 text-brand-primary hover:bg-brand-surface2">{tab}</a>)}
        <Link href={`/widgets?widget=game&gameId=${game.id}`} className="ml-auto whitespace-nowrap rounded-lg px-3 py-2 text-brand-muted hover:bg-brand-surface2 hover:text-brand-primary">Embed live widget</Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <p className="text-sm"><Link href={`/nfl/matchups/${matchupSlug(game.awayTeam, game.homeTeam)}`} className="font-semibold text-brand-primary hover:underline">{game.awayTeam.shortName} vs {game.homeTeam.shortName}: head-to-head history since 1999 →</Link></p>
          <SpoilerBlock when={hasResult(game.status)} id={game.id} title={t("ui.spoiler.hiddenTitle")} reveal={t("ui.spoiler.reveal")} contentClassName="space-y-8">
            {liveCenter ? <LiveCenter gameId={game.id} initial={liveCenter} home={game.homeTeam.abbreviation} away={game.awayTeam.abbreviation} /> : null}
            {game.status !== "FINAL" ? <LiveGamePoller gameId={game.id} home={game.homeTeam.abbreviation} away={game.awayTeam.abbreviation} /> : null}
            <div id="markets" className="scroll-mt-40 space-y-6">
              <ExternalMarkets gameId={game.id} />
              <RegionPartnerOffers
                placement="game_center"
                gameId={game.id}
                heading={`Play ${game.awayTeam.shortName} vs ${game.homeTeam.shortName} picks & odds`}
              />
            </div>
            {game.status === "SCHEDULED" && game.league.slug === "NFL" && squaresWindow(game.scheduledAt) ? <PoolPromo squaresGameId={game.id} /> : game.status !== "FINAL" ? <PoolPromo /> : null}
            {/* predictions tab */}
            <section>
              <SectionTitle sub="Community picks on this game">Predictions</SectionTitle>
              {full.predictions.length === 0 ? (
                game.status === "FINAL"
                  ? <EmptyState title="Picks are closed for this game" body="See this week's open games and make your picks before kickoff." action={{ href: "/predict", label: "Pick this week's games" }} />
                  : <EmptyState title="No predictions yet" body="Be the first to publish a pick on this game." action={{ href: "#make-pick", label: "Make a pick" }} />
              ) : (
                <div className="space-y-3">
                  {full.predictions.map((p) => (
                    <Link key={p.id} href={`/predictions/${p.id}`} className="card card-hover block">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-semibold text-brand-text">@{p.user.profile?.username ?? "predictor"}</span>
                          <Badge tone={p.status === "SETTLED" ? (p.result === "WIN" ? "green" : p.result === "LOSS" ? "red" : "slate") : "blue"}>
                            {p.status === "SETTLED" ? p.result : "Pending"}
                          </Badge>
                        </div>
                        <span className="text-xs font-semibold text-brand-primary">{pickOddsLabel(p.oddsAtCreation)}</span>
                      </div>
                      <p className="mt-2 text-sm text-brand-text"><strong>{selectionLabel({ ...p, game })}</strong></p>
                      {p.analysis ? <p className="mt-1 line-clamp-2 text-xs text-brand-muted">{p.analysis}</p> : null}
                      <p className="mt-2 text-xs text-brand-muted">{p.virtualUnits} unit{p.virtualUnits !== 1 ? "s" : ""} · {p.confidence} confidence · {p.publishedAt.toLocaleDateString()}</p>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* stats */}
            <section id="stats" className="scroll-mt-40">
              <SectionTitle sub="Team performance in this game">Stats</SectionTitle>
              {liveCenter?.teamStats ? (
                // One set of numbers: the official box score from the game feed is shown in the game center above.
                <p className="text-sm text-brand-muted">Official team stats from the box score are in the <Link href="#live-center" className="font-semibold text-brand-primary hover:underline">game center above</Link>.</p>
              ) : full.teamStats.length === 0 ? (
                <EmptyState title="Stats appear after the final whistle" body="Full box score lands when the game settles." />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-brand-border">
                  <table className="w-full min-w-[620px] text-sm">
                    <thead className="bg-brand-surface">
                      <tr>
                        <th className="table-head px-4 py-2.5">Team</th>
                        <th className="table-head px-4 py-2.5">Total Yds</th>
                        <th className="table-head px-4 py-2.5">Pass</th>
                        <th className="table-head px-4 py-2.5">Rush</th>
                        <th className="table-head px-4 py-2.5">TO</th>
                        <th className="table-head px-4 py-2.5">1st D</th>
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
              <SectionTitle sub="Key player game stats">Players</SectionTitle>
              {full.playerStats.length === 0 ? (
                <EmptyState title="No player stats yet" />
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
                        <span>Pass: <strong className="text-brand-text">{observedStat(ps.passingYards)} yds / {observedStat(ps.passingTds)} TD</strong></span>
                        <span>INT: <strong className="text-brand-text">{observedStat(ps.interceptions)}</strong></span>
                        <span>Rush: <strong className="text-brand-text">{observedStat(ps.rushingYards)} yds</strong></span>
                        <span>Rec: <strong className="text-brand-text">{observedStat(ps.receptions)} / {observedStat(ps.receivingYards)} yds</strong></span>
                      </div>
                      <p className="mt-1.5 text-xs text-brand-gold">Fantasy: {observedStat(ps.fantasyPoints, 1)} pts</p>
                    </Card>
                  ))}
                </div>
              )}
            </section>
            <section id="analysis" className="scroll-mt-40 space-y-3">
              <SectionTitle sub="Source-backed game coverage">Analysis</SectionTitle>
              {linkedArticles.length ? <div className="grid gap-3 sm:grid-cols-2">{linkedArticles.map(({ article, role }) => <Link key={article.id} href={`/blog/${article.slug}`} className="card card-hover block"><Badge tone="blue">{role === "RECAP" ? "Recap" : role === "PREVIEW" ? "Preview" : "Analysis"}</Badge><h3 className="mt-2 font-display text-lg font-semibold">{article.title}</h3><p className="mt-2 text-sm text-brand-muted">{article.excerpt}</p></Link>)}</div> : <p className="text-sm text-brand-muted">Preview and recap links appear when verified analysis is published.</p>}
            </section>
          </SpoilerBlock>
        </div>

        {/* sidebar */}
        <aside className="order-first space-y-6 lg:order-last" id="make-pick">
          <section>
            <SectionTitle sub={user ? "Provider-checked again when you publish" : "Choose now, then join or sign in without losing this pick"}>Make a prediction</SectionTitle>
            {predictionOptions && (predictionOptions.groups.length || predictionOptions.community.available) ? (
              <PredictionBuilder authenticated={Boolean(user)} game={{ id: game.id, homeAbbr: game.homeTeam.abbreviation, awayAbbr: game.awayTeam.abbreviation }} options={predictionOptions} />
            ) : (
              <Card>
                <p className="font-display text-lg text-brand-text">{predictionOptions?.availability === "STALE" ? "Odds are refreshing" : game.status === "SCHEDULED" ? "Picks are not open yet" : "Picks are closed"}</p>
                <p className="mt-1 text-sm text-brand-muted">{predictionOptions?.reason ?? "Verified prediction markets are unavailable for this game."}</p>
                <Link href="/predict" className="btn-secondary mt-4 min-h-11">Open the pick board</Link>
              </Card>
            )}
          </section>

          {gameInjuries.length ? (
            <section>
              <SectionTitle sub="Both sides">Injury Report</SectionTitle>
              <div className="space-y-2">
                {gameInjuries.map((i) => (
                  <Card key={i.id} className="!p-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-brand-text">{i.player.name}</span>
                      <Badge tone={i.status === "OUT" ? "red" : "gold"}>{i.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-brand-muted">{i.player.team?.abbreviation} · {i.bodyPart || "—"}</p>
                  </Card>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <SectionTitle sub="Context">Links</SectionTitle>
            <div className="space-y-1 text-sm">
              <Link href={`/nfl/teams/${game.homeTeam.slug}`} className="block text-brand-primary hover:underline">{game.homeTeam.name} — schedule & stats</Link>
              <Link href={`/nfl/teams/${game.awayTeam.slug}`} className="block text-brand-primary hover:underline">{game.awayTeam.name} — schedule & stats</Link>
              <Link href={gameWeekHref(game.seasonType, game.week)} className="block text-brand-primary hover:underline">{gameWeekTitle(game.seasonType, game.week)} — all games</Link>
              <Link href={`${gameWeekHref(game.seasonType, game.week)}${game.seasonType === "PRE" ? "" : "/predictions"}`} className="block text-brand-primary hover:underline">{gameWeekTitle(game.seasonType, game.week)} predictions</Link>
              <Link href="/nfl/standings" className="block text-brand-primary hover:underline">NFL standings</Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
