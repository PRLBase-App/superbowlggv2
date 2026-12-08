import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "@/components/link";
import { PrintButton } from "@/components/pool-actions";
import { BRACKET_SLOTS, bracketResults, slotRound, SQUARES_PERIODS } from "@sbgg/core";
import { loadSquaresPool, squaresSummary, type SquaresPoolData } from "@/components/squares-pool";
import { getPlusStatus } from "@/lib/plus/membership";
import { bracketWindow, getPlayoffField, getPool, loadBracketResults, poolStandings } from "@/lib/pools";
import { getSession } from "@/lib/session";
import { getI18n } from "@/i18n/server";
import type { I18n } from "@/i18n/translate";
import { cellOwnerName } from "@/lib/squares";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

const PRINT_CSS = "@media print { header, footer, .no-print { display: none !important; } body { background: #fff !important; color: #000 !important; } .print-sheet, .print-sheet * { color: #000 !important; background: transparent !important; border-color: #999 !important; } }";

/** Printable squares board with names, digits and winners. */
function squaresSheet(data: SquaresPoolData, i18n: Pick<I18n, "t" | "kickoff">) {
  const { t } = i18n;
  const summary = squaresSummary(data, i18n);
  const names = new Map(data.cells.map((row) => [row.cell, cellOwnerName(row)]));
  const winning = new Map<number, string[]>();
  for (const result of data.results) {
    const label = t(`ui.squares.short.${result.period}`);
    winning.set(result.cell, [...(winning.get(result.cell) ?? []), label]);
    if (result.reverseCell !== null) winning.set(result.reverseCell, [...(winning.get(result.reverseCell) ?? []), `${label}↺`]);
  }
  const drawn = data.board.columnDigits.length === 10 && data.board.rowDigits.length === 10;
  const byPeriod = new Map(data.results.map((result) => [result.period, result]));
  return (
    <>
      {summary.gameLine ? <p className="text-sm font-semibold">{summary.gameLine}</p> : null}
      <p className="text-xs text-brand-muted">{summary.rules}</p>
      <table className="w-full table-fixed border-collapse text-center text-[10px]">
        <thead>
          <tr>
            <th className="w-16 border border-brand-border p-1 text-left">{data.axes.row.label} ↓ / {data.axes.column.label} →</th>
            {Array.from({ length: 10 }, (_, column) => <th key={column} className="border border-brand-border p-1 text-sm">{drawn ? data.board.columnDigits[column] : ""}</th>)}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 10 }, (_, row) => (
            <tr key={row}>
              <th className="border border-brand-border p-1 text-sm">{drawn ? data.board.rowDigits[row] : ""}</th>
              {Array.from({ length: 10 }, (_, column) => {
                const cell = row * 10 + column;
                const tags = winning.get(cell);
                return (
                  <td key={cell} className={`h-12 break-words border border-brand-border p-0.5 align-middle ${tags ? "font-bold" : ""}`}>
                    {names.get(cell) ?? ""}
                    {tags ? <div>★ {tags.join(" ")}</div> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-brand-border">
            <th className="px-1.5 py-1">{t("pools.colPeriod")}</th>
            <th className="px-1.5 py-1">{t("pools.colScore")}</th>
            <th className="px-1.5 py-1">{t("pools.colWinner")}</th>
            {data.board.reverse ? <th className="px-1.5 py-1">{t("pools.colReverse")}</th> : null}
            <th className="px-1.5 py-1 text-right">{t("pools.colShare")}</th>
          </tr>
        </thead>
        <tbody>
          {SQUARES_PERIODS.map((period) => {
            const result = byPeriod.get(period);
            return (
              <tr key={period} className="border-b border-brand-border/60">
                <td className="px-1.5 py-1 font-medium">{t(`pools.period.${period}`)}</td>
                <td className="px-1.5 py-1 tabular-nums">{result ? `${data.axes.column.label} ${result.column} – ${data.axes.row.label} ${result.row}` : "–"}</td>
                <td className="px-1.5 py-1">{result ? result.winner ?? t("pools.unclaimed") : "–"}</td>
                {data.board.reverse ? <td className="px-1.5 py-1">{result ? result.reverseWinner ?? t("pools.unclaimed") : "–"}</td> : null}
                <td className="px-1.5 py-1 text-right tabular-nums">{data.payouts[period]}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

/** Printable standings and (after the lock) every bracket, or the squares board. Pools run by an SBGG+ organizer. */
export default async function PoolPrintPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const pool = await getPool(code);
  if (!pool) notFound();
  const [{ t, href, date, kickoff }, session] = await Promise.all([getI18n(), getSession()]);
  const poolPath = `/pools/${pool.code}`;
  if (!session) redirect(`/auth/sign-in?next=${encodeURIComponent(href(`${poolPath}/print`))}`);
  if (!pool.members.some((member) => member.userId === session.user.id)) redirect(href(poolPath));
  const isSquares = pool.type === "SQUARES";
  const [field, ownerPlus, squares] = await Promise.all([
    isSquares ? Promise.resolve(null) : getPlayoffField(pool.season),
    getPlusStatus(pool.ownerId),
    isSquares ? loadSquaresPool(pool.id) : Promise.resolve(null),
  ]);
  if (!ownerPlus.active) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <p className="card text-sm text-brand-muted">{t("pools.printPlus")}</p>
        <Link href={poolPath} className="text-sm underline">{t("pools.backToPool", { pool: pool.name })}</Link>
      </div>
    );
  }
  if (isSquares) {
    if (!squares) notFound();
    return (
      <div className="print-sheet mx-auto max-w-5xl space-y-4">
        <style>{PRINT_CSS}</style>
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link href={poolPath} className="text-sm text-brand-muted underline">{t("pools.backToPool", { pool: pool.name })}</Link>
          <PrintButton />
        </div>
        <h1 className="font-display text-2xl font-bold text-brand-text">{t("pools.printSquaresTitle", { pool: pool.name })}</h1>
        <p className="text-xs text-brand-muted">superbowl.gg · {date(new Date(), { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>
        {squaresSheet(squares, { t, kickoff })}
        <p className="text-[10px] text-brand-muted">{t("pools.disclaimer")}</p>
      </div>
    );
  }
  const locked = bracketWindow(field) === "locked";
  const results = field && locked ? await loadBracketResults(field) : bracketResults([], []);
  const ranked = poolStandings(pool, results);
  const order = new Map(pool.members.map((member, index) => [member.userId, index]));
  const rows = locked ? ranked : [...ranked].sort((a, b) => (order.get(a.entry.userId) ?? 0) - (order.get(b.entry.userId) ?? 0));
  const abbr = (teamId: string | undefined) => (teamId && field?.teams[teamId]?.abbreviation) || "–";

  return (
    <div className="print-sheet mx-auto max-w-6xl space-y-5">
      <style>{PRINT_CSS}</style>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={poolPath} className="text-sm text-brand-muted underline">{t("pools.backToPool", { pool: pool.name })}</Link>
        <PrintButton />
      </div>
      <h1 className="font-display text-2xl font-bold text-brand-text">{t("pools.printTitle", { pool: pool.name })}</h1>
      <p className="text-xs text-brand-muted">superbowl.gg · {date(new Date(), { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-brand-border">
              {locked ? <th className="px-1.5 py-1">#</th> : null}
              <th className="px-1.5 py-1">{t("pools.colPlayer")}</th>
              {locked ? <th className="px-1.5 py-1 text-right">{t("pools.colPoints")}</th> : null}
              {locked ? BRACKET_SLOTS.map((slot) => <th key={slot} className="px-1 py-1 text-center font-mono text-[10px]">{slot.replace("-", " ")}</th>) : <th className="px-1.5 py-1">{t("pools.colBracket")}</th>}
              {locked ? <th className="px-1.5 py-1 text-right">TB</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              return (
                <tr key={row.entry.userId} className="border-b border-brand-border/60">
                  {locked ? <td className="px-1.5 py-1 tabular-nums">{row.rank}</td> : null}
                  <td className="px-1.5 py-1 font-medium">{row.entry.name}</td>
                  {locked ? <td className="px-1.5 py-1 text-right font-semibold tabular-nums">{row.score.points}</td> : null}
                  {locked
                    ? BRACKET_SLOTS.map((slot) => {
                        const pick = row.entry.picks[slot];
                        const correct = pick ? results.won.get(pick)?.has(slotRound(slot)) : false;
                        const wrong = pick && !correct && results.eliminated.has(pick);
                        return <td key={slot} className={`px-1 py-1 text-center font-mono ${correct ? "font-bold" : ""} ${wrong ? "line-through opacity-60" : ""}`}>{abbr(pick)}</td>;
                      })
                    : <td className="px-1.5 py-1">{row.entry.complete ? t("pools.bracketDone") : t("pools.bracketOpen")}</td>}
                  {locked ? <td className="px-1.5 py-1 text-right tabular-nums">{row.entry.tiebreaker ?? "–"}</td> : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {locked ? null : <p className="text-xs text-brand-muted">{t("pools.printPicksHidden")}</p>}
      <p className="text-[10px] text-brand-muted">{t("pools.disclaimer")}</p>
    </div>
  );
}
