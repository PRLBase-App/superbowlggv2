import Link from "next/link";
import { ArrowRight, Bitcoin, Radio } from "lucide-react";
import { kickoffDisplay } from "@sbgg/core";
import { TeamBadge } from "@/components/ui";
import { americanOdds } from "@/lib/quick-pick";
import type { SlateGame, SlateTeam } from "@/lib/prediction-data";
import type { SideMarket } from "@/lib/ticker";

function sideFor(team: SlateTeam, sides: SideMarket[]) {
  const names = [team.shortName, team.name, team.abbreviation].map((name) => name.toLowerCase());
  return sides.find((side) => names.includes(side.team.toLowerCase()) || team.name.toLowerCase().endsWith(side.team.toLowerCase())) ?? null;
}

/**
 * Scoreboard card with sportsbook moneyline and Polymarket prices for both teams, plus the two money
 * actions: trade this game (in-app, crypto) and open/fund an account.
 */
export function GameOddsCard({ game, sides, quarter, clock }: { game: SlateGame; sides: SideMarket[]; quarter?: number | null; clock?: string | null }) {
  const live = game.status === "LIVE";
  const rows = [
    { team: game.away, score: game.awayScore, odds: game.quick.away?.price ?? null },
    { team: game.home, score: game.homeScore, odds: game.quick.home?.price ?? null },
  ];
  const hasMarket = sides.length > 0;

  return (
    <article className={`card flex min-w-0 flex-col gap-3 !p-4 ${live ? "ring-1 ring-brand-danger/40" : ""}`}>
      <Link href={`/games/${game.id}${live ? "#live-center" : ""}`} className="flex items-center justify-between gap-2 text-xs font-semibold text-brand-muted hover:text-brand-text">
        {live ? <span className="flex items-center gap-1 text-brand-danger"><Radio className="h-3.5 w-3.5" />LIVE · Q{quarter ?? "–"} {clock ?? ""}</span> : <span>{kickoffDisplay(game.scheduledAt)}</span>}
        <span className="flex items-center gap-0.5">Game center<ArrowRight className="h-3.5 w-3.5" /></span>
      </Link>
      <div className="space-y-2">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 text-[11px] font-semibold uppercase tracking-wide text-brand-muted">
          <span>Team</span><span className="w-14 text-right">Odds</span><span className="w-16 text-right">Polymarket</span>
        </div>
        {rows.map(({ team, score, odds }) => {
          const market = sideFor(team, sides);
          return (
            <div key={team.abbreviation} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3">
              <span className="flex min-w-0 items-center gap-2">
                <TeamBadge abbr={team.abbreviation} color={team.primaryColor} logoUrl={team.logoUrl} size="sm" />
                <span className="truncate text-sm font-semibold text-brand-text">{team.shortName}</span>
                {live ? <span className="scoreboard-num ml-auto text-xl text-brand-text">{score}</span> : null}
              </span>
              <span className="w-14 text-right text-sm tabular-nums text-brand-text">{odds ? americanOdds(odds) : "—"}</span>
              <span className={`w-16 rounded-md px-1.5 py-0.5 text-right text-sm font-bold tabular-nums ${market ? "bg-brand-primary/10 text-brand-primary" : "text-brand-muted"}`}>{market ? `${market.cents}¢` : "—"}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-auto grid grid-cols-2 gap-2">
        {hasMarket
          ? <Link href={`/games/${game.id}#markets`} className="btn-primary inline-flex min-h-11 items-center justify-center gap-1 text-sm">{live ? "Trade live" : "Trade now"}<span className="hidden sm:inline"> with crypto</span></Link>
          : <Link href={`/games/${game.id}#make-pick`} className="btn-primary inline-flex min-h-11 items-center justify-center text-sm">Free pick</Link>}
        <Link href="/funds" className="btn-secondary inline-flex min-h-11 items-center justify-center gap-1 text-sm"><Bitcoin className="h-4 w-4" />Open account</Link>
      </div>
    </article>
  );
}

/** Explains the in-app crypto path once per page, next to the odds cards. */
export function CryptoTradingStrip() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-brand-primary/30 bg-brand-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold text-brand-text">Trade NFL games with crypto, right here</p>
        <p className="text-sm text-brand-muted">Sign in with email or Google, get a free wallet and fund it with USDC, USDT, ETH, SOL or BTC. Polymarket prices update live. 21+, eligible regions only.</p>
      </div>
      <Link href="/funds" className="btn-primary inline-flex min-h-11 shrink-0 items-center justify-center px-4 text-sm">Open account in 1 minute</Link>
    </div>
  );
}
