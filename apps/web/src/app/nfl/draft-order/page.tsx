import type { Metadata } from "next";
import Link from "@/components/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { TeamBadge } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { getPlayoffOddsBoard, getSeasonSchedule, oddsPercent } from "@/lib/playoff-odds";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";

export const revalidate = 600;

const winPct = (t: { wins: number; losses: number; ties: number }) => (t.wins + t.ties / 2) / Math.max(1, t.wins + t.losses + t.ties);

/**
 * Projected first round: teams outside the current playoff field pick 1–18 (worst record first, lower strength of
 * schedule breaks ties), the 14 teams in playoff position pick 19–32 by record. Traded picks are not reflected.
 */
async function draftOrder() {
  const [schedule, board] = await Promise.all([getSeasonSchedule(), getPlayoffOddsBoard()]);
  if (!schedule) return null;
  const odds = new Map(board?.teams.map((t) => [t.team.id, t]) ?? []);
  const inField = new Set<string>();
  for (const conf of ["AFC", "NFC"]) {
    const teams = schedule.teams.filter((t) => t.conference === conf);
    const seeded = teams.filter((t) => (odds.get(t.id)?.espnSeed ?? 99) <= 7);
    const field = seeded.length === 7 ? seeded : [...teams].sort((a, b) => (odds.get(b.id)?.playoff ?? 0) - (odds.get(a.id)?.playoff ?? 0)).slice(0, 7);
    for (const t of field) inField.add(t.id);
  }
  const order = (a: (typeof schedule.teams)[number], b: (typeof schedule.teams)[number]) => winPct(a) - winPct(b) || a.sos - b.sos || a.name.localeCompare(b.name);
  const outside = schedule.teams.filter((t) => !inField.has(t.id)).sort(order);
  const playoff = schedule.teams.filter((t) => inField.has(t.id)).sort(order);
  const picks = [...outside, ...playoff].map((team, index, all) => {
    const tiedOnSos = all.some((other) => other.id !== team.id && inField.has(other.id) === inField.has(team.id) && winPct(other) === winPct(team) && other.sos === team.sos);
    return { pick: index + 1, team, playoffTeam: inField.has(team.id), odds: odds.get(team.id) ?? null, tiedOnSos };
  });
  return { season: schedule.season, week: board?.week ?? null, computedAt: board?.computedAt ?? new Date(), picks };
}

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  const data = await draftOrder();
  const year = (data?.season ?? new Date().getFullYear()) + 1;
  const top = data?.picks.slice(0, 3) ?? [];
  return buildPageMetadata({
    title: [t("draft.metaTitle", { year, week: data?.week ? t("eliminated.metaWeek", { week: data.week }) : "" }), t("draft.metaTitleSuffix", { count: top.length || 3 })],
    description: top.length
      ? t("draft.metaDescription", { year, top: top.map((p) => `${p.pick}. ${p.team.shortName} (${p.team.wins}-${p.team.losses}${p.team.ties ? `-${p.team.ties}` : ""})`).join(", "), day: easternDay(data!.computedAt, locale) })
      : t("draft.metaFallback", { year }),
    canonical: "/nfl/draft-order",
    locale,
  });
}

export default async function DraftOrderPage() {
  const { t } = await getI18n();
  const data = await draftOrder();
  const year = (data?.season ?? new Date().getFullYear()) + 1;
  const first = data?.picks[0];
  const faq = [
    { question: t("draft.faqFirstQ", { year }), answer: first ? t("draft.faqFirstA", { team: first.team.name, record: `${first.team.wins}-${first.team.losses}${first.team.ties ? `-${first.team.ties}` : ""}` }) : t("draft.faqFirstNone") },
    { question: t("draft.faqHowQ"), answer: t("draft.faqHowA") },
    { question: t("draft.faqTradesQ"), answer: t("draft.faqTradesA") },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("draft.breadcrumb", { year }) }]} />
      <SeoHubShell
        title={t("draft.title", { year })}
        description={t("draft.description", { week: data?.week ? ` · ${t("common.week", { week: data.week })}` : "" })}
        links={[
          { href: "/nfl/playoffs/eliminated", label: t("draft.linkEliminated") },
          { href: "/nfl/playoff-predictor", label: t("draft.linkPredictor") },
          { href: "/nfl/standings", label: t("draft.linkStandings") },
          { href: "/nfl/power-rankings", label: t("draft.linkPowerRankings") },
        ]}
      >
        {first ? <p className="text-[15px] leading-7 text-brand-text" data-answer>{faq[0]!.answer} {t("draft.answerTail")}</p> : null}
        {data ? (
          <section className="card overflow-x-auto !p-0" aria-label={t("draft.tableLabel")}>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wide text-brand-muted"><th className="px-2 py-2 sm:px-3">{t("draft.col.pick")}</th><th className="px-2 py-2 sm:px-3">{t("draft.col.team")}</th><th className="px-2 py-2 text-right sm:px-3">{t("draft.col.wl")}</th><th className="px-2 py-2 text-right sm:px-3">{t("draft.col.sos")}</th><th className="px-2 py-2 text-right sm:px-3">{t("draft.col.playoffs")}</th></tr></thead>
              <tbody className="divide-y divide-brand-border">
                {data.picks.map((p) => (
                  <tr key={p.team.id} className={p.pick === 19 ? "border-t-2 border-brand-primary/40" : ""}>
                    <td className="scoreboard-num px-2 py-2 text-lg text-brand-muted sm:px-3">{p.pick}</td>
                    <td className="px-2 py-2 sm:px-3"><Link href={`/nfl/teams/${p.team.slug}`} className="flex items-center gap-2 font-semibold text-brand-text hover:text-brand-primary"><span className="hidden min-[420px]:inline-flex"><TeamBadge abbr={p.team.abbreviation} color={p.team.primaryColor} logoUrl={p.team.logoUrl} size="sm" /></span><span className="sm:hidden">{p.team.shortName}</span><span className="hidden sm:inline">{p.team.name}</span></Link></td>
                    <td className="scoreboard-num px-2 py-2 text-right sm:px-3">{p.team.wins}-{p.team.losses}{p.team.ties ? `-${p.team.ties}` : ""}</td>
                    <td className="scoreboard-num px-2 py-2 text-right sm:px-3">{p.team.sos.toFixed(3).replace(/^0/, "")}{p.tiedOnSos ? "*" : ""}</td>
                    <td className="scoreboard-num px-2 py-2 text-right sm:px-3">{p.odds ? <Link href={`/nfl/playoffs/scenarios/${p.team.slug}`} className="hover:text-brand-primary">{p.odds.clincher === "e" ? t("common.out") : oddsPercent(p.odds.playoff)}</Link> : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-3 py-2 text-xs text-brand-muted">{t("draft.note")}{data.picks.some((p) => p.tiedOnSos) ? t("draft.noteTie") : ""}</p>
          </section>
        ) : <p className="card text-sm text-brand-muted">{t("draft.loading")}</p>}
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("draft.faqTitle")}</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="playoffs" excludeHref="/nfl/draft-order" />
      </SeoHubShell>
    </>
  );
}
