import Link from "@/components/link";
import { Badge, TeamBadge, EmptyState } from "@/components/ui";
import { kickoffDisplay, gameStatusLabel } from "@sbgg/core";
import { gameWeekLabel } from "@/lib/season";
import type { PredictionOptionsResult } from "@/lib/prediction-options";
import { getI18n } from "@/i18n/server";
import type { I18n } from "@/i18n/translate";
import { Spoiler, WatchRating } from "@/components/spoiler";
import { hasResult, watchLabelKey } from "@/lib/spoiler";

type GameRow = {
  id: string;
  week: number;
  seasonType: string;
  scheduledAt: Date;
  status: string;
  venue: string | null;
  awayScore: number;
  homeScore: number;
  watchability?: number | null;
  awayTeam: { abbreviation: string; name: string; primaryColor: string | null; logoUrl: string | null; slug: string };
  homeTeam: { abbreviation: string; name: string; primaryColor: string | null; logoUrl: string | null; slug: string };
};

function statusTone(status: string): "red" | "slate" | "blue" {
  return status === "LIVE" ? "red" : status === "FINAL" ? "slate" : "blue";
}

function weekBadgeTone(seasonType: string): "indigo" | "slate" {
  return seasonType === "PRE" ? "indigo" : "slate";
}

function ScoreOrDash({ game, t }: { game: GameRow; t: I18n["t"] }) {
  if (!hasResult(game.status)) return <>—</>;
  return (
    <>
      <Spoiler id={game.id}>{`${game.awayScore} – ${game.homeScore}`}</Spoiler>
      {game.watchability ? <WatchRating value={game.watchability} label={t(watchLabelKey(game.watchability))} className="ml-2 align-middle" /> : null}
    </>
  );
}

/**
 * Responsive game list: stacked cards on mobile (no horizontal scroll),
 * a dense table from the sm breakpoint up.
 */
function americanOdds(price: number): string {
  return price >= 2 ? `+${Math.round((price - 1) * 100)}` : `${Math.round(-100 / (price - 1))}`;
}

function QuickPickOdds({ gameId, options, t }: { gameId: string; options?: PredictionOptionsResult; t: I18n["t"] }) {
  const outcomes = options?.markets[0]?.outcomes.slice(0, 2) ?? [];
  if (!outcomes.length) return <span className="text-xs text-brand-muted">{options?.availability === "STALE" ? t("games.oddsRefreshing") : t("games.notAvailable")}</span>;
  return (
    <div className="flex gap-1.5">
      {outcomes.map((outcome) => (
        <Link key={outcome.id} href={`/predict?game=${encodeURIComponent(gameId)}&outcome=${encodeURIComponent(outcome.id)}`} className="min-h-11 min-w-20 rounded-lg border border-brand-border bg-brand-surface2 px-2 py-1.5 text-left transition hover:border-brand-primary">
          <span className="block truncate text-[11px] font-semibold text-brand-muted">{outcome.name}</span>
          <span className="scoreboard-num text-xs text-brand-primary">{americanOdds(outcome.price)}</span>
        </Link>
      ))}
    </div>
  );
}

export async function GamesList({ games, showVenue = false, pickOptions = {} }: { games: GameRow[]; showVenue?: boolean; pickOptions?: Record<string, PredictionOptionsResult> }) {
  const i18n = await getI18n();
  const { t } = i18n;
  const en = i18n.locale === "en";
  const week = (game: GameRow) => (en ? gameWeekLabel(game.seasonType, game.week) : i18n.weekBadge(game.seasonType, game.week));
  const status = (game: GameRow) => (en ? gameStatusLabel(game.status) : i18n.status(game.status));
  const kickoff = (game: GameRow) => (en ? kickoffDisplay(game.scheduledAt) : i18n.kickoff(game.scheduledAt));
  if (games.length === 0) return <EmptyState title={t("games.emptyTitle")} body={t("games.emptyBody")} />;

  return (
    <>
      {/* Mobile: stacked cards */}
      <div className="space-y-3 sm:hidden">
        {games.map((game) => (
          <article key={game.id} className="card card-hover block">
            <div className="flex items-center justify-between gap-2">
              <Badge tone={weekBadgeTone(game.seasonType)}>{week(game)}</Badge>
              <Badge tone={statusTone(game.status)}>{status(game)}</Badge>
            </div>
            <Link href={`/games/${game.id}`} className="mt-3 flex items-center gap-3">
              <TeamBadge abbr={game.awayTeam.abbreviation} color={game.awayTeam.primaryColor} logoUrl={game.awayTeam.logoUrl} />
              <div className="min-w-0 flex-1 text-center">
                <p className="truncate text-sm font-semibold text-brand-text">{game.awayTeam.name} @ {game.homeTeam.name}</p>
                <p className="scoreboard-num text-lg text-brand-text"><ScoreOrDash game={game} t={t} /></p>
              </div>
              <TeamBadge abbr={game.homeTeam.abbreviation} color={game.homeTeam.primaryColor} logoUrl={game.homeTeam.logoUrl} />
            </Link>
            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-brand-muted">
              <span>{kickoff(game)}</span>
              {showVenue && game.venue ? <span className="truncate">{game.venue}</span> : null}
            </div>
            {game.status === "SCHEDULED" ? <div className="mt-3 border-t border-brand-border pt-3"><p className="label">{t("games.quickPick")}</p><QuickPickOdds gameId={game.id} options={pickOptions[game.id]} t={t} /></div> : null}
          </article>
        ))}
      </div>

      {/* Desktop: table */}
      <div className="hidden overflow-x-auto rounded-xl border border-brand-border sm:block">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-brand-surface">
            <tr>
              <th className="table-head px-4 py-3">{t("games.col.matchup")}</th>
              <th className="table-head hidden px-4 py-3 md:table-cell">{t("games.col.kickoff")}</th>
              {showVenue ? <th className="table-head hidden px-4 py-3 lg:table-cell">{t("games.col.venue")}</th> : null}
              <th className="table-head px-4 py-3">{t("games.col.score")}</th>
              <th className="table-head px-4 py-3">{t("games.col.status")}</th>
              <th className="table-head px-4 py-3">{t("games.quickPick")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {games.map((game) => (
              <tr key={game.id} className="transition-colors hover:bg-brand-surface">
                <td className="px-4 py-3">
                  <Link href={`/games/${game.id}`} className="flex items-center gap-3">
                    <TeamBadge abbr={game.awayTeam.abbreviation} color={game.awayTeam.primaryColor} logoUrl={game.awayTeam.logoUrl} />
                    <span className="text-brand-muted">@</span>
                    <TeamBadge abbr={game.homeTeam.abbreviation} color={game.homeTeam.primaryColor} logoUrl={game.homeTeam.logoUrl} />
                    <Badge tone={weekBadgeTone(game.seasonType)} className="ml-2">{week(game)}</Badge>
                  </Link>
                </td>
                <td className="hidden px-4 py-3 text-brand-muted md:table-cell">{kickoff(game)}</td>
                {showVenue ? <td className="hidden px-4 py-3 text-brand-muted lg:table-cell">{game.venue}</td> : null}
                <td className="scoreboard-num px-4 py-3 text-brand-text"><ScoreOrDash game={game} t={t} /></td>
                <td className="px-4 py-3">
                  <Badge tone={statusTone(game.status)}>{status(game)}</Badge>
                </td>
                <td className="px-4 py-3">{game.status === "SCHEDULED" ? <QuickPickOdds gameId={game.id} options={pickOptions[game.id]} t={t} /> : <span className="text-xs text-brand-muted">{t("games.closed")}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
