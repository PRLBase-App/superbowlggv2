"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { americanOdds } from "@/lib/quick-pick";
import type { EmbedScoresMode } from "@/lib/embed";
import type { TickerItem } from "@/lib/ticker";

function formatKickoff(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString("en-US", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  }) + " ET";
}

function statusBadge(item: TickerItem): { label: string; live: boolean; final: boolean } {
  if (item.status === "LIVE") {
    const q = item.period ? `Q${item.period}` : "LIVE";
    return { label: item.clock ? `${q} ${item.clock}` : q, live: true, final: false };
  }
  if (item.status === "FINAL") return { label: "FINAL", live: false, final: true };
  return { label: formatKickoff(item.kickoff), live: false, final: false };
}

export function EmbedLiveScores({
  initialItems,
  limit,
  mode,
}: {
  initialItems: TickerItem[];
  limit: number;
  mode: EmbedScoresMode;
}) {
  const [items, setItems] = useState<TickerItem[]>(initialItems);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch("/api/ticker", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: TickerItem[]; observedAt?: string };
        if (active && Array.isArray(data.items)) {
          setItems(data.items);
          if (data.observedAt) setUpdatedAt(data.observedAt);
        }
      } catch {
        /* keep latest rendered items */
      }
    };
    const id = setInterval(() => {
      void poll();
    }, 15_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const liveItems = items.filter((item) => item.status === "LIVE");
  const visible =
    mode === "live" && liveItems.length > 0
      ? liveItems.slice(0, limit)
      : items.slice(0, limit);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] text-brand-muted">
        <span>
          {mode === "live" && liveItems.length === 0
            ? "No live kickoffs right now — showing upcoming & recent games"
            : liveItems.length > 0
              ? `${liveItems.length} live game${liveItems.length === 1 ? "" : "s"} in progress`
              : "Upcoming & recent NFL slate"}
        </span>
        <span className="inline-flex items-center gap-1">
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          {updatedAt
            ? `Updated ${new Date(updatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} ET`
            : "15s live polling"}
        </span>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-brand-border bg-brand-surface2/60 p-4 text-center text-xs text-brand-muted">
          Schedule and live scores appear here automatically during active NFL weeks.
        </p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {visible.map((item) => {
            const badge = statusBadge(item);
            const showScore = item.status === "LIVE" || item.status === "FINAL";
            return (
              <a
                key={item.gameId}
                href={`https://superbowl.gg/games/${item.gameId}`}
                target="_blank"
                rel="noopener"
                className="group flex flex-col justify-between gap-2 rounded-xl border border-brand-border bg-brand-surface2/50 p-2.5 transition hover:border-brand-primary hover:bg-brand-primary/5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={
                      badge.live
                        ? "inline-flex items-center gap-1 font-bold text-brand-danger"
                        : badge.final
                          ? "font-semibold text-brand-muted"
                          : "font-medium text-brand-muted"
                    }
                  >
                    {badge.live ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-danger" /> : null}
                    {badge.label}
                  </span>
                  {item.market ? (
                    <span className="rounded bg-brand-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-brand-primary">
                      {item.market.team} {item.market.cents}%
                      {item.market.change ? ` (${item.market.change > 0 ? "+" : ""}${item.market.change})` : ""}
                    </span>
                  ) : null}
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-brand-text group-hover:text-brand-primary">{item.away}</span>
                    <span className="scoreboard-num font-bold text-brand-text">
                      {showScore ? item.awayScore : item.awayOdds ? americanOdds(item.awayOdds) : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-brand-text group-hover:text-brand-primary">{item.home}</span>
                    <span className="scoreboard-num font-bold text-brand-text">
                      {showScore ? item.homeScore : item.homeOdds ? americanOdds(item.homeOdds) : "—"}
                    </span>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
