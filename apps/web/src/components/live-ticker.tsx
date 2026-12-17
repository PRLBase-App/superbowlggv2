"use client";

import Link from "@/components/link";
import { useEffect, useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import type { TickerItem } from "@/lib/ticker";
import { americanOdds } from "@/lib/quick-pick";
import { useI18n } from "@/i18n/client";
import { Spoiler } from "@/components/spoiler";

const ET = "America/New_York";
const POLL_MS = 20_000;

function kickoffLabel(iso: string, tag: string, timeZone: string = ET): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString(tag, { weekday: "short", timeZone });
  const time = date.toLocaleTimeString(tag, { hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" });
  return `${day} ${time}`;
}

function Market({ item }: { item: TickerItem }) {
  if (!item.market) return null;
  const { team, cents, change } = item.market;
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-[#9dd3ff]">
      {team} {cents}¢
      {change ? change > 0 ? <span className="inline-flex items-center text-emerald-300"><TrendingUp className="h-3 w-3" />{change}</span> : <span className="inline-flex items-center text-rose-300"><TrendingDown className="h-3 w-3" />{Math.abs(change)}</span> : null}
    </span>
  );
}

function Item({ item }: { item: TickerItem }) {
  const { t, tag, timeZone } = useI18n();
  const scored = item.kind !== "next";
  return (
    <Link href={`/games/${item.gameId}`} className="inline-flex shrink-0 items-center gap-2 px-4 text-xs text-white/85 hover:text-white">
      {item.kind === "live" ? <span className="inline-flex items-center gap-1 font-bold text-rose-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />{t("ui.ticker.liveCaps")}</span> : null}
      {item.kind === "final" ? <span className="font-bold text-white/50">{t("ui.ticker.finalCaps")}</span> : null}
      {item.kind === "next" ? <span className="text-white/55">{kickoffLabel(item.kickoff, tag, timeZone)}</span> : null}
      <span className="font-bold tracking-wide">
        {item.away}{scored ? <Spoiler id={item.gameId} className="scoreboard-num mx-1">{item.awayScore}</Spoiler> : item.awayOdds ? <span className="mx-1 font-normal text-white/60">{americanOdds(item.awayOdds)}</span> : " "}
        <span className="text-white/40">@</span>{" "}
        {item.home}{scored ? <Spoiler id={item.gameId} className="scoreboard-num ml-1">{item.homeScore}</Spoiler> : item.homeOdds ? <span className="ml-1 font-normal text-white/60">{americanOdds(item.homeOdds)}</span> : null}
      </span>
      {item.kind === "live" && (item.period || item.clock) ? <span className="text-white/55">{item.period ? `Q${item.period}` : ""} {item.clock ?? ""}</span> : null}
      {scored && item.market ? <Spoiler id={item.gameId}><Market item={item} /></Spoiler> : <Market item={item} />}
      <span aria-hidden className="ml-2 text-white/20">|</span>
    </Link>
  );
}

/** Site-wide ticker: live scores, next kickoffs with best moneylines and prediction-market prices. */
export function LiveTicker() {
  const { t } = useI18n();
  const [items, setItems] = useState<TickerItem[] | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => fetch("/api/ticker", { cache: "no-store" }).then((r) => r.json()).then((body: { items?: TickerItem[] }) => { if (active) setItems(body.items ?? []); }).catch(() => undefined);
    void load();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void load(); }, POLL_MS);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const live = items?.some((item) => item.kind === "live");
  return (
    <div className="relative flex h-9 items-center overflow-hidden border-b border-white/10 bg-[#0d393a] text-white" aria-label={t("ui.ticker.label")}>
      <Link href={live ? "/nfl/scores" : "/predict"} className="relative z-10 flex h-full shrink-0 items-center gap-1.5 bg-[#0a2c2d] px-3 text-[11px] font-black uppercase tracking-[0.14em] text-[#9dd3ff] shadow-[8px_0_12px_rgba(10,44,45,0.9)]">
        {live ? <><span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />{t("ui.ticker.live")}</> : t("ui.ticker.odds")}
      </Link>
      <div className="ticker-viewport min-w-0 flex-1 overflow-hidden">
        {items === null ? <span className="px-4 text-xs text-white/50">{t("ui.ticker.loading")}</span> : items.length ? (
          <div className="ticker-track flex w-max" style={{ animationDuration: `${Math.max(30, items.length * 7)}s` }}>
            {[0, 1].map((copy) => <div key={copy} className="flex" aria-hidden={copy === 1}>{items.map((item) => <Item key={`${copy}-${item.gameId}`} item={item} />)}</div>)}
          </div>
        ) : <span className="px-4 text-xs text-white/50">{t("ui.ticker.none")} <Link href="/nfl/schedule" className="underline">{t("ui.ticker.schedule")}</Link></span>}
      </div>
      <Link href="/predict" className="relative z-10 hidden h-full shrink-0 items-center bg-brand-primary px-3 text-xs font-bold text-brand-on-primary md:flex">{t("ui.ticker.pickem")}</Link>
    </div>
  );
}
