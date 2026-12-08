import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { TeamBadge } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { getPlayoffOddsBoard, oddsPercent, playoffStatus, type TeamPlayoffOdds } from "@/lib/playoff-odds";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";
import type { I18n } from "@/i18n/translate";
import type { MessageKey } from "@/i18n/messages";

export const revalidate = 600;

async function load(slug: string) {
  const board = await getPlayoffOddsBoard();
  const row = board?.teams.find((t) => t.team.slug === slug);
  return board && row ? { board, row } : null;
}

const nick = (row: TeamPlayoffOdds) => row.team.shortName || row.team.name.split(" ").at(-1)!;
const points = (value: number) => `${value >= 0 ? "+" : "−"}${Math.abs(Math.round(value * 100))}`;

/** The team's next game among the analyzed games (the board can include a Monday-night straggler). */
function ownGame(row: TeamPlayoffOdds) {
  const own = row.rooting.filter((r) => r.winner.id === row.team.id || r.loser.id === row.team.id);
  return own.sort((a, b) => (a.kickoff?.getTime() ?? Infinity) - (b.kickoff?.getTime() ?? Infinity))[0] ?? null;
}

function rootFor(row: TeamPlayoffOdds) {
  return row.rooting.filter((r) => r.winner.id !== row.team.id && r.loser.id !== row.team.id && r.ifWinner - r.ifLoser >= 0.005).slice(0, 5);
}

function clinchLabel(row: TeamPlayoffOdds, { t }: I18n): string {
  return t(`status.clinch.${row.clincher ?? "x"}` as MessageKey);
}

function statusLabel(row: TeamPlayoffOdds, i18n: I18n): string {
  const status = playoffStatus(row);
  return row.clincher ? clinchLabel(row, i18n) : i18n.t(`status.${status}` as MessageKey);
}

function answer(row: TeamPlayoffOdds, i18n: I18n): string {
  const { t } = i18n;
  const base = { team: row.team.name, record: row.record };
  const status = playoffStatus(row);
  if (status === "eliminated") return t("scenarios.answerEliminated", base);
  if (status === "clinched") {
    const label = clinchLabel(row, i18n);
    return t("scenarios.answerClinched", { ...base, clinch: i18n.locale === "en" ? label.toLowerCase() : label, division: row.team.division ?? "", division_odds: oddsPercent(row.division), seed1: oddsPercent(row.seed1) });
  }
  const game = ownGame(row);
  const own = game ? t("scenarios.answerOwn", { win: oddsPercent(game.winner.id === row.team.id ? game.ifWinner : game.ifLoser), loss: oddsPercent(game.winner.id === row.team.id ? game.ifLoser : game.ifWinner) }) : "";
  return t("scenarios.answerAlive", { ...base, odds: oddsPercent(row.playoff), own });
}

export async function generateMetadata({ params }: { params: Promise<{ team: string }> }): Promise<Metadata> {
  const { team } = await params;
  const { t, locale } = await getI18n();
  const data = await load(team);
  if (!data) return { title: t("scenarios.notFound"), robots: { index: false } };
  const { board, row } = data;
  const status = playoffStatus(row);
  const short = nick(row);
  const week = board.week;
  const title = status === "eliminated"
    ? [t("scenarios.metaEliminated", { short, week })]
    : status === "clinched"
      ? [t("scenarios.metaClinched", { short, week }), t("scenarios.metaClinchedSuffix", { odds: oddsPercent(row.seed1) })]
      : [t("scenarios.metaAlive", { short, week, odds: oddsPercent(row.playoff) }), t("scenarios.metaAliveSuffix", { short })];
  const game = ownGame(row);
  const top = rootFor(row)[0];
  const description = t("scenarios.metaDescription", {
    team: row.team.name,
    record: row.record,
    status: status === "eliminated" ? t("scenarios.metaStatusEliminated") : t("scenarios.metaStatusOdds", { odds: oddsPercent(row.playoff) }),
    change: row.change != null && status !== "eliminated" ? t("scenarios.metaChange", { points: points(row.change) }) : "",
    game: game && status !== "eliminated" ? t("scenarios.metaGame", { win: oddsPercent(game.winner.id === row.team.id ? game.ifWinner : game.ifLoser), loss: oddsPercent(game.winner.id === row.team.id ? game.ifLoser : game.ifWinner) }) : "",
    root: top ? t("scenarios.metaRoot", { winner: top.winner.shortName, loser: top.loser.shortName }) : "",
    day: easternDay(board.computedAt, locale),
  });
  return buildPageMetadata({ title, description, canonical: `/nfl/playoffs/scenarios/${row.team.slug}`, locale });
}

export default async function PlayoffScenariosPage({ params }: { params: Promise<{ team: string }> }) {
  const { team } = await params;
  const data = await load(team);
  if (!data) notFound();
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const { board, row } = data;
  const short = nick(row);
  const status = playoffStatus(row);
  const game = ownGame(row);
  const roots = rootFor(row);
  const rivals = board.teams.filter((entry) => entry.team.division === row.team.division);
  const ifWin = game ? (game.winner.id === row.team.id ? game.ifWinner : game.ifLoser) : null;
  const ifLoss = game ? (game.winner.id === row.team.id ? game.ifLoser : game.ifWinner) : null;
  const opponent = game ? (game.winner.id === row.team.id ? game.loser : game.winner) : null;
  const teamVars = { team: row.team.name };
  const faq = [
    { question: t("scenarios.faqStillQ", teamVars), answer: answer(row, i18n) },
    ...(game && status !== "eliminated" && opponent ? [{
      question: t("scenarios.faqNeedQ", teamVars),
      answer: t("scenarios.faqNeedA", {
        opponent: opponent.name,
        win: oddsPercent(ifWin!),
        loss: oddsPercent(ifLoss!),
        also: roots.length ? t("scenarios.faqNeedAlso", { games: roots.slice(0, 2).map((r) => t("scenarios.faqNeedGame", { winner: r.winner.name, loser: r.loser.name })).join(t("scenarios.faqNeedJoin")) }) : "",
      }),
    }] : []),
    { question: t("scenarios.faqDivisionQ", { ...teamVars, division: row.team.division ?? "" }), answer: t("scenarios.faqDivisionA", { odds: oddsPercent(row.division), seed1: oddsPercent(row.seed1) }) },
  ];
  const seedBars = [1, 2, 3, 4, 5, 6, 7].map((seed) => ({ key: String(seed), label: t("scenarios.seed", { seed }), value: row.seeds[seed] ?? 0 }));
  seedBars.push({ key: "out", label: t("scenarios.outRow"), value: Math.max(0, 1 - row.playoff) });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.playoffs"), href: "/nfl/playoffs" }, { label: t("scenarios.breadcrumb", { short }) }]} />
      <SeoHubShell
        title={t("scenarios.title", { team: row.team.name })}
        description={t("scenarios.description", { week: board.week, record: row.record, division: row.team.division ?? "", day: easternDay(board.computedAt, locale) })}
        links={[
          { href: `/nfl/teams/${row.team.slug}`, label: t("scenarios.linkTeam", { short }) },
          { href: "/nfl/playoff-predictor", label: t("scenarios.linkPredictor") },
          { href: "/nfl/playoffs", label: t("scenarios.linkPicture") },
          { href: "/nfl/playoffs/eliminated", label: t("scenarios.linkEliminated") },
        ]}
      >
        <section className="card space-y-4 !p-5" aria-label={t("scenarios.oddsLabel", { short })}>
          <div className="flex flex-wrap items-center gap-3">
            <TeamBadge abbr={row.team.abbreviation} color={row.team.primaryColor} logoUrl={row.team.logoUrl} size="lg" />
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-brand-muted">{statusLabel(row, i18n)}</p>
              <p className="text-sm text-brand-muted">{row.espnSeed ? (row.espnSeed <= 7 ? t("scenarios.currentSeed", { seed: row.espnSeed }) : t("scenarios.currentRank", { rank: i18n.ordinal(row.espnSeed), conference: row.team.conference ?? "" })) : null}</p>
            </div>
          </div>
          <p className="text-[15px] leading-7 text-brand-text" data-answer>{answer(row, i18n)}</p>
          <div className="grid grid-cols-3 gap-3">
            {[[t("scenarios.cardPlayoffs"), row.playoff, row.change], [t("scenarios.cardDivision"), row.division, null], [t("scenarios.cardSeed1"), row.seed1, null]].map(([label, value, change]) => (
              <div key={label as string} className="rounded-xl bg-brand-surface2 p-3 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{label as string}</p>
                <p className="scoreboard-num text-2xl text-brand-text sm:text-3xl">{oddsPercent(value as number)}</p>
                {typeof change === "number" ? <p className={`text-xs font-semibold ${change >= 0 ? "text-brand-success" : "text-brand-danger"}`}>{t("scenarios.vsLastWeek", { points: points(change) })}</p> : null}
              </div>
            ))}
          </div>
        </section>

        {game && opponent && status !== "eliminated" ? (
          <section className="card space-y-3 !p-5" aria-labelledby="this-week">
            <h2 id="this-week" className="font-display text-xl font-semibold text-brand-text">{t("scenarios.nextGame", { short })}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-brand-success/40 bg-brand-success/5 p-3"><p className="text-xs font-semibold uppercase text-brand-muted">{t("scenarios.winVs", { opponent: opponent.shortName })}</p><p className="scoreboard-num text-2xl text-brand-text">{oddsPercent(ifWin!)}</p></div>
              <div className="rounded-xl border border-brand-danger/40 bg-brand-danger/5 p-3"><p className="text-xs font-semibold uppercase text-brand-muted">{t("scenarios.lossVs", { opponent: opponent.shortName })}</p><p className="scoreboard-num text-2xl text-brand-text">{oddsPercent(ifLoss!)}</p></div>
            </div>
            {game.kickoff ? <p className="text-sm text-brand-muted">{i18n.date(game.kickoff, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} {t("common.et")}{game.broadcast ? ` · ${game.broadcast}` : ""} · <Link href={`/games/${game.gameId}`} className="font-semibold text-brand-primary hover:underline">{t("scenarios.gameCenter")}</Link></p> : null}
          </section>
        ) : null}

        {roots.length && status !== "eliminated" ? (
          <section className="card space-y-3 !p-5" aria-labelledby="root-for">
            <h2 id="root-for" className="font-display text-xl font-semibold text-brand-text">{t("scenarios.rootFor")}</h2>
            <ul className="divide-y divide-brand-border">
              {roots.map((r) => (
                <li key={r.gameId} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <Link href={`/games/${r.gameId}`} className="flex items-center gap-2 font-semibold text-brand-text hover:text-brand-primary">
                    <TeamBadge abbr={r.winner.abbreviation} color={r.winner.primaryColor} logoUrl={r.winner.logoUrl} size="sm" />{t("scenarios.over", { winner: r.winner.shortName, loser: r.loser.shortName })}
                  </Link>
                  <span className="scoreboard-num text-brand-muted">{oddsPercent(r.ifWinner)} {t("common.vs")} {oddsPercent(r.ifLoser)} <span className="font-semibold text-brand-success">({points(r.ifWinner - r.ifLoser)})</span></span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="card space-y-3 !p-5" aria-labelledby="seed-chances">
          <h2 id="seed-chances" className="font-display text-xl font-semibold text-brand-text">{t("scenarios.seedChances", { short })}</h2>
          <div className="space-y-1.5">
            {seedBars.map((bar) => (
              <div key={bar.key} className="grid grid-cols-[72px_minmax(0,1fr)_48px] items-center gap-2 text-sm">
                <span className="text-brand-muted">{bar.label}</span>
                <span className="h-3 overflow-hidden rounded-full bg-brand-surface2"><span className={`block h-full rounded-full ${bar.key === "out" ? "bg-brand-danger/60" : "bg-brand-primary"}`} style={{ width: `${Math.round(bar.value * 100)}%` }} /></span>
                <span className="scoreboard-num text-right">{oddsPercent(bar.value)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card space-y-2 !p-5" aria-labelledby="division-race">
          <h2 id="division-race" className="font-display text-xl font-semibold text-brand-text">{t("scenarios.race", { division: row.team.division ?? "" })}</h2>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wide text-brand-muted"><th className="py-1.5">{t("scenarios.col.team")}</th><th className="py-1.5 text-right">{t("scenarios.col.record")}</th><th className="py-1.5 text-right">{t("scenarios.col.division")}</th><th className="py-1.5 text-right">{t("scenarios.col.playoffs")}</th></tr></thead>
            <tbody className="divide-y divide-brand-border">
              {rivals.map((rival) => (
                <tr key={rival.team.id} className={rival.team.id === row.team.id ? "font-semibold" : ""}>
                  <td className="py-2"><Link href={`/nfl/playoffs/scenarios/${rival.team.slug}`} className="hover:text-brand-primary">{rival.team.shortName}</Link>{rival.clincher ? <span className="ml-1 text-xs text-brand-muted">({rival.clincher})</span> : null}</td>
                  <td className="scoreboard-num py-2 text-right">{rival.record}</td>
                  <td className="scoreboard-num py-2 text-right">{oddsPercent(rival.division)}</td>
                  <td className="scoreboard-num py-2 text-right">{oddsPercent(rival.playoff)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("scenarios.faqTitle", { short })}</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>

        <p className="text-xs leading-5 text-brand-muted">{t("scenarios.methodology", { runs: i18n.number(board.runs), time: i18n.date(board.computedAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) })}</p>
      </SeoHubShell>
    </>
  );
}
