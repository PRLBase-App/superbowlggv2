import type { Metadata } from "next";
import Link from "@/components/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { PoolPromo } from "@/components/pool-promo";
import { PlayoffOddsTable } from "@/components/futures-markets";
import { Card, TeamBadge } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { getSeason, getStandings } from "@/lib/data";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { prisma } from "@sbgg/db";
import { playoffPicture } from "@sbgg/core";
import { getPlayoffOddsBoard, oddsPercent } from "@/lib/playoff-odds";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/messages";

const REASON_KEY: Record<string, MessageKey> = { "Division winner": "playoffs.reason.divisionWinner", "Wild card": "playoffs.reason.wildCard" };

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  const year = currentNflSeasonYear();
  const standings = await getStandings();
  const leader = (conf: "AFC" | "NFC") => standings
    .filter((s) => s.team.conference === conf)
    .sort((a, b) => (b.wins + b.ties / 2) / Math.max(1, b.wins + b.losses + b.ties) - (a.wins + a.ties / 2) / Math.max(1, a.wins + a.losses + a.ties))[0];
  const afc = leader("AFC");
  const nfc = leader("NFC");
  const leaders = afc && nfc
    ? t("playoffs.metaLeaders", { afc: `${afc.team.shortName} (${afc.wins}-${afc.losses})`, nfc: `${nfc.team.shortName} (${nfc.wins}-${nfc.losses})` })
    : "";
  const day = easternDay(new Date(), locale);
  return buildPageMetadata({
    title: [t("playoffs.metaTitle", { year, day }), t("playoffs.metaTitleSuffix")],
    description: t("playoffs.metaDescription", { year, day, leaders }),
    canonical: "/nfl/playoffs",
    locale,
  });
}

export const revalidate = 600;

function playoffMarketsCutoff(): Date {
  return new Date(Date.now() - 2 * 86_400_000);
}

export default async function NflPlayoffsPage() {
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const year = currentNflSeasonYear();
  const [standings, season, playoffMarkets, board] = await Promise.all([
    getStandings(),
    getSeason(),
    prisma.futuresMarket.findMany({
      where: { kind: "POSTSEASON", active: true, teamId: { not: null }, observedAt: { gt: playoffMarketsCutoff() } },
      select: { teamId: true, yesPrice: true },
    }),
    getPlayoffOddsBoard(),
  ]);
  const playoffPct = new Map(playoffMarkets.filter((row) => row.teamId).map((row) => [row.teamId!, Math.round(row.yesPrice * 100)]));
  const games = season ? await prisma.game.findMany({ where: { seasonId: season.id, seasonType: "REGULAR", status: "FINAL" }, select: { homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true } }) : [];
  const faq = [
    { question: t("playoffs.faqHowManyQ"), answer: t("playoffs.faqHowManyA") },
    { question: t("playoffs.faqByeQ"), answer: t("playoffs.faqByeA") },
    { question: t("playoffs.faqSbQ"), answer: t("playoffs.faqSbA") },
  ];

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
    <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.playoffs") }]} />
    <SeoHubShell
      title={t("playoffs.title", { year })}
      description={t("playoffs.description")}
      links={[
        { href: "/nfl/playoff-predictor", label: t("playoffs.linkPredictor") },
        { href: "/nfl/playoffs/eliminated", label: t("playoffs.linkEliminated") },
        { href: "/nfl/draft-order", label: t("playoffs.linkDraft") },
        { href: "/nfl/standings", label: t("playoffs.linkStandings") },
        { href: "/super-bowl/odds", label: t("playoffs.linkSbOdds") },
        { href: "/super-bowl/squares", label: t("playoffs.linkSquares") },
        { href: "/predict", label: t("playoffs.linkPickem") },
        { href: "/widgets?widget=playoff-odds", label: t("playoffs.linkWidget") },
      ]}
    >
      <p className="text-sm leading-6 text-brand-muted">{t("playoffs.intro")} <Link href="/nfl/standings" className="underline">{t("playoffs.introLink")}</Link>.</p>
      <div className="grid gap-6 lg:grid-cols-2">{(["NFC", "AFC"] as const).map(conf => {
        const teams = standings.filter(s => s.team.conference === conf);
        const slots = playoffPicture(teams.map(s => ({ id: s.teamId, conference: conf, division: s.team.division ?? "", wins: s.wins, losses: s.losses, ties: s.ties })), games);
        return <section key={conf} className="space-y-4"><h2 className="font-display text-xl font-semibold">{t("playoffs.outlook", { conference: conf })}</h2>
          {!slots.length ? <p className="text-sm text-brand-muted">{t("playoffs.noData")}</p> : null}
          {slots.map(slot => <section key={slot.seed} className="space-y-2"><h3 className="text-sm font-semibold">{slot.candidates.length === 1 ? t("playoffs.projectedSeed", { seed: slot.seed }) : t("playoffs.unresolved")}</h3><p className="text-xs text-brand-muted">{locale === "en" ? slot.reason : t(REASON_KEY[slot.reason] ?? "playoffs.reason.other")}</p>
            {slot.candidates.map(id => teams.find(t => t.teamId === id)).filter(s => s != null).map(s => {
              const odds = playoffPct.get(s.teamId);
              return <Card key={s.id} className="flex items-center justify-between gap-3 !p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <TeamBadge abbr={s.team.abbreviation} color={s.team.primaryColor} logoUrl={s.team.logoUrl} size="sm" />
                  <Link className="truncate text-sm font-medium hover:underline" href={`/nfl/teams/${s.team.slug}`}>{s.team.name}</Link>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {odds != null ? <span className="rounded-full bg-brand-primary/10 px-2 py-0.5 text-xs font-semibold text-brand-primary">{t("playoffs.marketOdds", { odds })}</span> : null}
                  <span className="scoreboard-num whitespace-nowrap text-sm">{s.wins}-{s.losses}{s.ties ? `-${s.ties}` : ""}</span>
                </div>
              </Card>;
            })}
          </section>)}
        </section>;
      })}</div>
      {board ? <section className="space-y-3" aria-labelledby="sim-odds">
        <h2 id="sim-odds" className="font-display text-xl font-semibold text-brand-text">{t("playoffs.simHeading", { week: board.week })}</h2>
        <p className="text-sm text-brand-muted">{t("playoffs.simIntro", { runs: i18n.number(board.runs), day: easternDay(board.computedAt, locale) })}</p>
        <div className="grid gap-4 lg:grid-cols-2">{(["AFC", "NFC"] as const).map((conf) => (
          <div key={conf} className="card overflow-x-auto !p-0">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wide text-brand-muted"><th className="px-3 py-2">{conf}</th><th className="px-2 py-2 text-right">{t("playoffs.col.playoffs")}</th><th className="px-2 py-2 text-right">{t("playoffs.col.division")}</th><th className="hidden px-3 py-2 text-right sm:table-cell">{t("playoffs.col.seed1")}</th></tr></thead>
              <tbody className="divide-y divide-brand-border">{board.teams.filter((row) => row.team.conference === conf).map((row) => (
                <tr key={row.team.id}>
                  <td className="px-3 py-1.5"><Link href={`/nfl/playoffs/scenarios/${row.team.slug}`} className="flex items-center gap-2 font-semibold text-brand-text hover:text-brand-primary"><TeamBadge abbr={row.team.abbreviation} color={row.team.primaryColor} logoUrl={row.team.logoUrl} size="sm" /><span className="truncate">{row.team.shortName}</span><span className="scoreboard-num hidden text-xs font-normal text-brand-muted min-[400px]:inline">{row.record}</span>{row.clincher ? <span className="text-xs font-normal text-brand-muted">{row.clincher}</span> : null}</Link></td>
                  <td className="scoreboard-num px-2 py-1.5 text-right font-semibold">{row.clincher === "e" ? t("common.out") : oddsPercent(row.playoff)}{row.change != null && row.clincher !== "e" && Math.abs(row.change) >= 0.01 ? <span className={`ml-1 text-[11px] ${row.change > 0 ? "text-brand-success" : "text-brand-danger"}`}>{row.change > 0 ? "▲" : "▼"}{Math.abs(Math.round(row.change * 100))}</span> : null}</td>
                  <td className="scoreboard-num px-2 py-1.5 text-right">{oddsPercent(row.division)}</td>
                  <td className="scoreboard-num hidden px-3 py-1.5 text-right sm:table-cell">{oddsPercent(row.seed1)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ))}</div>
        <p className="text-xs text-brand-muted">{t("playoffs.legend")} <Link href="/nfl/playoff-predictor" className="font-semibold text-brand-primary hover:underline">{t("playoffs.legendLink")}</Link></p>
      </section> : null}
      <PoolPromo />
      <PlayoffOddsTable />
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-brand-text">{t("playoffs.faqTitle", { year })}</h2>
        {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
      </section>
      <p className="text-sm leading-6 text-brand-muted">{t("playoffs.footnote")} <a className="underline" href="https://www.nfl.com/standings/tie-breaking-procedures">{t("playoffs.officialRules")}</a> · <Link className="underline" href="/data-methodology">{t("playoffs.methodology")}</Link>.</p>
      <RelatedNflHubs context="playoffs" excludeHref="/nfl/playoffs" />
    </SeoHubShell>
  </>;
}
