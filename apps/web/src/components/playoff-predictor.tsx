"use client";

import Link from "@/components/link";
import { useEffect, useMemo, useState } from "react";
import { playoffPicture, type PlayoffGame, type PlayoffSlot } from "@sbgg/core/src/nfl-playoffs";
import { TeamBadge } from "@/components/ui";
import { trackEvent } from "@/lib/pick-store";
import type { SeasonSchedule } from "@/lib/playoff-odds";
import { useI18n } from "@/i18n/client";

type Pick = "home" | "away";
type Team = SeasonSchedule["teams"][number];

const storageKey = (season: number) => `sbgg.predictor.${season}`;

function computeBracket(schedule: SeasonSchedule, picks: Record<string, Pick>) {
  const records = new Map(schedule.teams.map((t) => [t.id, { id: t.id, conference: t.conference, division: t.division, wins: t.wins, losses: t.losses, ties: t.ties }]));
  const games: PlayoffGame[] = schedule.played.slice();
  for (const game of schedule.remaining) {
    // Unpicked games go to the model favorite so the picture always covers the full season.
    const homeWins = (picks[game.id] ?? (game.homeWinProbability >= 0.5 ? "home" : "away")) === "home";
    records.get(homeWins ? game.homeTeamId : game.awayTeamId)!.wins += 1;
    records.get(homeWins ? game.awayTeamId : game.homeTeamId)!.losses += 1;
    games.push({ homeTeamId: game.homeTeamId, awayTeamId: game.awayTeamId, homeScore: homeWins ? 1 : 0, awayScore: homeWins ? 0 : 1 });
  }
  const conference = (name: "AFC" | "NFC") => playoffPicture([...records.values()].filter((t) => t.conference === name), games);
  return { records, AFC: conference("AFC"), NFC: conference("NFC") };
}

export function PlayoffPredictor({ schedule }: { schedule: SeasonSchedule }) {
  const { t } = useI18n();
  const teamById = useMemo(() => new Map(schedule.teams.map((t) => [t.id, t])), [schedule.teams]);
  const weeks = useMemo(() => [...new Set(schedule.remaining.map((g) => g.week))].sort((a, b) => a - b), [schedule.remaining]);
  const [week, setWeek] = useState(weeks[0] ?? 0);
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [loaded, setLoaded] = useState(false);
  const [tracked, setTracked] = useState(false);

  useEffect(() => {
    // Restore after hydration (server HTML has no picks); deferred so the first paint matches the server.
    const timer = window.setTimeout(() => {
      try {
        const saved = JSON.parse(window.localStorage.getItem(storageKey(schedule.season)) ?? "{}") as Record<string, Pick>;
        const open = new Set(schedule.remaining.map((g) => g.id));
        setPicks(Object.fromEntries(Object.entries(saved).filter(([id, side]) => open.has(id) && (side === "home" || side === "away"))));
      } catch { /* ignore broken storage */ }
      setLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [schedule.season, schedule.remaining]);

  useEffect(() => {
    if (!loaded) return;
    try { window.localStorage.setItem(storageKey(schedule.season), JSON.stringify(picks)); } catch { /* storage full or blocked */ }
  }, [picks, loaded, schedule.season]);

  const bracket = useMemo(() => computeBracket(schedule, picks), [schedule, picks]);
  const picked = Object.keys(picks).length;

  const choose = (gameId: string, side: Pick) => {
    setPicks((current) => {
      const next = { ...current };
      if (next[gameId] === side) delete next[gameId];
      else next[gameId] = side;
      return next;
    });
    if (!tracked) { trackEvent("predictor_pick", { week }); setTracked(true); }
  };
  const pickFavorites = () => setPicks((current) => ({ ...Object.fromEntries(schedule.remaining.filter((g) => g.week === week).map((g) => [g.id, g.homeWinProbability >= 0.5 ? "home" : "away"])), ...current }));

  if (!schedule.remaining.length) return <p className="card text-sm text-brand-muted"><Link href="/nfl/playoffs" className="font-semibold text-brand-primary hover:underline">{t("ui.predictor.seasonOver")}</Link></p>;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        {(["AFC", "NFC"] as const).map((conf) => (
          <section key={conf} className="card !p-4" aria-labelledby={`seeds-${conf}`}>
            <h2 id={`seeds-${conf}`} className="font-display text-lg font-semibold text-brand-text">{t("ui.predictor.seedsTitle", { conference: conf })}</h2>
            <SeedList slots={bracket[conf]} teamById={teamById} records={bracket.records} />
          </section>
        ))}
      </div>

      <section className="card space-y-3 !p-4" aria-labelledby="pick-games">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="pick-games" className="font-display text-lg font-semibold text-brand-text">{t("ui.predictor.pickTitle")}</h2>
          <p className="text-xs text-brand-muted">{t("ui.predictor.progress", { picked, total: schedule.remaining.length })}</p>
        </div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t("ui.predictor.weekLabel")}>
          {weeks.map((w) => (
            <button key={w} type="button" role="tab" aria-selected={w === week} onClick={() => setWeek(w)} className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${w === week ? "bg-brand-primary text-white" : "bg-brand-surface2 text-brand-muted hover:text-brand-text"}`}>{t("ui.predictor.week", { week: w })}</button>
          ))}
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {schedule.remaining.filter((g) => g.week === week).map((game) => {
            const away = teamById.get(game.awayTeamId)!;
            const home = teamById.get(game.homeTeamId)!;
            const pick = picks[game.id];
            const favorite: Pick = game.homeWinProbability >= 0.5 ? "home" : "away";
            return (
              <li key={game.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 rounded-xl border border-brand-border p-1.5">
                <TeamButton team={away} active={pick === "away"} projected={!pick && favorite === "away"} chance={1 - game.homeWinProbability} onClick={() => choose(game.id, "away")} />
                <span className="text-xs text-brand-muted">@</span>
                <TeamButton team={home} active={pick === "home"} projected={!pick && favorite === "home"} chance={game.homeWinProbability} onClick={() => choose(game.id, "home")} />
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={pickFavorites} className="btn-secondary text-sm">{t("ui.predictor.favorites", { week })}</button>
          <button type="button" onClick={() => setPicks({})} className="btn-secondary text-sm" disabled={!picked}>{t("ui.predictor.reset")}</button>
        </div>
      </section>
    </div>
  );
}

function TeamButton({ team, active, projected, chance, onClick }: { team: Team; active: boolean; projected: boolean; chance: number; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-h-11 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition ${active ? "bg-brand-primary text-white" : projected ? "border border-dashed border-brand-primary/50 bg-brand-surface2 text-brand-text" : "text-brand-muted hover:bg-brand-surface2 hover:text-brand-text"}`}
    >
      <TeamBadge abbr={team.abbreviation} color={team.primaryColor} logoUrl={team.logoUrl} size="sm" />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{team.shortName}</span>
        <span className={`block text-[11px] ${active ? "text-white/80" : "text-brand-muted"}`}>{t("ui.predictor.toWin", { percent: Math.round(chance * 100) })}</span>
      </span>
    </button>
  );
}

function SeedList({ slots, teamById, records }: { slots: PlayoffSlot[]; teamById: Map<string, Team>; records: Map<string, { wins: number; losses: number; ties: number }> }) {
  const { t, locale } = useI18n();
  if (!slots.length) return <p className="text-sm text-brand-muted">{t("ui.predictor.noData")}</p>;
  return (
    <ol className="mt-2 divide-y divide-brand-border">
      {slots.map((slot) => (
        <li key={`${slot.seed}-${slot.candidates.join()}`} className="flex items-center gap-3 py-2">
          <span className="scoreboard-num w-6 text-center text-lg text-brand-muted">{slot.seed}</span>
          <span className="min-w-0 flex-1">
            {slot.candidates.map((id) => {
              const team = teamById.get(id)!;
              const r = records.get(id)!;
              return (
                <span key={id} className="flex items-center gap-2">
                  <TeamBadge abbr={team.abbreviation} color={team.primaryColor} logoUrl={team.logoUrl} size="sm" />
                  <Link href={`/nfl/playoffs/scenarios/${team.slug}`} className="truncate text-sm font-semibold text-brand-text hover:text-brand-primary">{team.name}</Link>
                  <span className="scoreboard-num ml-auto text-sm text-brand-muted">{r.wins}-{r.losses}{r.ties ? `-${r.ties}` : ""}</span>
                </span>
              );
            })}
            {slot.candidates.length > 1 ? <span className="block text-xs text-brand-muted">{t("ui.predictor.tie", { reason: locale === "en" ? slot.reason : t("ui.predictor.unresolved") })}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
