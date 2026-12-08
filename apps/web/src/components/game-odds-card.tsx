import Link from "@/components/link";
import { ArrowRight, Radio } from "lucide-react";
import { TradeActions } from "@/components/trade-actions";
import { TeamBadge } from "@/components/ui";
import { Spoiler } from "@/components/spoiler";
import { americanOdds } from "@/lib/quick-pick";
import type { SlateGame, SlateTeam } from "@/lib/prediction-data";
import type { SideMarket } from "@/lib/ticker";
import { getI18n } from "@/i18n/server";

function sideFor(team: SlateTeam, sides: SideMarket[]) {
  const names = [team.shortName, team.name, team.abbreviation].map((name) => name.toLowerCase());
  return sides.find((side) => names.includes(side.team.toLowerCase()) || team.name.toLowerCase().endsWith(side.team.toLowerCase())) ?? null;
}

/**
 * Scoreboard card with sportsbook moneyline and Polymarket prices for both teams, plus the two money
 * actions: trade this game (in-app, crypto) and open/fund an account.
 */
export async function GameOddsCard({ game, sides, quarter, clock }: { game: SlateGame; sides: SideMarket[]; quarter?: number | null; clock?: string | null }) {
  const { t, kickoff } = await getI18n();
  const live = game.status === "LIVE";
  const rows = [
    { team: game.away, score: game.awayScore, odds: game.quick.away?.price ?? null },
    { team: game.home, score: game.homeScore, odds: game.quick.home?.price ?? null },
  ];
  const hasMarket = sides.length > 0;

  return (
    <article className={`card flex min-w-0 flex-col gap-3 !p-4 ${live ? "ring-1 ring-brand-danger/40" : ""}`}>
      <Link href={`/games/${game.id}${live ? "#live-center" : ""}`} className="flex items-center justify-between gap-2 text-xs font-semibold text-brand-muted hover:text-brand-text">
        {live ? <span className="flex items-center gap-1 text-brand-danger"><Radio className="h-3.5 w-3.5" />{t("common.live").toUpperCase()} · Q{quarter ?? "–"} {clock ?? ""}</span> : <span>{kickoff(game.scheduledAt)}</span>}
        <span className="flex items-center gap-0.5">{t("oddsCard.gameCenter")}<ArrowRight className="h-3.5 w-3.5" /></span>
      </Link>
      <div className="space-y-2">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
          <span>{t("oddsCard.team")}</span><span className="w-14 text-right">{t("oddsCard.odds")}</span><span className="w-16 text-right">Polymarket</span>
        </div>
        {rows.map(({ team, score, odds }) => {
          const market = sideFor(team, sides);
          return (
            <div key={team.abbreviation} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3">
              <span className="flex min-w-0 items-center gap-2">
                <TeamBadge abbr={team.abbreviation} color={team.primaryColor} logoUrl={team.logoUrl} size="sm" />
                <span className="truncate text-sm font-semibold text-brand-text">{team.shortName}</span>
                {live ? <Spoiler id={game.id} className="scoreboard-num ml-auto text-xl text-brand-text">{score}</Spoiler> : null}
              </span>
              {/* Live prices give the score away too. */}
              <span className="w-14 text-right text-sm tabular-nums text-brand-text">{odds ? live ? <Spoiler id={game.id}>{americanOdds(odds)}</Spoiler> : americanOdds(odds) : "—"}</span>
              <span className={`w-16 rounded-md px-1.5 py-0.5 text-right text-sm font-bold tabular-nums ${market ? "bg-brand-primary/10 text-brand-primary" : "text-brand-muted"}`}>{market ? live ? <Spoiler id={game.id}>{`${market.cents}¢`}</Spoiler> : `${market.cents}¢` : "—"}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-auto"><TradeActions gameId={game.id} live={live} hasMarket={hasMarket} /></div>
    </article>
  );
}

/** Explains the in-app crypto path where trading is offered, the free contest elsewhere. */
export { RegionStrip as CryptoTradingStrip } from "@/components/trade-actions";
