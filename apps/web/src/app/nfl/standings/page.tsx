import type { Metadata } from "next";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { EmptyState } from "@/components/ui";
import { StandingsTable } from "@/components/standings-table";
import { getSeason, getStandings } from "@/lib/data";
import { isHistoricalNflSeason, nflSeasonLabel } from "@/lib/season";
import { sortStandings } from "@/lib/standings";
import Link from "next/link";
import { faqJsonLd, standingsSummary } from "@/lib/answers";
import { KeyGamesStrip } from "@/components/next-game-cta";
import { PlayoffOddsTable } from "@/components/futures-markets";

export async function generateMetadata(): Promise<Metadata> {
  const season = await getSeason();
  const label = season ? nflSeasonLabel(season.year) : "NFL";
  if (!season || isHistoricalNflSeason(season.year)) {
    return buildPageMetadata({
      title: `${label} Standings — NFC & AFC`,
      description: `Final ${season?.year ?? ""} NFL NFC & AFC conference and division standings, records, points for/against and streaks.`,
      canonical: "/nfl/standings",
    });
  }
  const rows = await getStandings();
  const leader = (conference: string) => rows.filter((row) => row.team.conference === conference).sort((a, b) => (b.wins + b.ties / 2) / Math.max(1, b.wins + b.losses + b.ties) - (a.wins + a.ties / 2) / Math.max(1, a.wins + a.losses + a.ties))[0];
  const leaders = ["AFC", "NFC"].map(leader).filter((row): row is NonNullable<typeof row> => Boolean(row)).map((row) => `${row.team.name.split(" ").at(-1)} (${row.wins}-${row.losses}${row.ties ? `-${row.ties}` : ""})`);
  return buildPageMetadata({
    // "NFL Standings" stays first: this URL ranks across Bing/Yahoo/DuckDuckGo and Google.
    title: [`NFL Standings ${season.year} (${easternDay()}): AFC, NFC`, " & Playoff Odds"],
    description: `Updated ${easternDay()}${leaders.length ? `: ${leaders.join(" and ")} lead the AFC and NFC` : ""}. All 8 NFL divisions with W-L records, games back, streaks & live playoff odds.`,
    canonical: "/nfl/standings",
  });
}

export const revalidate = 300;

export default async function NflStandingsPage() {
  const [standings, season] = await Promise.all([getStandings(), getSeason()]);
  const label = season ? nflSeasonLabel(season.year) : "NFL";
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
    url: "https://superbowl.gg/nfl/standings",
    ...(lastSync ? { dateModified: lastSync.toISOString() } : {}),
    ...(season ? { temporalCoverage: String(season.year) } : {}),
    variableMeasured: ["wins", "losses", "ties", "winning percentage", "points for", "points against", "streak"],
    creator: { "@type": "Organization", name: "Superbowl.gg", url: "https://superbowl.gg" },
    isBasedOn: "https://github.com/nflverse/nflverse-data",
  };

  const summary = standingsSummary(standings);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datasetSchema).replace(/</g, "\\u003c") }} />
      {summary.faq.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(summary.faq)).replace(/</g, "\\u003c") }} /> : null}
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Standings" }]} />
      <SeoHubShell title={`${label} Standings`} description={historical ? "Final NFC and AFC conference and division standings." : "NFC and AFC standings: team records, winning percentage, points scored and recent form."} links={[{ href: "#nfc", label: "NFC standings" }, { href: "#afc", label: "AFC standings" }, { href: "#divisions", label: "Division standings" }, ...(historical ? [] : [{ href: "/nfl/playoffs", label: "Playoff chances" }, { href: "/nfl/playoff-predictor", label: "Playoff predictor" }]), { href: "/widgets?widget=standings", label: "Embed live widget" }]}>
        <p className="text-sm text-brand-muted">Regular season · {season?.year ?? "Season unavailable"}. {lastSync ? <>Updated <time dateTime={lastSync.toISOString()}>{lastSync.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} ET</time>.</> : null} <Link className="underline" href="/data-methodology">Sources and methodology</Link>.</p>
        {!historical ? <KeyGamesStrip /> : null}
        {standings.length === 0 ? (
          <EmptyState title="Standings update once games finish" />
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-6 2xl:grid-cols-2">
            {(["NFC", "AFC"] as const).map((conf) => {
              const confRows = sortStandings(byConference[conf]);
              if (!confRows.length) return null;
              return (
                <section id={conf.toLowerCase()} key={conf} className="min-w-0 scroll-mt-20 rounded-xl border border-brand-border">
                  <h2 className="bg-brand-surface px-4 py-2.5 font-display text-sm font-semibold text-brand-text">
                    {conf} standings
                  </h2>
                  <StandingsTable standings={confRows} mode="conference" />
                </section>
              );
            })}
          </div>
        )}
        {!historical ? <PlayoffOddsTable /> : null}
        <section id="divisions" className="min-w-0 scroll-mt-20 space-y-4">
          <h2 className="font-display text-2xl font-semibold">NFL division standings</h2>
          <div className="grid min-w-0 grid-cols-1 gap-4 2xl:grid-cols-2">{(["NFC", "AFC"] as const).flatMap(conf => ["East", "North", "South", "West"].map(division => {
            const rows = sortStandings(byConference[conf].filter(s => s.team.division?.split(" ").at(-1) === division));
            return rows.length ? <section key={`${conf}-${division}`} id={`${conf.toLowerCase()}-${division.toLowerCase()}`} className="min-w-0 rounded-xl border border-brand-border"><h3 className="bg-brand-surface px-4 py-3 font-semibold">{conf} {division} standings</h3><StandingsTable standings={rows} mode="division" /></section> : null;
          }))}</div>
        </section>
        <section className="card space-y-3 text-sm leading-6 text-brand-muted">
          <h2 className="font-display text-xl font-semibold text-brand-text">How to read the NFL standings</h2>
          <p>W, L and T are wins, losses and ties. PCT is winning percentage, with a tie counting as half a win. PF and PA are points for and against; Strk is the current streak. GB compares records with the conference leader and is not an NFL playoff tiebreaker.</p>
          <p>These tables show regular-season records. Teams with the same winning percentage are displayed by record and point differential; that display order does not establish official playoff seeds. See the <Link href="/nfl/playoffs" className="underline">playoff picture and tiebreaker explanation</Link>.</p>
          <p>Explore <Link href="/nfl/teams" className="underline">all NFL teams</Link>, the <Link href="/nfl/schedule" className="underline">remaining schedule</Link> and <Link href="/nfl/stats" className="underline">player statistical leaders</Link>.</p>
        </section>
        {!historical && summary.faq.length ? (
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-brand-text">NFL standings FAQ</h2>
            {summary.faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
          </section>
        ) : null}
        <RelatedNflHubs context="standings" excludeHref="/nfl/standings" />
      </SeoHubShell>
    </>
  );
}
