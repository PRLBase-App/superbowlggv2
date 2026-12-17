"use client";

import { useMemo, useState } from "react";
import { playoffRounds, championOf, chalkPicks, type BracketRound, type Seed } from "@/lib/cfb/playoff24";

/** Interactive 24-team bracket: the user picks winners round by round. Later rounds appear once the earlier round is complete. */
export function CfbBracket({ field }: { field: Seed[] }) {
  const [picks, setPicks] = useState<Record<string, string>>({});
  const rounds: BracketRound[] = useMemo(() => playoffRounds(field, picks), [field, picks]);
  const champion = championOf(rounds);
  const total = rounds.reduce((sum, round) => sum + round.games.length, 0);
  const made = Object.keys(picks).length;

  const pick = (gameId: string, teamId: string) => setPicks((current) => ({ ...current, [gameId]: teamId }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-secondary min-h-11" onClick={() => setPicks(chalkPicks(field))}>Fill with the seeding (chalk)</button>
        <button type="button" className="btn-secondary min-h-11" onClick={() => setPicks({})}>Reset picks</button>
        <p className="text-sm text-brand-muted">{made} of {total} games picked</p>
        {champion ? <p className="font-semibold text-brand-text">Champion in this bracket: {champion.name} (No. {champion.seed})</p> : null}
      </div>

      <div className="grid gap-6 overflow-x-auto xl:grid-cols-5">
        {rounds.map((round) => (
          <section key={round.key} className="min-w-[220px] space-y-3" aria-label={round.label}>
            <h3 className="font-display text-lg font-semibold text-brand-text">{round.label}</h3>
            {round.available ? round.games.map((game) => (
              <div key={game.id} className="card space-y-2 !p-3">
                {[game.a, game.b].map((team) => {
                  const won = game.winnerId === team.teamId;
                  return (
                    <button
                      key={team.teamId}
                      type="button"
                      onClick={() => pick(game.id, team.teamId)}
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${won ? "bg-brand-primary/15 font-semibold text-brand-text ring-1 ring-brand-primary" : "text-brand-text hover:bg-brand-surface2"}`}
                      aria-pressed={won}
                    >
                      <span><span className="scoreboard-num mr-2 text-xs text-brand-muted">{team.seed}</span>{team.name}</span>
                      {won ? <span aria-hidden>✓</span> : null}
                    </button>
                  );
                })}
              </div>
            )) : <p className="text-sm text-brand-muted">Pick every {rounds[rounds.findIndex((item) => item.key === round.key) - 1]?.label.toLowerCase() ?? "earlier"} game to unlock this round.</p>}
          </section>
        ))}
      </div>
    </div>
  );
}
