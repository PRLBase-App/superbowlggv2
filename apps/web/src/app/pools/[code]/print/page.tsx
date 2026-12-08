import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "@/components/link";
import { PrintButton } from "@/components/pool-actions";
import { BRACKET_SLOTS, bracketResults, slotRound } from "@sbgg/core";
import { getPlusStatus } from "@/lib/plus/membership";
import { bracketWindow, getPlayoffField, getPool, loadBracketResults, poolStandings } from "@/lib/pools";
import { getSession } from "@/lib/session";
import { getI18n } from "@/i18n/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

const PRINT_CSS = "@media print { header, footer, .no-print { display: none !important; } body { background: #fff !important; color: #000 !important; } .print-sheet, .print-sheet * { color: #000 !important; background: transparent !important; border-color: #999 !important; } }";

/** Printable standings and (after the lock) every bracket. Pools run by an SBGG+ organizer. */
export default async function PoolPrintPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const pool = await getPool(code);
  if (!pool) notFound();
  const [{ t, href, date }, session] = await Promise.all([getI18n(), getSession()]);
  const poolPath = `/pools/${pool.code}`;
  if (!session) redirect(`/auth/sign-in?next=${encodeURIComponent(href(`${poolPath}/print`))}`);
  if (!pool.members.some((member) => member.userId === session.user.id)) redirect(href(poolPath));
  const [field, ownerPlus] = await Promise.all([getPlayoffField(pool.season), getPlusStatus(pool.ownerId)]);
  if (!ownerPlus.active) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <p className="card text-sm text-brand-muted">{t("pools.printPlus")}</p>
        <Link href={poolPath} className="text-sm underline">{t("pools.backToPool", { pool: pool.name })}</Link>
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
