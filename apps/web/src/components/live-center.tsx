"use client";

import { useEffect, useState } from "react";
import { Radio, Tv } from "lucide-react";
import type { LiveCenterState } from "@/lib/live-state";
import { MiniField } from "@/components/field-art";

const STAT_ORDER = ["Total Yards", "Passing", "Rushing", "1st Downs", "3rd down efficiency", "Turnovers", "Possession", "Penalties", "Sacks-Yards Lost", "Comp/Att"];

function WinProbabilityChart({ points, home, away }: { points: LiveCenterState["winProbability"]; home: string; away: string }) {
  if (points.length < 2) return null;
  const width = 400;
  const height = 120;
  const maxPlay = points.at(-1)!.play || 1;
  const path = points.map((point, index) => `${index ? "L" : "M"}${((point.play / maxPlay) * width).toFixed(1)},${(height - (point.homeWinPct / 100) * height).toFixed(1)}`).join(" ");
  const last = points.at(-1)!;
  return (
    <figure className="space-y-1">
      <figcaption className="flex justify-between text-xs font-semibold text-brand-muted"><span>Win probability</span><span>{home} {Math.round(last.homeWinPct)}% · {away} {Math.round(100 - last.homeWinPct)}%</span></figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-28 w-full rounded-lg bg-brand-surface2" role="img" aria-label={`Win probability: ${home} ${Math.round(last.homeWinPct)} percent`}>
        <line x1="0" x2={width} y1={height / 2} y2={height / 2} stroke="currentColor" className="text-brand-border" strokeDasharray="4 4" />
        <path d={`${path} L${width},${height} L0,${height} Z`} className="fill-brand-primary/15" />
        <path d={path} fill="none" className="stroke-brand-primary" strokeWidth="2.5" />
        <text x="4" y="12" className="fill-brand-muted text-[11px]">{home}</text>
        <text x="4" y={height - 4} className="fill-brand-muted text-[11px]">{away}</text>
      </svg>
    </figure>
  );
}

/** Live game center: field position, down & distance, last play, win probability and team stats. */
export function LiveCenter({ gameId, initial, home, away }: { gameId: string; initial: LiveCenterState; home: string; away: string }) {
  const [state, setState] = useState(initial);
  const live = state.status === "LIVE";

  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      fetch(`/api/games/${encodeURIComponent(gameId)}/state`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((next: LiveCenterState | null) => { if (next) setState(next); }).catch(() => undefined);
    }, 15_000);
    return () => clearInterval(timer);
  }, [gameId, live]);

  const hasSituation = state.ballOnHomeYard !== null || state.teamStats || state.winProbability.length > 1;
  if (!live && !hasSituation) {
    return state.broadcast ? <p className="flex items-center gap-2 text-sm text-brand-muted"><Tv className="h-4 w-4" /> TV: <strong className="text-brand-text">{state.broadcast}</strong></p> : null;
  }
  const statLabels = state.teamStats ? STAT_ORDER.filter((label) => state.teamStats!.home[label] || state.teamStats!.away[label]) : [];

  return (
    <section id="live-center" className="card scroll-mt-40 space-y-4 !p-4" aria-label="Live game center">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-brand-text">{live ? <Radio className="h-5 w-5 text-brand-danger" /> : null}{live ? "Live game center" : "Game center"}</h2>
        <p className="text-xs text-brand-muted">{state.broadcast ? <><Tv className="mr-1 inline h-3.5 w-3.5" />{state.broadcast} · </> : null}{live ? `Q${state.quarter ?? "–"} ${state.clock ?? ""}` : state.status === "FINAL" ? "Final" : ""}</p>
      </div>
      {live || state.ballOnHomeYard !== null ? (
        <div className="space-y-2">
          <MiniField yardLine={state.ballOnHomeYard} distance={state.distance} possession={state.possession} homeAbbr={home} awayAbbr={away} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-brand-text">{state.possession ? `${state.possession === "home" ? home : away} ball` : "Possession unavailable"}{state.downDistanceText ? ` · ${state.downDistanceText}` : state.down ? ` · ${state.down} & ${state.distance}` : ""}</span>
            {state.isRedZone ? <span className="rounded-full bg-brand-danger/15 px-2 py-0.5 text-xs font-bold text-brand-danger">RED ZONE</span> : null}
          </div>
          {state.lastPlayText ? <p className="rounded-lg bg-brand-surface2 p-3 text-sm text-brand-text"><span className="mr-1 text-xs font-bold uppercase text-brand-muted">Last play</span>{state.lastPlayText}</p> : null}
        </div>
      ) : null}
      <WinProbabilityChart points={state.winProbability} home={home} away={away} />
      {statLabels.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-xs text-brand-muted"><th className="py-1 text-left font-semibold">{away}</th><th className="py-1 text-center font-semibold">Team stats</th><th className="py-1 text-right font-semibold">{home}</th></tr></thead>
            <tbody className="divide-y divide-brand-border">
              {statLabels.map((label) => <tr key={label}><td className="scoreboard-num py-1.5 text-left">{state.teamStats!.away[label] ?? "—"}</td><td className="py-1.5 text-center text-xs text-brand-muted">{label}</td><td className="scoreboard-num py-1.5 text-right">{state.teamStats!.home[label] ?? "—"}</td></tr>)}
            </tbody>
          </table>
        </div>
      ) : null}
      <p className="text-[11px] text-brand-muted">Situation, plays and team stats from ESPN&apos;s public game feed; scores from our live score feed. Updates every 15 seconds during the game.</p>
    </section>
  );
}
