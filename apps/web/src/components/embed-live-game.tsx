"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Radio } from "lucide-react";

type LiveSnapshot = {
  status: string;
  quarter: number | null;
  clock: string | null;
  homeScore: number;
  awayScore: number;
  freshness: string;
  updates: Array<{
    id: string;
    clock: string | null;
    quarter: string | null;
    type: string;
    description: string | null;
    observedAt: string;
  }>;
};

export interface EmbedGameTeam {
  name: string;
  shortName: string;
  abbreviation: string;
  primaryColor: string | null;
  logoUrl: string | null;
}

function MiniTeamMark({ team }: { team: EmbedGameTeam }) {
  return (
    <span
      className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-brand-border bg-brand-surface p-1"
      style={team.logoUrl ? undefined : { backgroundColor: team.primaryColor ?? "#1e293b" }}
    >
      {team.logoUrl ? (
        <Image src={team.logoUrl} alt="" width={32} height={32} className="h-full w-full object-contain" />
      ) : (
        <span className="text-xs font-bold text-white">{team.abbreviation}</span>
      )}
    </span>
  );
}

export function EmbedLiveGame({
  gameId,
  away,
  home,
  initialStatus,
  initialAwayScore,
  initialHomeScore,
  initialQuarter,
  initialClock,
  kickoffLabel,
  broadcast,
  market,
}: {
  gameId: string;
  away: EmbedGameTeam;
  home: EmbedGameTeam;
  initialStatus: string;
  initialAwayScore: number;
  initialHomeScore: number;
  initialQuarter: number | null;
  initialClock: string | null;
  kickoffLabel: string;
  broadcast: string | null;
  market: { team: string; cents: number } | null;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [awayScore, setAwayScore] = useState(initialAwayScore);
  const [homeScore, setHomeScore] = useState(initialHomeScore);
  const [quarter, setQuarter] = useState(initialQuarter);
  const [clock, setClock] = useState(initialClock);
  const [latestPlay, setLatestPlay] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch(`/api/games/${encodeURIComponent(gameId)}/live`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as LiveSnapshot;
        if (!active) return;
        setStatus(data.status);
        setAwayScore(data.awayScore);
        setHomeScore(data.homeScore);
        setQuarter(data.quarter);
        setClock(data.clock);
        const newest = [...(data.updates ?? [])].reverse().find((u) => u.description);
        if (newest?.description) {
          setLatestPlay(
            `${newest.quarter ? `Q${newest.quarter} ` : ""}${newest.clock ? `${newest.clock} · ` : ""}${newest.description}`,
          );
        }
      } catch {
        /* keep current snapshot */
      }
    };

    void poll();
    if (status === "FINAL") return () => { active = false; };
    const id = setInterval(() => {
      void poll();
    }, 20_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [gameId, status]);

  const showScores = status === "LIVE" || status === "FINAL";
  const statusLine =
    status === "LIVE"
      ? `${quarter ? `Q${quarter}` : "Live"}${clock ? ` · ${clock}` : ""}`
      : status === "FINAL"
        ? "Final"
        : `${kickoffLabel}${broadcast ? ` · ${broadcast}` : ""}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={status === "LIVE" ? "inline-flex items-center gap-1.5 font-bold text-brand-danger" : "font-semibold text-brand-muted"}>
          {status === "LIVE" ? <Radio className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" /> : null}
          {statusLine}
        </span>
        {market ? (
          <span className="rounded-full bg-brand-primary/10 px-2 py-0.5 text-[11px] font-bold text-brand-primary">
            Market: {market.team} {market.cents}%
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-brand-border bg-brand-surface2/60 p-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <MiniTeamMark team={away} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-brand-text">{away.shortName}</p>
            <p className="text-[11px] text-brand-muted">{away.abbreviation} · Away</p>
          </div>
        </div>

        <div className="scoreboard-num flex items-center gap-2 text-2xl font-bold text-brand-text">
          <span>{showScores ? awayScore : "—"}</span>
          <span className="text-sm text-brand-muted">:</span>
          <span>{showScores ? homeScore : "—"}</span>
        </div>

        <div className="flex min-w-0 items-center justify-end gap-2.5 text-right">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-brand-text">{home.shortName}</p>
            <p className="text-[11px] text-brand-muted">{home.abbreviation} · Home</p>
          </div>
          <MiniTeamMark team={home} />
        </div>
      </div>

      {latestPlay ? (
        <p className="line-clamp-2 rounded-lg border border-brand-border bg-brand-surface2/40 px-2.5 py-2 text-xs text-brand-muted">
          <strong className="text-brand-text">Latest:</strong> {latestPlay}
        </p>
      ) : null}
    </div>
  );
}
