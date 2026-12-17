import type { Metadata } from "next";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { PoolPromo } from "@/components/pool-promo";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { EmptyState } from "@/components/ui";
import { StandingsTable } from "@/components/standings-table";
import { getSeason, getStandings } from "@/lib/data";
import { isHistoricalNflSeason } from "@/lib/season";
import { sortStandings } from "@/lib/standings";
import Link from "@/components/link";
import { faqJsonLd, standingsSummary } from "@/lib/answers";
import { KeyGamesStrip } from "@/components/next-game-cta";
import { PlayoffOddsTable } from "@/components/futures-markets";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  const season = await getSeason();
  const label = season ? t(isHistoricalNflSeason(season.year) ? "common.archiveLabel" : "common.seasonLabel", { year: season.year }) : "NFL";
  if (!season || isHistoricalNflSeason(season.year)) {
    return buildPageMetadata({
      title: t("standings.historicalTitle", { label }),
      description: t("standings.historicalDescription", { year: season?.year ?? "" }),
      canonical: "/nfl/standings",
      locale,
    });
  }
  const rows = await getStandings();
  const leader = (conference: string) => rows.filter((row) => row.team.conference === conference).sort((a, b) => (b.wins + b.ties / 2) / Math.max(1, b.wins + b.losses + b.ties) - (a.wins + a.ties / 2) / Math.max(1, a.wins + a.losses + a.ties))[0];
  const leaders = ["AFC", "NFC"].map(leader).filter((row): row is NonNullable<typeof row> => Boolean(row)).map((row) => `${row.team.name.split(" ").at(-1)} (${row.wins}-${row.losses}${row.ties ? `-${row.ties}` : ""})`);
  const day = easternDay(new Date(), locale);
  return buildPageMetadata({
    // "NFL Standings" stays first: this URL ranks across Bing/Yahoo/DuckDuckGo and Google.
    title: [t("standings.metaTitle", { year: season.year, day }), t("standings.metaTitleSuffix")],
    description: t("standings.metaDescription", { day, leaders: leaders.length ? t("standings.metaLeaders", { leaders: leaders.join(t("standings.and")) }) : "" }),
    canonical: "/nfl/standings",
    locale,
  });
}

export const revalidate = 300;

export default async function NflStandingsPage() {
  const i18n = await getI18n();
  const { t } = i18n;
  const [standings, season] = await Promise.all([getStandings(), getSeason()]);
  const label = season ? t(isHistoricalNflSeason(season.year) ? "common.archiveLabel" : "common.seasonLabel", { year: season.year }) : "NFL";
  const historical = season ? isHistoricalNflSeason(season.year) : false;
  const lastSync = standings.length > 0 ? new Date(Math.min(...standings.map(s => s.lastUpdated.getTime()))) : null;

  const byConference: Record<"AFC" | "NFC", typeof standings> = { AFC: [], NFC: [] };
  for (const s of standings) {
    const conf = s.team.conference;
    if (conf === "NFC" || conf === "AFC") byConference[conf].push(s);
  }
  const datasetSchema = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `${season?.year ?? "Current"} NFL NFC and AFC standings`,
    description: "Season-scoped regular-season records with wins, losses, ties, points for, points against and streaks.",
    url: `https://superbowl.gg${i18n.href("/nfl/standings")}`,
    ...(lastSync ? { dateModified: lastSync.toISOString() } : {}),
    ...(season ? { temporalCoverage: String(season.year) } : {}),
    variableMeasured: ["wins", "losses", "ties", "winning percentage", "points for", "points against", "streak"],
    creator: { "@type": "Organization", name: "Superbowl.gg", url: "https://superbowl.gg" },
    isBasedOn: "https://github.com/nflverse/nflverse-data",
  };

  const summary = standingsSummary(standings, i18n);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datasetSchema).replace(/</g, "\\u003c") }} />
      {summary.faq.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(summary.faq)).replace(/</g, "\\u003c") }} /> : null}
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.standings") }]} />
      <SeoHubShell title={historical || !season ? t("standings.title", { label }) : t("standings.titleCurrent", { year: season.year })} description={historical ? t("standings.historicalShell") : t("standings.description")} links={[{ href: "#nfc", label: t("standings.linkNfc") }, { href: "#afc", label: t("standings.linkAfc") }, { href: "#divisions", label: t("standings.linkDivisions") }, ...(historical ? [] : [{ href: "/nfl/playoffs", label: t("standings.linkPlayoffs") }, { href: "/nfl/playoff-predictor", label: t("standings.linkPredictor") }]), { href: "/widgets?widget=standings", label: t("standings.linkEmbed") }]}>
        <p className="text-sm text-brand-muted">{t("standings.regularSeason", { year: season?.year ?? "" })} {lastSync ? <>{t("standings.updated")} <time dateTime={lastSync.toISOString()}>{i18n.date(lastSync, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} {t("common.et")}</time>.</> : null} <Link className="underline" href="/data-methodology">{t("common.methodology")}</Link>.</p>
        {!historical ? <KeyGamesStrip /> : null}
        {standings.length === 0 ? (
          <EmptyState title={t("standings.empty")} />
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-6 2xl:grid-cols-2">
            {(["NFC", "AFC"] as const).map((conf) => {
              const confRows = sortStandings(byConference[conf]);
              if (!confRows.length) return null;
              return (
                <section id={conf.toLowerCase()} key={conf} className="min-w-0 scroll-mt-20 rounded-xl border border-brand-border">
                  <h2 className="bg-brand-surface px-4 py-2.5 font-display text-sm font-semibold text-brand-text">
                    {t("standings.conference", { conference: conf })}
                  </h2>
                  <StandingsTable standings={confRows} mode="conference" />
                </section>
              );
            })}
          </div>
        )}
        {!historical ? <PlayoffOddsTable /> : null}
        <section id="divisions" className="min-w-0 scroll-mt-20 space-y-4">
          <h2 className="font-display text-2xl font-semibold">{t("standings.divisionsHeading")}</h2>
          <div className="grid min-w-0 grid-cols-1 gap-4 2xl:grid-cols-2">{(["NFC", "AFC"] as const).flatMap(conf => ["East", "North", "South", "West"].map(division => {
            const rows = sortStandings(byConference[conf].filter(s => s.team.division?.split(" ").at(-1) === division));
            return rows.length ? <section key={`${conf}-${division}`} id={`${conf.toLowerCase()}-${division.toLowerCase()}`} className="min-w-0 rounded-xl border border-brand-border"><h3 className="bg-brand-surface px-4 py-3 font-semibold">{t("standings.division", { conference: conf, division })}</h3><StandingsTable standings={rows} mode="division" /></section> : null;
          }))}</div>
        </section>
        <section className="card space-y-3 text-sm leading-6 text-brand-muted">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("standings.howTitle")}</h2>
          <p>{t("standings.how1")}</p>
          <p>{t("standings.how2")} <Link href="/nfl/playoffs" className="underline">{t("standings.how2Link")}</Link>.</p>
          <p>{t("standings.how3")} <Link href="/nfl/teams" className="underline">{t("standings.how3Teams")}</Link>, <Link href="/nfl/schedule" className="underline">{t("standings.how3Schedule")}</Link> · <Link href="/nfl/stats" className="underline">{t("standings.how3Stats")}</Link>.</p>
        </section>
        {!historical && summary.faq.length ? (
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-brand-text">{t("standings.faqTitle")}</h2>
            {summary.faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
          </section>
        ) : null}
        {!historical ? <PoolPromo /> : null}
        <RelatedNflHubs context="standings" excludeHref="/nfl/standings" />
      </SeoHubShell>
    </>
  );
}
