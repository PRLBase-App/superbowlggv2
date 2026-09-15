"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TeamBadge } from "@/components/ui";
import {
  formatGb,
  formatPct,
  gamesBehind,
  pct,
  sortStandings,
  type StandingRow,
} from "@/lib/standings";

type SortKey = "team" | "wins" | "losses" | "ties" | "pct" | "gb" | "pointsFor" | "pointsAgainst" | "streak";

const COLUMNS: { key: SortKey; label: string; numeric?: boolean; hideOnMobile?: boolean }[] = [
  { key: "team", label: "Team" },
  { key: "wins", label: "W", numeric: true },
  { key: "losses", label: "L", numeric: true },
  { key: "ties", label: "T", numeric: true },
  { key: "pct", label: "PCT", numeric: true },
  { key: "gb", label: "GB", numeric: true },
  { key: "pointsFor", label: "PF", numeric: true, hideOnMobile: true },
  { key: "pointsAgainst", label: "PA", numeric: true, hideOnMobile: true },
  { key: "streak", label: "Strk", numeric: true, hideOnMobile: true },
];

export function StandingsTable({
  standings,
  mode,
  showPlayoffLine = false,
  showDivision = false,
}: {
  standings: StandingRow[];
  mode: "conference" | "division";
  showPlayoffLine?: boolean;
  showDivision?: boolean;
}) {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const leader = useMemo(() => sortStandings(standings)[0], [standings]);

  const divisionLeaders = useMemo(() => {
    const ids = new Set<string>();
    if (mode !== "conference") return ids;
    const byDiv = new Map<string, StandingRow[]>();
    for (const s of standings) {
      const key = s.team.division;
      if (!key) continue;
      if (!byDiv.has(key)) byDiv.set(key, []);
      byDiv.get(key)!.push(s);
    }
    for (const rows of byDiv.values()) {
      const top = sortStandings(rows)[0];
      if (top) ids.add(top.id);
    }
    return ids;
  }, [standings, mode]);

  const rows = useMemo(() => {
    const withMeta = standings.map((s) => ({
      s,
      pctVal: pct(s.wins, s.losses, s.ties),
      gbVal: leader ? gamesBehind(s.wins, s.losses, s.ties, leader.wins, leader.losses, leader.ties) : 0,
    }));
    if (!sortKey) return withMeta;
    const dir = sortDir === "asc" ? 1 : -1;
    return [...withMeta].sort((a, b) => {
      switch (sortKey) {
        case "team":
          return dir * a.s.team.name.localeCompare(b.s.team.name);
        case "wins":
          return dir * (a.s.wins - b.s.wins);
        case "losses":
          return dir * (a.s.losses - b.s.losses);
        case "ties":
          return dir * (a.s.ties - b.s.ties);
        case "pct":
          return dir * (a.pctVal - b.pctVal);
        case "gb":
          return dir * (a.gbVal - b.gbVal);
        case "pointsFor":
          return dir * (a.s.pointsFor - b.s.pointsFor);
        case "pointsAgainst":
          return dir * (a.s.pointsAgainst - b.s.pointsAgainst);
        case "streak":
          return dir * (a.s.streak ?? "").localeCompare(b.s.streak ?? "");
        default:
          return 0;
      }
    });
  }, [standings, leader, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir(key === "team" ? "asc" : "desc");
    } else {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    }
  }

  const showCut = showPlayoffLine && mode === "conference" && sortKey === null && rows.length > 7;

  return (
    <div>
      <table className="w-full text-sm">
        <thead className="bg-brand-surface/60">
          <tr>
            {COLUMNS.map((col) => (
              <th
                key={col.key}
                aria-sort={
                  sortKey === col.key ? (sortDir === "asc" ? "ascending" : "descending") : undefined
                }
                className={`table-head px-2 py-2 ${col.numeric ? "text-right" : ""} ${col.key === "team" ? "px-4" : ""} ${col.hideOnMobile ? "hidden sm:table-cell" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => toggleSort(col.key)}
                  className={`inline-flex items-center gap-1 hover:text-brand-primary ${col.numeric ? "flex-row-reverse" : ""}`}
                  aria-label={`Sort by ${col.label}`}
                >
                  {col.label}
                  <span aria-hidden="true" className="inline-block w-3 text-center text-[10px] text-brand-muted">
                    {sortKey === col.key ? (sortDir === "desc" ? "▼" : "▲") : ""}
                  </span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-border">
          {rows.map(({ s, pctVal, gbVal }, index) => {
            const isLeader = mode === "conference" && Boolean(s.team.division) && divisionLeaders.has(s.id);
            const inPlayoffs = showPlayoffLine && mode === "conference" && sortKey === null && index < 7;
            const streakUpper = s.streak?.toUpperCase();
            const streakTone = streakUpper?.startsWith("W")
              ? "text-brand-success"
              : streakUpper?.startsWith("L")
                ? "text-brand-danger"
                : "text-brand-muted";
            const row = (
              <tr key={s.id} className={`hover:bg-brand-surface ${inPlayoffs ? "font-semibold" : ""}`}>
                <td className="px-4 py-2.5">
                  <Link href={`/nfl/teams/${s.team.slug}`} className="flex items-center gap-2.5">
                    <TeamBadge
                      abbr={s.team.abbreviation}
                      color={s.team.primaryColor}
                      logoUrl={s.team.logoUrl}
                      size="sm"
                    />
                    <span className="font-medium text-brand-text">{s.team.name}</span>
                    {showDivision && s.team.division ? (
                      <span className="rounded-full bg-brand-surface2 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-muted">
                        {s.team.division}
                      </span>
                    ) : null}
                    {isLeader ? (
                      <span className="rounded-full bg-brand-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-primary">
                        Div Leader
                      </span>
                    ) : null}
                  </Link>
                </td>
                <td className="scoreboard-num px-2 py-2.5 text-right">{s.wins}</td>
                <td className="scoreboard-num px-2 py-2.5 text-right">{s.losses}</td>
                <td className="scoreboard-num px-2 py-2.5 text-right">{s.ties}</td>
                <td className="scoreboard-num px-2 py-2.5 text-right">{formatPct(pctVal)}</td>
                <td className="scoreboard-num px-2 py-2.5 text-right text-brand-muted">{formatGb(gbVal)}</td>
                <td className="scoreboard-num hidden px-4 py-2.5 text-right text-brand-muted sm:table-cell">
                  {s.pointsFor}
                </td>
                <td className="scoreboard-num hidden px-4 py-2.5 text-right text-brand-muted sm:table-cell">
                  {s.pointsAgainst}
                </td>
                <td className={`hidden px-4 py-2.5 text-right text-xs font-bold sm:table-cell ${streakTone}`}>
                  {s.streak ?? "—"}
                </td>
              </tr>
            );
            if (showCut && index === 6) {
              return [
                row,
                <tr key={`${s.id}-cut`} className="bg-brand-surface/60">
                  <td colSpan={9} className="border-y-2 border-brand-primary px-4 py-1 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-brand-primary">
                    Playoff Cut
                  </td>
                </tr>,
              ];
            }
            return row;
          })}
        </tbody>
      </table>
    </div>
  );
}
