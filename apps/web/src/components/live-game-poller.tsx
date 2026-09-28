"use client";

import { useEffect, useRef, useState } from "react";

type Update = {
  id: string; type: string; quarter: string | null; clock: string | null;
  description: string | null; homeScore: number | null; awayScore: number | null;
  provider: string; sequence: number | null; correctedAt: string | null; observedAt: string;
};
type Snapshot = {
  status: string; quarter: number | null; clock: string | null;
  homeScore: number; awayScore: number; freshness: string;
  lastUpdatedAt: string | null; source: string; updates: Update[]; cursor: string | null;
};

export function mergeLiveUpdates<T extends { id: string; observedAt: string }>(previous: T[], incoming: T[]): T[] {
  const byId = new Map(previous.map((update) => [update.id, update]));
  for (const update of incoming) byId.set(update.id, update);
  return [...byId.values()].sort((a, b) => a.observedAt.localeCompare(b.observedAt) || a.id.localeCompare(b.id));
}

/** Public polling keeps live state useful without a browser WebSocket or account. */
export function LiveGamePoller({ gameId, home, away }: { gameId: string; home: string; away: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState(false);
  const cursorRef = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        let cursor = cursorRef.current;
        let latest: Snapshot | null = null;
        const incoming: Update[] = [];
        // NFL play-by-play commonly spans more than one API page. Drain the
        // cursor before rendering, then request only newer/corrected events.
        for (let page = 0; page < 10; page++) {
          const suffix = cursor ? `?after=${encodeURIComponent(cursor)}` : "";
          const response = await fetch(`/api/games/${encodeURIComponent(gameId)}/live${suffix}`, { cache: "no-store" });
          if (!response.ok) throw new Error("score unavailable");
          const data = await response.json() as Snapshot;
          latest = data;
          incoming.push(...data.updates);
          const nextCursor = data.cursor;
          if (!nextCursor || nextCursor === cursor || data.updates.length < 100) { cursor = nextCursor; break; }
          cursor = nextCursor;
        }
        if (alive && latest) {
          cursorRef.current = cursor;
          setSnapshot((previous) => ({ ...latest, updates: mergeLiveUpdates(previous?.updates ?? [], incoming) }));
          setError(false);
        }
      } catch { if (alive) setError(true); }
    };
    void tick();
    const timer = setInterval(() => { void tick(); }, 30_000);
    return () => { alive = false; clearInterval(timer); };
  }, [gameId]);

  const live = snapshot?.status === "LIVE";
  const freshness = error ? "Updates temporarily unavailable" : snapshot?.freshness ?? "Checking feed";
  const events = snapshot?.updates ?? [];
  const quarterGroups = new Map<string, Update[]>();
  for (const event of events) {
    const key = event.quarter ? `Quarter ${event.quarter}` : "Game updates";
    quarterGroups.set(key, [...(quarterGroups.get(key) ?? []), event]);
  }

  return <>
    {(live || snapshot?.status === "FINAL") ? <div className="sticky top-16 z-40 -mx-3 flex items-center justify-between gap-2 border-y border-brand-border bg-brand-surface px-3 py-2 text-sm shadow-sm md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:shadow-none" aria-live="polite" aria-atomic="true">
      <span className="font-semibold">{away} {snapshot?.awayScore} – {home} {snapshot?.homeScore}</span>
      <span className="text-xs text-brand-muted">{snapshot?.status === "FINAL" ? "Final" : `${snapshot?.quarter ? `Q${snapshot.quarter}` : "Live"}${snapshot?.clock ? ` · ${snapshot.clock}` : ""} · ${freshness}`}</span>
    </div> : null}
    <section id="live" className="scroll-mt-40 space-y-3" aria-label="Live game updates">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">Live updates</h2>
        <span className="text-xs text-brand-muted">{freshness}</span>
      </div>
      {snapshot?.lastUpdatedAt ? <p className="text-xs text-brand-muted">Last score update {new Date(snapshot.lastUpdatedAt).toLocaleString("en-US")} · {snapshot.source}</p> : null}
      {live && !events.length ? <p className="text-sm text-brand-muted">Score and clock updates appear here as they are observed. Scoring plays and players are shown only when verified play data is available.</p> : null}
      {snapshot?.status === "FINAL" && !events.some((event) => event.provider === "nflverse") ? <p className="text-sm text-brand-muted">Final score is available. Full play by play appears after nflverse publishes its postgame data, usually later than the live score.</p> : null}
      <div id="plays" className="scroll-mt-40 space-y-4">
        {[...quarterGroups.entries()].map(([quarter, rows]) => <section key={quarter} className="rounded-xl border border-brand-border bg-brand-surface p-4"><h3 className="mb-3 text-sm font-semibold">{quarter}</h3><ol className="space-y-3">{rows.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0)).map((event) => <li key={event.id} className="border-t border-brand-border pt-2 text-sm"><span className="font-medium">{event.clock ? `${event.clock} · ` : ""}{event.type === "SCORE_UPDATE" ? "Observed score update" : event.type}</span>{event.homeScore != null && event.awayScore != null ? ` · ${away} ${event.awayScore} – ${home} ${event.homeScore}` : ""}{event.description ? <p className="mt-1 text-brand-muted">{event.description}</p> : null}{event.correctedAt ? <span className="text-xs text-brand-muted">Corrected by provider</span> : null}</li>)}</ol></section>)}
      </div>
    </section>
  </>;
}
