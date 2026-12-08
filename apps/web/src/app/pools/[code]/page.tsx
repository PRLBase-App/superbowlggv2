import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import Link from "@/components/link";
import { InvitePanel, JoinPoolButton, LeavePoolButton } from "@/components/pool-actions";
import { PoolBoard } from "@/components/pool-board";
import { PoolOrganizer } from "@/components/pool-organizer";
import { loadSquaresPool, SquaresPoolSections, squaresSummary } from "@/components/squares-pool";
import { bracketResults } from "@sbgg/core";
import { appUrl } from "@/lib/plus/http";
import { plusSalesOpen } from "@/lib/plus/availability";
import { getPlusStatus } from "@/lib/plus/membership";
import { bracketWindow, displayName, getPlayoffField, getPool, loadBracketResults, poolLimits, poolMessages, poolScoring, poolStandings } from "@/lib/pools";
import { getSession } from "@/lib/session";
import { getI18n } from "@/i18n/server";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const [{ code }, { t }] = await Promise.all([params, getI18n()]);
  const pool = await getPool(code);
  if (!pool) return { title: t("pools.title"), robots: { index: false, follow: false } };
  return { title: `${pool.name} · ${pool.type === "SQUARES" ? t("pools.squaresPoolTitle") : t("pools.title")}`, description: t("pools.joinLead", { owner: displayName(pool.owner) }), robots: { index: false, follow: false } };
}

export default async function PoolPage({ params }: Params) {
  const { code } = await params;
  const pool = await getPool(code);
  if (!pool) notFound();
  const isSquares = pool.type === "SQUARES";
  const [{ t, href, kickoff, date, ordinal }, session, field, ownerPlus, squares] = await Promise.all([
    getI18n(),
    getSession(),
    isSquares ? Promise.resolve(null) : getPlayoffField(pool.season),
    getPlusStatus(pool.ownerId),
    isSquares ? loadSquaresPool(pool.id) : Promise.resolve(null),
  ]);
  if (isSquares && !squares) notFound();
  const plus = ownerPlus.active;
  const window = bracketWindow(field);
  const locked = squares ? squares.locked : window === "locked";
  const me = session ? pool.members.find((member) => member.userId === session.user.id) ?? null : null;
  const isOwner = session?.user.id === pool.ownerId;
  const results = field && locked ? await loadBracketResults(field) : bracketResults([], []);
  const summary = squares ? squaresSummary(squares, { t, kickoff }) : null;
  const memberNames = pool.members.map((member) => ({ userId: member.userId, name: displayName(member.user) }));
  const standings = poolStandings(pool, results);
  const scoring = poolScoring(pool);
  const full = pool.members.length >= poolLimits(plus).members;
  const messages = plus && me ? await poolMessages(pool.id) : [];
  const poolPath = `/pools/${pool.code}`;
  const next = encodeURIComponent(href(poolPath));
  const myRank = me && locked && !squares ? standings.find((row) => row.entry.userId === me.userId)?.rank : undefined;
  const status = summary ? summary.status : locked ? t("pools.statusLocked") : window === "open" ? (field?.lockAt ? t("pools.statusOpen", { date: kickoff(field.lockAt) }) : t("pools.statusOpenNoDate")) : t("pools.statusWaiting");
  const bracketLabel = window === "waiting" ? t("pools.previewBracket") : locked ? t("pools.viewPicks") : me?.submittedAt ? t("pools.editPicks") : t("pools.makePicks");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="card yardlines relative space-y-3 overflow-hidden" style={plus && pool.color ? { borderTopColor: pool.color, borderTopWidth: 4 } : undefined}>
        <Link href="/pools" className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold hover:underline">{t("pools.eyebrow")}</Link>
        <h1 className="font-display text-3xl font-bold text-brand-text sm:text-4xl">{pool.name}</h1>
        <p className="text-sm text-brand-muted">
          {t("pools.organizer", { name: displayName(pool.owner) })} · {t("pools.membersOf", { count: pool.members.length, limit: poolLimits(plus).members })}
        </p>
        {summary ? (
          <>
            {summary.gameLine ? <p className="font-semibold text-brand-text">{summary.gameLine}</p> : null}
            <p className="text-sm text-brand-muted">{summary.rules}</p>
          </>
        ) : (
          <p className="text-sm text-brand-muted">{t("pools.scoringLine", { wc: scoring.WC, div: scoring.DIV, conf: scoring.CONF, sb: scoring.SB })}</p>
        )}
        {pool.description ? <p className="whitespace-pre-line rounded-xl bg-brand-surface2 px-4 py-3 text-sm text-brand-text ring-1 ring-brand-border">{pool.description}</p> : null}
        <p className="text-sm text-brand-text">{status}</p>
        {myRank ? <p className="font-semibold text-brand-gold">{t("pools.yourRank", { rank: ordinal(myRank), count: standings.length })}</p> : null}

        {me ? (
          squares ? null : <Link href={`${poolPath}/bracket`} className="btn-primary inline-flex">{bracketLabel}</Link>
        ) : session ? (
          <div className="space-y-2">
            <p className="text-sm text-brand-muted">{t("pools.joinLead", { owner: displayName(pool.owner) })}</p>
            {full ? <p className="text-sm font-semibold text-red-400">{t("pools.full")}</p> : <JoinPoolButton code={pool.code} />}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-brand-muted">{t("pools.joinLead", { owner: displayName(pool.owner) })} {t("pools.signInToJoin")}</p>
            <div className="flex flex-wrap gap-3">
              <Link href={`/auth/sign-up?next=${next}`} className="btn-primary">{t("pools.signUp")}</Link>
              <Link href={`/auth/sign-in?next=${next}`} className="btn-secondary">{t("pools.signIn")}</Link>
            </div>
          </div>
        )}
      </section>

      {me && !locked ? (
        <section aria-labelledby="pool-invite" className="card space-y-2">
          <h2 id="pool-invite" className="font-display text-xl font-bold text-brand-text">{t("pools.inviteTitle")}</h2>
          <p className="text-sm text-brand-muted">{t("pools.inviteHint")}</p>
          <InvitePanel url={`${appUrl()}${href(poolPath)}`} />
        </section>
      ) : null}

      {squares ? (
        <SquaresPoolSections data={squares} code={pool.code} i18n={{ t }} meId={session?.user.id ?? null} member={Boolean(me)} organizer={isOwner} members={memberNames} />
      ) : (
        <section aria-labelledby="pool-standings" className="card overflow-x-auto p-0">
          <h2 id="pool-standings" className="px-4 pt-4 font-display text-xl font-bold text-brand-text">{t("pools.standings")}</h2>
          <table className="mt-2 w-full min-w-[420px] text-left text-sm">
            <thead className="border-b border-brand-border text-xs uppercase tracking-wide text-brand-muted">
              <tr>
                {locked ? <th scope="col" className="px-4 py-2 w-10">#</th> : null}
                <th scope="col" className="px-4 py-2">{t("pools.colPlayer")}</th>
                {locked ? (
                  <>
                    <th scope="col" className="px-4 py-2 text-right">{t("pools.colPoints")}</th>
                    <th scope="col" className="px-4 py-2 text-right">{t("pools.colMax")}</th>
                    <th scope="col" className="px-4 py-2">{t("pools.colChampion")}</th>
                    {me ? <th scope="col" className="px-4 py-2"><span className="sr-only">{t("pools.colBracket")}</span></th> : null}
                  </>
                ) : (
                  <th scope="col" className="px-4 py-2">{t("pools.colBracket")}</th>
                )}
              </tr>
            </thead>
            <tbody>
              {(locked ? standings : [...standings].sort((a, b) => pool.members.findIndex((m) => m.userId === a.entry.userId) - pool.members.findIndex((m) => m.userId === b.entry.userId))).map((row) => {
                const champion = row.entry.picks.SB && field ? field.teams[row.entry.picks.SB] : null;
                const mine = row.entry.userId === me?.userId;
                return (
                  <tr key={row.entry.userId} className={`border-b border-brand-border/60 last:border-0 ${mine ? "bg-brand-gold/10" : ""}`}>
                    {locked ? <td className="px-4 py-2 tabular-nums text-brand-muted">{row.rank}</td> : null}
                    <th scope="row" className="px-4 py-2 font-medium text-brand-text">{row.entry.name}</th>
                    {locked ? (
                      <>
                        <td className="px-4 py-2 text-right font-semibold tabular-nums text-brand-text">{row.score.points}</td>
                        <td className="px-4 py-2 text-right tabular-nums text-brand-muted">{row.score.maxPoints}</td>
                        <td className="px-4 py-2">
                          {champion ? (
                            <span className={`inline-flex items-center gap-1.5 ${results.eliminated.has(champion.id) ? "text-brand-muted line-through" : "text-brand-text"}`}>
                              {champion.logoUrl ? <Image src={champion.logoUrl} alt="" width={30} height={30} className="h-5 w-5 object-contain" /> : null}
                              {champion.abbreviation}
                            </span>
                          ) : "–"}
                        </td>
                        {me ? (
                          <td className="px-4 py-2 text-right">
                            <Link href={`${poolPath}/bracket${mine ? "" : `?member=${row.entry.userId}`}`} className="text-xs font-semibold text-brand-gold underline">{t("pools.view")}</Link>
                          </td>
                        ) : null}
                      </>
                    ) : (
                      <td className={`px-4 py-2 ${row.entry.complete ? "text-emerald-400" : "text-brand-muted"}`}>{row.entry.complete ? t("pools.bracketDone") : t("pools.bracketOpen")}</td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {locked ? null : <p className="px-4 pb-4 pt-2 text-xs text-brand-muted">{t("pools.hidden")}</p>}
        </section>
      )}

      {plus && me ? (
        <section aria-labelledby="pool-board" className="card space-y-3">
          <h2 id="pool-board" className="font-display text-xl font-bold text-brand-text">{t("pools.boardTitle")}</h2>
          <PoolBoard
            code={pool.code}
            messages={messages.map((message) => ({
              id: message.id,
              name: displayName(message.user),
              body: message.body,
              when: date(message.createdAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
              canDelete: message.userId === me.userId || isOwner,
            }))}
          />
        </section>
      ) : null}

      {isOwner ? (
        <PoolOrganizer
          code={pool.code}
          name={pool.name}
          description={pool.description}
          color={pool.color}
          scoring={scoring}
          scoringLocked={locked}
          squares={squares ? { rules: { maxPerPlayer: squares.board.maxPerPlayer, reverse: squares.board.reverse, payouts: squares.payouts }, locked: squares.locked, drawn: squares.drawn, claimed: squares.cells.length } : undefined}
          plus={plus}
          salesOpen={plusSalesOpen()}
          members={pool.members.map((member) => ({ userId: member.userId, name: displayName(member.user), owner: member.userId === pool.ownerId, paid: member.paid, paymentNote: member.paymentNote }))}
        />
      ) : null}

      {isOwner && !plus ? <p className="text-sm text-brand-muted">{t("pools.plusExtras")}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-brand-muted">
        <span>{t("pools.disclaimer")}</span>
        {me && !isOwner ? <LeavePoolButton code={pool.code} /> : null}
      </div>
    </div>
  );
}
