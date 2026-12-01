import type { Metadata } from "next";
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
  return {
    // "NFL Standings" stays first: this URL is the top organic landing page on Bing/Yahoo/DuckDuckGo.
    title: season && !isHistoricalNflSeason(season.year) ? `NFL Standings ${season.year}: AFC & NFC Standings by Division` : `${label} Standings — NFC & AFC`,
    description: season && isHistoricalNflSeason(season.year)
      ? `Final ${season.year} NFL standings from the configured sports provider.`
      : `Live ${season?.year ?? ""} NFL standings for all 8 divisions: records, win percentage, points for and against, streaks and who leads the AFC and NFC, updated after every game.`,
    alternates: { canonical: "/nfl/standings" },
  };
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
      <SeoHubShell title={`${label} Standings`} description={historical ? "Final conference and division standings from the archived provider season." : "NFC and AFC standings: team records, winning percentage, points scored and recent form."} links={[{ href: "#nfc", label: "NFC standings" }, { href: "#afc", label: "AFC standings" }, { href: "#divisions", label: "Division standings" }]}>
        <p className="text-sm text-brand-muted">Regular season · {season?.year ?? "Season unavailable"}. {lastSync ? <>Last complete-table observation: <time dateTime={lastSync.toISOString()}>{lastSync.toLocaleString("en-US", { timeZone: "America/New_York" })} ET</time>.</> : null} <Link className="underline" href="/data-methodology">Sources and methodology</Link>.</p>
        {!historical && standings.length ? <p className="card text-[15px] leading-7 text-brand-text" data-answer>{summary.answer} <Link href="/predict" className="font-semibold text-brand-primary hover:underline">Pick this week&apos;s games free</Link>.</p> : null}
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
      </SeoHubShell>
    </>
  );
}
