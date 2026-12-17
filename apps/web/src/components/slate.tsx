"use client";

import Link from "@/components/link";
import { Spoiler } from "@/components/spoiler";
import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Trophy } from "lucide-react";
import type { SlateGame } from "@/lib/prediction-data";
import type { TickerMarket } from "@/lib/ticker";
import { QuickPick, type QuickPickState } from "@/components/quick-pick";
import { useI18n } from "@/i18n/client";

const ET = "America/New_York";

function kickoffLabel(iso: string, tag: string, timeZone: string = ET): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString(tag, { weekday: "short", month: "short", day: "numeric", timeZone });
  const time = date.toLocaleTimeString(tag, { hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" });
  return `${day} · ${time}`;
}

export function SlateCard({ game, authenticated, onChange, compact = false, market }: {
  game: SlateGame;
  authenticated: boolean;
  onChange?: (gameId: string, state: QuickPickState) => void;
  compact?: boolean;
  market?: TickerMarket | null;
}) {
  const { t, tag, timeZone } = useI18n();
  const live = game.status === "LIVE";
  const final = game.status === "FINAL";
  return (
    <article className="card flex min-w-0 flex-col gap-3 !p-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-brand-muted">{game.seasonType === "POST" ? t("ui.slate.playoffs") : t("ui.slate.week", { week: game.week })} · {kickoffLabel(game.scheduledAt, tag, timeZone)}</span>
        <span className="flex items-center gap-1.5">
          {market ? <Link href={`/games/${game.id}#markets`} className="rounded-md bg-brand-primary/10 px-1.5 py-0.5 font-bold text-brand-primary hover:bg-brand-primary/20" title={t("ui.slate.priceTitle", { provider: market.provider === "DFLOW" ? "Kalshi via dFlow" : "Polymarket" })}>{live || final ? <Spoiler id={game.id}>{market.team} {market.cents}¢</Spoiler> : <>{market.team} {market.cents}¢{market.change ? (market.change > 0 ? " ▲" : " ▼") : ""}</>}</Link> : null}
          {live ? <span className="rounded-full bg-brand-danger/15 px-2 py-0.5 font-bold text-brand-danger">{t("ui.slate.live")}</span> : final ? <span className="rounded-full bg-brand-muted/15 px-2 py-0.5 font-bold text-brand-muted">{t("ui.slate.final")}</span> : null}
        </span>
      </div>
      <Link href={`/games/${game.id}`} className="flex items-center justify-between gap-2 text-sm font-semibold text-brand-text hover:text-brand-primary">
        <span className="truncate">{t("ui.slate.matchup", { away: game.away.name, home: game.home.name })}</span>
        {live || final ? <Spoiler id={game.id} className="scoreboard-num shrink-0 text-base">{game.awayScore}–{game.homeScore}</Spoiler> : null}
      </Link>
      <QuickPick game={game} authenticated={authenticated} onChange={onChange} compact={compact} />
      <div className="flex items-center justify-between border-t border-brand-border pt-2 text-xs">
        <Link href={`/games/${game.id}`} className="font-semibold text-brand-primary hover:underline">{t("ui.slate.gameCenter")}</Link>
        {game.status === "SCHEDULED" ? <Link href={`/predict?game=${encodeURIComponent(game.id)}`} className="text-brand-muted hover:text-brand-primary">{t("ui.slate.props")}</Link> : null}
      </div>
    </article>
  );
}

/** Weekly pick'em: every game of the current week with one-tap picks and progress. */
export function PickemSlate({ games, authenticated, title, markets = {} }: { games: SlateGame[]; authenticated: boolean; title: string; markets?: Record<string, TickerMarket> }) {
  const { t } = useI18n();
  const [states, setStates] = useState<Record<string, QuickPickState>>({});
  const onChange = useCallback((gameId: string, state: QuickPickState) => {
    setStates((current) => current[gameId]?.side === state.side && current[gameId]?.saved === state.saved ? current : { ...current, [gameId]: state });
  }, []);
  const pickable = useMemo(() => games.filter((game) => game.status === "SCHEDULED" && game.quick.availability !== "CLOSED"), [games]);
  const picked = Object.entries(states).filter(([id, state]) => state.side && pickable.some((game) => game.id === id));
  const onDevice = picked.filter(([, state]) => state.saved === "device").length;
  const total = pickable.length;
  const percent = total ? Math.round((picked.length / total) * 100) : 0;

  return (
    <section className="space-y-4" aria-label={title}>
      <div className="card flex flex-col gap-3 !p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-brand-text">{title}</h2>
          <p className="text-sm text-brand-muted">{t("ui.slate.tap")}</p>
        </div>
        <div className="min-w-48">
          <div className="flex items-center justify-between text-xs font-semibold text-brand-muted"><span>{t("ui.slate.picked", { picked: picked.length, total })}</span><span>{percent}%</span></div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-brand-surface2"><div className="h-full rounded-full bg-brand-primary transition-all" style={{ width: `${percent}%` }} /></div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {games.map((game) => <SlateCard key={game.id} game={game} authenticated={authenticated} onChange={onChange} market={markets[game.id] ?? null} />)}
      </div>
      {!authenticated && onDevice > 0 ? (
        <div className="sticky bottom-20 z-40 md:bottom-4">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-brand-primary/30 bg-brand-nav px-4 py-3 text-white shadow-2xl">
            <p className="text-sm"><strong>{onDevice === 1 ? t("ui.slate.savedOne") : t("ui.slate.savedMany", { count: onDevice })}</strong></p>
            <Link href="/auth/sign-up?next=%2Fpredict" className="btn-primary min-h-11 whitespace-nowrap">{t("ui.slate.join")} <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      ) : null}
      {authenticated && picked.length && picked.length === total ? (
        <p className="flex items-center justify-center gap-2 text-sm font-semibold text-brand-success"><Trophy className="h-4 w-4" /> {t("ui.slate.complete")} <Link href="/leaderboard/weekly" className="underline">{t("ui.slate.weekly")}</Link></p>
      ) : null}
    </section>
  );
}
