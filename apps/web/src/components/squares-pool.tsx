import { parseSquaresPayouts, SQUARES_PERIODS } from "@sbgg/core";
import { SquaresBoard, type SquaresAxisView } from "@/components/squares-board";
import { cellOwnerName, getSquaresBoard, getSquaresCells, squaresAxes, squaresLocked, squaresResults, type SquaresAxis } from "@/lib/squares";
import type { I18n } from "@/i18n/translate";

/** Everything the pool page needs for a squares pool. */
export async function loadSquaresPool(poolId: string) {
  const [board, cells] = await Promise.all([getSquaresBoard(poolId), getSquaresCells(poolId)]);
  if (!board) return null;
  const { results, live } = squaresResults(board, cells);
  return { board, cells, axes: squaresAxes(board), results, live, locked: squaresLocked(board), drawn: Boolean(board.drawnAt), payouts: parseSquaresPayouts(board.payouts) };
}
export type SquaresPoolData = NonNullable<Awaited<ReturnType<typeof loadSquaresPool>>>;

function axisView(axis: SquaresAxis): SquaresAxisView {
  return { label: axis.label, logoUrl: axis.team?.logoUrl ?? null, color: axis.team?.primaryColor ?? null };
}

/** Hero lines: the game, the rules and where the board stands. */
export function squaresSummary(data: SquaresPoolData, { t, kickoff }: Pick<I18n, "t" | "kickoff">) {
  const { board, axes } = data;
  const game = board.game;
  const gameLine = board.superBowl
    ? game
      ? t("pools.squaresSuperBowlTeams", { afc: axes.column.label, nfc: axes.row.label, kickoff: kickoff(game.scheduledAt) })
      : t("pools.squaresSuperBowl")
    : game
      ? t("pools.squaresGame", { away: game.awayTeam.shortName, home: game.homeTeam.shortName, kickoff: kickoff(game.scheduledAt) })
      : "";
  const score = game ? `${game.awayTeam.abbreviation} ${game.awayScore} – ${game.homeScore} ${game.homeTeam.abbreviation}` : "";
  const status =
    game?.status === "FINAL"
      ? t("pools.squaresFinal", { score })
      : game?.status === "LIVE"
        ? t("pools.squaresLive", { score })
        : data.drawn
          ? t("pools.squaresDrawn")
          : board.superBowl && !game
            ? t("pools.squaresWaitingTeams")
            : t("pools.squaresOpen");
  const payouts = SQUARES_PERIODS.map((period) => `${t(`ui.squares.short.${period}`)} ${data.payouts[period]}%`).join(" · ");
  const rules = [t("pools.claimed", { count: data.cells.length }), t("pools.maxEach", { max: board.maxPerPlayer }), ...(board.reverse ? [t("pools.reverseOn")] : []), payouts].join(" · ");
  return { gameLine, status, rules };
}

/** Board, winners and players for a squares pool. */
export function SquaresPoolSections(props: {
  data: SquaresPoolData;
  code: string;
  i18n: Pick<I18n, "t">;
  meId: string | null;
  member: boolean;
  organizer: boolean;
  members: Array<{ userId: string; name: string }>;
}) {
  const { data, i18n: { t } } = props;
  const { board, axes, results } = data;
  const byPeriod = new Map(results.map((result) => [result.period, result]));
  const live = board.game?.status === "LIVE";

  // Players: members by account, organizer-entered names by name.
  const players = new Map<string, { name: string; userId: string | null; squares: number; wins: string[] }>();
  const keyFor = (row: { userId: string | null; guestName: string | null }) => (row.userId ? `u:${row.userId}` : `g:${(row.guestName ?? "").trim().toLowerCase()}`);
  for (const row of data.cells) {
    const key = keyFor(row);
    const player = players.get(key) ?? { name: cellOwnerName(row), userId: row.userId, squares: 0, wins: [] };
    player.squares += 1;
    players.set(key, player);
  }
  const cellOwner = new Map(data.cells.map((row) => [row.cell, keyFor(row)]));
  for (const result of results) {
    const label = t(`ui.squares.short.${result.period}`);
    const winner = players.get(cellOwner.get(result.cell) ?? "");
    if (winner) winner.wins.push(label);
    if (result.reverseCell !== null) players.get(cellOwner.get(result.reverseCell) ?? "")?.wins.push(`${label}↺`);
  }
  const playerRows = [...players.values()].sort((a, b) => b.wins.length - a.wins.length || b.squares - a.squares || a.name.localeCompare(b.name));

  return (
    <>
      <section id="board" aria-labelledby="squares-board" className="card scroll-mt-24 space-y-3">
        <h2 id="squares-board" className="font-display text-xl font-bold text-brand-text">{t("pools.board")}</h2>
        <SquaresBoard
          code={props.code}
          column={axisView(axes.column)}
          row={axisView(axes.row)}
          columnDigits={board.columnDigits}
          rowDigits={board.rowDigits}
          cells={data.cells.map((row) => ({ cell: row.cell, name: cellOwnerName(row), userId: row.userId }))}
          locked={data.locked}
          member={props.member}
          organizer={props.organizer}
          meId={props.meId}
          maxPerPlayer={board.maxPerPlayer}
          members={props.members}
          winners={results.map((result) => ({ period: result.period, cell: result.cell, reverseCell: result.reverseCell }))}
          live={data.live}
          refresh={!data.locked || live}
        />
      </section>

      <section aria-labelledby="squares-winners" className="card overflow-x-auto p-0">
        <h2 id="squares-winners" className="px-4 pt-4 font-display text-xl font-bold text-brand-text">{t("pools.winnersTitle")}</h2>
        <table className="mt-2 w-full min-w-[420px] text-left text-sm">
          <thead className="border-b border-brand-border text-xs uppercase tracking-wide text-brand-muted">
            <tr>
              <th scope="col" className="px-4 py-2">{t("pools.colPeriod")}</th>
              <th scope="col" className="px-4 py-2">{t("pools.colScore")}</th>
              <th scope="col" className="px-4 py-2">{t("pools.colWinner")}</th>
              {board.reverse ? <th scope="col" className="px-4 py-2">{t("pools.colReverse")}</th> : null}
              <th scope="col" className="px-4 py-2 text-right">{t("pools.colShare")}</th>
            </tr>
          </thead>
          <tbody>
            {SQUARES_PERIODS.map((period) => {
              const result = byPeriod.get(period);
              return (
                <tr key={period} className="border-b border-brand-border/60 last:border-0">
                  <th scope="row" className="px-4 py-2 font-medium text-brand-text">{t(`pools.period.${period}`)}</th>
                  <td className="px-4 py-2 tabular-nums text-brand-muted">{result ? `${axes.column.label} ${result.column} – ${axes.row.label} ${result.row}` : "–"}</td>
                  <td className={`px-4 py-2 ${result?.winner ? "font-semibold text-emerald-400" : "text-brand-muted"}`}>{result ? result.winner ?? t("pools.unclaimed") : "–"}</td>
                  {board.reverse ? <td className={`px-4 py-2 ${result?.reverseWinner ? "text-emerald-400" : "text-brand-muted"}`}>{result ? result.reverseWinner ?? t("pools.unclaimed") : "–"}</td> : null}
                  <td className="px-4 py-2 text-right tabular-nums text-brand-muted">{data.payouts[period]}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {results.length ? null : <p className="px-4 pb-4 pt-2 text-xs text-brand-muted">{t("pools.noWinnersYet")}</p>}
      </section>

      {playerRows.length ? (
        <section aria-labelledby="squares-players" className="card overflow-x-auto p-0">
          <h2 id="squares-players" className="px-4 pt-4 font-display text-xl font-bold text-brand-text">{t("pools.playersTitle")}</h2>
          <table className="mt-2 w-full min-w-[360px] text-left text-sm">
            <thead className="border-b border-brand-border text-xs uppercase tracking-wide text-brand-muted">
              <tr>
                <th scope="col" className="px-4 py-2">{t("pools.colPlayer")}</th>
                <th scope="col" className="px-4 py-2 text-right">{t("pools.colSquares")}</th>
                <th scope="col" className="px-4 py-2">{t("pools.colWins")}</th>
              </tr>
            </thead>
            <tbody>
              {playerRows.map((player) => (
                <tr key={`${player.userId ?? "g"}:${player.name}`} className={`border-b border-brand-border/60 last:border-0 ${player.userId && player.userId === props.meId ? "bg-brand-gold/10" : ""}`}>
                  <th scope="row" className="px-4 py-2 font-medium text-brand-text">{player.name}</th>
                  <td className="px-4 py-2 text-right tabular-nums text-brand-muted">{player.squares}</td>
                  <td className={`px-4 py-2 ${player.wins.length ? "font-semibold text-emerald-400" : "text-brand-muted"}`}>{player.wins.length ? player.wins.join(", ") : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </>
  );
}
