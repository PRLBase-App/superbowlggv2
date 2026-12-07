import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { PlayoffOddsTable } from "@/components/futures-markets";
import { Card, TeamBadge } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { getSeason, getStandings } from "@/lib/data";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { prisma } from "@sbgg/db";
import { playoffPicture } from "@sbgg/core";

export async function generateMetadata(): Promise<Metadata> {
  const year = currentNflSeasonYear();
  const standings = await getStandings();
  const leader = (conf: "AFC" | "NFC") => standings
    .filter((s) => s.team.conference === conf)
    .sort((a, b) => (b.wins + b.ties / 2) / Math.max(1, b.wins + b.losses + b.ties) - (a.wins + a.ties / 2) / Math.max(1, a.wins + a.losses + a.ties))[0];
  const afc = leader("AFC");
  const nfc = leader("NFC");
  const seedsSnippet = afc && nfc
    ? `${afc.team.shortName} (${afc.wins}-${afc.losses}) & ${nfc.team.shortName} (${nfc.wins}-${nfc.losses}) lead the race.`
    : "";
  return buildPageMetadata({
    title: [`${year} NFL Playoff Picture (${easternDay()})`, ": Seeds 1–7 & Odds"],
    description: `Live ${year} NFL playoff picture updated ${easternDay()}: projected AFC & NFC seeds 1–7, wildcard race, tiebreakers and playoff odds.${seedsSnippet ? ` ${seedsSnippet}` : ""}`,
    canonical: "/nfl/playoffs",
  });
}

export const revalidate = 600;

function playoffMarketsCutoff(): Date {
  return new Date(Date.now() - 2 * 86_400_000);
}

export default async function NflPlayoffsPage() {
  const year = currentNflSeasonYear();
  const [standings, season, playoffMarkets] = await Promise.all([
    getStandings(),
    getSeason(),
    prisma.futuresMarket.findMany({
      where: { kind: "POSTSEASON", active: true, teamId: { not: null }, observedAt: { gt: playoffMarketsCutoff() } },
      select: { teamId: true, yesPrice: true },
    }),
  ]);
  const playoffPct = new Map(playoffMarkets.filter((row) => row.teamId).map((row) => [row.teamId!, Math.round(row.yesPrice * 100)]));
  const games = season ? await prisma.game.findMany({ where: { seasonId: season.id, seasonType: "REGULAR", status: "FINAL" }, select: { homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true } }) : [];
  const faq = [
    {
      question: "How many NFL teams make the playoffs?",
      answer: "14 teams make the NFL playoffs — 7 from the AFC and 7 from the NFC. The four division winners earn seeds 1–4, and the three best remaining records earn wildcard seeds 5–7.",
    },
    {
      question: "Which NFL playoff seeds get a first-round bye?",
      answer: "Only the No. 1 seed in the AFC and the No. 1 seed in the NFC receive a Wild Card round bye and home-field advantage through the Conference Championship.",
    },
    {
      question: "When is Super Bowl LXI?",
      answer: "The 2026 NFL playoffs culminate in Super Bowl LXI on Sunday, February 14, 2027 at SoFi Stadium in Inglewood, California.",
    },
  ];

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
    <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Playoffs" }]} />
    <SeoHubShell
      title={`${year} NFL Playoff Picture`}
      description="Current-season AFC and NFC division leaders, wildcard contenders, live market-implied playoff odds and tiebreaker notes."
      links={[
        { href: "/nfl/standings", label: "Full standings" },
        { href: "/super-bowl/odds", label: "Super Bowl LXI odds" },
        { href: "/super-bowl/squares", label: "Super Bowl Squares" },
        { href: "/predict", label: "Free NFL Pick'em" },
        { href: "/widgets?widget=playoff-odds", label: "Embed live widget" },
      ]}
    >
      <p className="text-sm leading-6 text-brand-muted">Four division winners receive the first four conference seeds; the next three places are wildcards. Projections use completed regular-season results and supported NFL tiebreakers. An unresolved tie is not assigned an invented seed. <Link href="/nfl/standings" className="underline">View all NFC and AFC records</Link>.</p>
      <div className="grid gap-6 lg:grid-cols-2">{(["NFC", "AFC"] as const).map(conf => {
        const teams = standings.filter(s => s.team.conference === conf);
        const slots = playoffPicture(teams.map(s => ({ id: s.teamId, conference: conf, division: s.team.division ?? "", wins: s.wins, losses: s.losses, ties: s.ties })), games);
        return <section key={conf} className="space-y-4"><h2 className="font-display text-xl font-semibold">{conf} — playoff outlook</h2>
          {!slots.length ? <p className="text-sm text-brand-muted">A complete conference dataset is not available.</p> : null}
          {slots.map(slot => <section key={slot.seed} className="space-y-2"><h3 className="text-sm font-semibold">{slot.candidates.length === 1 ? `Projected seed ${slot.seed}` : "Tiebreaker unresolved"}</h3><p className="text-xs text-brand-muted">{slot.reason}</p>
            {slot.candidates.map(id => teams.find(t => t.teamId === id)).filter(s => s != null).map(s => {
              const odds = playoffPct.get(s.teamId);
              return <Card key={s.id} className="flex items-center justify-between gap-3 !p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <TeamBadge abbr={s.team.abbreviation} color={s.team.primaryColor} logoUrl={s.team.logoUrl} size="sm" />
                  <Link className="truncate text-sm font-medium hover:underline" href={`/nfl/teams/${s.team.slug}`}>{s.team.name}</Link>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {odds != null ? <span className="rounded-full bg-brand-primary/10 px-2 py-0.5 text-xs font-semibold text-brand-primary">{odds}% odds</span> : null}
                  <span className="scoreboard-num whitespace-nowrap text-sm">{s.wins}-{s.losses}{s.ties ? `-${s.ties}` : ""}</span>
                </div>
              </Card>;
            })}
          </section>)}
        </section>;
      })}</div>
      <PlayoffOddsTable />
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-brand-text">{year} NFL Playoffs FAQ</h2>
        {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
      </section>
      <p className="text-sm leading-6 text-brand-muted">This projection is not an official clinching result. Head-to-head, division/common-game and conference records are evaluated where available. Later tiebreakers requiring complete league-wide rankings or net touchdowns remain unresolved. <a className="underline" href="https://www.nfl.com/standings/tie-breaking-procedures">Official NFL tiebreaking procedures</a> · <Link className="underline" href="/data-methodology">Our data methodology</Link>.</p>
      <RelatedNflHubs context="playoffs" excludeHref="/nfl/playoffs" />
    </SeoHubShell>
  </>;
}
