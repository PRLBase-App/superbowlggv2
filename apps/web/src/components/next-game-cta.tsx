import Link from "@/components/link";
import { ArrowRight, BarChart3, Radio } from "lucide-react";
import { prisma } from "@sbgg/db";
import { getSlateGames } from "@/lib/prediction-data";
import { marketsFor } from "@/lib/ticker";
import { getSessionUser } from "@/lib/session";
import { QuickPick } from "@/components/quick-pick";
import { MarketActionLabel, StickyGameBar } from "@/components/trade-actions";
import { getI18n } from "@/i18n/server";
import { Spoiler } from "@/components/spoiler";

const ET = "America/New_York";

function kickoff(iso: string, tag = "en-US", timeZone = ET): string {
  const date = new Date(iso);
  return `${date.toLocaleDateString(tag, { weekday: "short", month: "short", day: "numeric", timeZone })} · ${date.toLocaleTimeString(tag, { hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" })}`;
}

/**
 * Conversion module for high-traffic pages (team, standings, scores, players): the team's next or live game
 * with a one-tap pick, the live prediction-market price and links into the game center and markets.
 * Renders a fixed mobile CTA bar as well when `sticky` is set.
 */
export async function NextGameCta({ teamId, sticky = false, heading }: { teamId: string; sticky?: boolean; heading?: string }) {
  const now = new Date();
  const next = await prisma.game.findFirst({
    where: { OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }], status: { in: ["LIVE", "SCHEDULED"] }, scheduledAt: { gt: new Date(now.getTime() - 5 * 3_600_000) } },
    orderBy: { scheduledAt: "asc" },
    select: { id: true },
  });
  if (!next) return null;
  const [user, [game], markets, { t, tag, timeZone }] = await Promise.all([getSessionUser(), getSlateGames({ gameIds: [next.id], now }), marketsFor([next.id], now), getI18n()]);
  if (!game) return null;
  const market = markets.get(game.id);
  const live = game.status === "LIVE";
  const title = heading ?? (live ? t("nextGame.liveNow") : game.seasonType === "POST" ? t("nextGame.playoff") : t("nextGame.week", { week: game.week }));

  return (
    <>
      <section className="card mb-6 overflow-hidden !p-0" aria-label={title}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border bg-brand-surface2 px-4 py-2.5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-brand-primary">{live ? <Radio className="h-4 w-4 text-brand-danger" /> : null}{title}</p>
          <p className="text-xs font-semibold text-brand-muted">{live ? <>{game.away.abbreviation} <Spoiler id={game.id}>{`${game.awayScore} – ${game.homeScore}`}</Spoiler> {game.home.abbreviation}</> : kickoff(game.scheduledAt, tag, timeZone)}</p>
        </div>
        <div className="grid gap-4 p-4 md:grid-cols-[1fr_auto] md:items-center">
          <div className="min-w-0 space-y-2">
            <Link href={`/games/${game.id}`} className="block truncate font-display text-lg font-semibold text-brand-text hover:text-brand-primary">{t("keygames.matchup", { away: game.away.name, home: game.home.name })}</Link>
            <QuickPick game={game} authenticated={Boolean(user)} />
          </div>
          <div className="flex flex-col gap-2 md:w-60">
            {market ? (
              <Link href={`/games/${game.id}#markets`} className="flex items-center justify-between rounded-xl border border-brand-primary/30 bg-brand-primary/5 px-3 py-2.5 transition hover:border-brand-primary">
                <span><span className="block text-[11px] font-bold uppercase tracking-wide text-brand-primary">{market.provider === "DFLOW" ? "Kalshi via dFlow" : "Polymarket"}</span><span className="text-sm font-semibold text-brand-text">{live ? <Spoiler id={game.id}>{market.team} {market.cents}¢</Spoiler> : <>{market.team} {market.cents}¢{market.change ? <span className={market.change > 0 ? "text-brand-success" : "text-brand-danger"}> {market.change > 0 ? "▲" : "▼"}{Math.abs(market.change)}</span> : null}</>}</span></span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-primary"><BarChart3 className="h-4 w-4" /><MarketActionLabel /></span>
              </Link>
            ) : null}
            <Link href={`/games/${game.id}`} className="btn-secondary min-h-11 justify-center">{live ? t("nextGame.openLive") : t("nextGame.center")} <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>
      {sticky ? (
        <StickyGameBar gameId={game.id} live={live} hasMarket={Boolean(market)} market={market ? live ? <Spoiler id={game.id}>{`${market.team} ${market.cents}¢`}</Spoiler> : `${market.team} ${market.cents}¢` : null}
          label={live ? <>{t("keygames.live")} {game.away.abbreviation} <Spoiler id={game.id}>{`${game.awayScore}–${game.homeScore}`}</Spoiler> {game.home.abbreviation}</> : `${game.away.abbreviation} @ ${game.home.abbreviation} · ${kickoff(game.scheduledAt, tag, timeZone).split(" · ")[1]}`} />
      ) : null}
    </>
  );
}

/** Strip of the most relevant open games (live first) for league-wide pages such as standings and scores. */
export async function KeyGamesStrip({ title: titleProp, limit = 3 }: { title?: string; limit?: number }) {
  const { t, tag, timeZone } = await getI18n();
  const title = titleProp ?? t("keygames.title");
  const now = new Date();
  const [liveIds, nextIds] = await Promise.all([
    prisma.game.findMany({ where: { status: "LIVE", seasonType: { not: "PRE" } }, orderBy: { scheduledAt: "asc" }, select: { id: true }, take: limit }),
    prisma.game.findMany({ where: { status: "SCHEDULED", scheduledAt: { gt: now }, seasonType: { not: "PRE" } }, orderBy: { scheduledAt: "asc" }, select: { id: true }, take: limit }),
  ]);
  const ids = [...liveIds, ...nextIds].slice(0, limit);
  if (!ids.length) return null;
  const [user, games, markets] = await Promise.all([getSessionUser(), getSlateGames({ gameIds: ids.map(({ id }) => id), now }), marketsFor(ids.map(({ id }) => id), now)]);
  return (
    <section className="mb-6" aria-label={title}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-brand-text">{title}</h2>
        <Link href="/predict" className="text-sm font-bold text-brand-primary hover:underline">{t("keygames.pickAll")}</Link>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {games.map((game) => {
          const market = markets.get(game.id);
          return (
            <article key={game.id} className="card min-w-0 space-y-3 !p-4">
              <div className="flex items-center justify-between text-xs"><span className="font-semibold text-brand-muted">{game.status === "LIVE" ? t("keygames.live") : kickoff(game.scheduledAt, tag, timeZone)}</span>{market ? <Link href={`/games/${game.id}#markets`} className="rounded-md bg-brand-primary/10 px-1.5 py-0.5 font-bold text-brand-primary">{market.team} {market.cents}¢</Link> : null}</div>
              <Link href={`/games/${game.id}`} className="block truncate text-sm font-semibold text-brand-text hover:text-brand-primary">{t("keygames.matchup", { away: game.away.name, home: game.home.name })}</Link>
              <QuickPick game={game} authenticated={Boolean(user)} compact />
            </article>
          );
        })}
      </div>
    </section>
  );
}
