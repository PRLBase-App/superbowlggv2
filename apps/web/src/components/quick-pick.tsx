"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Loader2, Lock } from "lucide-react";
import type { SlateGame } from "@/lib/prediction-data";
import { americanOdds, impliedPercent, type QuickSide } from "@/lib/quick-pick";
import { onPicksChanged, publishQuickPick, readPendingPicks, savePendingPick, trackEvent } from "@/lib/pick-store";

export type QuickPickState = { side: QuickSide | null; saved: "server" | "device" | null };

function TeamMark({ team, size = 28 }: { team: SlateGame["home"]; size?: number }) {
  return (
    <span className="logo-tile inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-brand-border p-0.5" style={{ width: size + 6, height: size + 6, ...(team.logoUrl ? {} : { backgroundColor: team.primaryColor ?? "#1e293b" }) }}>
      {team.logoUrl ? <Image src={team.logoUrl} alt="" width={size} height={size} className="h-full w-full object-contain" /> : <span className="text-[11px] font-bold text-white">{team.abbreviation}</span>}
    </span>
  );
}

/**
 * One-tap moneyline pick. Signed-in users publish immediately with default confidence/units;
 * guests keep the pick on this device until they join (see PendingPicksPublisher).
 */
export function QuickPick({ game, authenticated, onChange, compact = false }: {
  game: SlateGame;
  authenticated: boolean;
  onChange?: (gameId: string, state: QuickPickState) => void;
  compact?: boolean;
}) {
  const [state, setState] = useState<QuickPickState>({ side: game.myPick, saved: game.myPick ? "server" : null });
  const [busy, setBusy] = useState<QuickSide | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The server marks games that already kicked off as CLOSED when it renders the slate.
  const kickoffPassed = game.status !== "SCHEDULED" || game.quick.availability === "CLOSED";
  const open = !kickoffPassed && game.quick.availability === "AVAILABLE" && game.quick.home && game.quick.away;

  useEffect(() => {
    if (authenticated || state.saved === "server") return;
    const sync = () => {
      const pending = readPendingPicks().find((pick) => pick.gameId === game.id);
      setState((current) => current.saved === "server" ? current : { side: pending?.side ?? null, saved: pending ? "device" : null });
    };
    sync();
    return onPicksChanged(sync);
  }, [authenticated, game.id, state.saved]);

  useEffect(() => { onChange?.(game.id, state); }, [game.id, onChange, state]);

  async function choose(side: QuickSide) {
    const option = side === "home" ? game.quick.home : game.quick.away;
    if (!option || busy || state.saved === "server") return;
    setError(null);
    const team = side === "home" ? game.home : game.away;
    if (!authenticated) {
      savePendingPick({ gameId: game.id, outcomeId: option.outcomeId, side, teamAbbr: team.abbreviation, kickoff: game.scheduledAt });
      setState({ side, saved: "device" });
      trackEvent("quick_pick", { mode: "guest", game_id: game.id, side });
      return;
    }
    setBusy(side);
    const result = await publishQuickPick({ gameId: game.id, outcomeId: option.outcomeId });
    setBusy(null);
    if (result.ok) {
      setState({ side, saved: "server" });
      trackEvent("prediction_published", { mode: "quick", game_id: game.id, side });
    } else {
      setError(result.code === "ODDS_STALE" || result.code === "OUTCOME_NOT_FOUND" ? "Prices just moved. Refresh the page to pick with current odds." : result.message);
    }
  }

  const sides: QuickSide[] = ["away", "home"];
  const consensus = game.consensus;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label={`Pick the winner: ${game.away.name} at ${game.home.name}`}>
        {sides.map((side) => {
          const team = side === "home" ? game.home : game.away;
          const option = side === "home" ? game.quick.home : game.quick.away;
          const chosen = state.side === side;
          const locked = state.saved === "server" && !chosen;
          const final = game.status === "FINAL" || game.status === "LIVE";
          return (
            <button
              key={side}
              type="button"
              disabled={!open || Boolean(busy) || locked}
              aria-pressed={chosen}
              onClick={() => void choose(side)}
              className={`group relative flex min-h-14 items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary disabled:cursor-not-allowed ${chosen ? "border-brand-primary bg-brand-primary text-brand-on-primary shadow-[0_8px_20px_rgba(62,125,213,0.25)]" : open ? "border-brand-border bg-brand-surface hover:border-brand-primary hover:bg-brand-primary/5" : "border-brand-border bg-brand-surface2 opacity-80"}`}
            >
              <TeamMark team={team} size={compact ? 22 : 28} />
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-sm font-bold ${chosen ? "" : "text-brand-text"}`}>{compact ? team.abbreviation : team.shortName}</span>
                <span className={`block text-[11px] ${chosen ? "text-brand-on-primary/80" : "text-brand-muted"}`}>
                  {final ? `${side === "home" ? game.homeScore : game.awayScore} pts` : option ? `${americanOdds(option.price)} · ${impliedPercent(option.price)}%` : side === "home" ? "Home" : "Away"}
                </span>
              </span>
              {busy === side ? <Loader2 className="h-4 w-4 animate-spin" /> : chosen ? <Check className="h-4 w-4" /> : !open ? <Lock className="h-3.5 w-3.5 text-brand-muted" /> : null}
            </button>
          );
        })}
      </div>
      {consensus ? (
        <div aria-label="Community consensus">
          <div className="flex h-1.5 overflow-hidden rounded-full bg-brand-surface2">
            <span className="bg-brand-secondary" style={{ width: `${Math.round((consensus.away / consensus.total) * 100)}%` }} />
            <span className="bg-brand-primary" style={{ width: `${Math.round((consensus.home / consensus.total) * 100)}%` }} />
          </div>
          <p className="mt-1 flex justify-between text-[11px] text-brand-muted">
            <span>{Math.round((consensus.away / consensus.total) * 100)}% {game.away.abbreviation}</span>
            <span>{consensus.total} community picks</span>
            <span>{Math.round((consensus.home / consensus.total) * 100)}% {game.home.abbreviation}</span>
          </p>
        </div>
      ) : null}
      {state.saved === "device" ? <p className="text-[11px] font-semibold text-brand-primary">Saved on this device · <Link href="/auth/sign-up?next=%2Fpredict" className="underline">join free to lock it in</Link></p> : null}
      {state.saved === "server" ? <p className="text-[11px] font-semibold text-brand-success">Locked in · settles automatically after the final</p> : null}
      {!open && !kickoffPassed && game.quick.reason ? <p className="text-[11px] text-brand-muted">{game.quick.reason}</p> : null}
      {error ? <p role="alert" className="text-[11px] font-semibold text-brand-danger">{error}</p> : null}
    </div>
  );
}
