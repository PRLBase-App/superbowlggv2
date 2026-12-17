import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo-titles";
import { currentNflSeasonYear } from "@/lib/season";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import Link from "@/components/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { SlateCard } from "@/components/slate";
import { Spoiler } from "@/components/spoiler";
import { faqJsonLd, recordText } from "@/lib/answers";
import { GAME_TYPE_LABEL, getMatchupSummary, getMatchupTeams, getNextMeeting, getRecentMeeting, isGameWeek, matchupSlug, resolveMatchup, type MatchupTeam } from "@/lib/matchups";
import { getSlateGames } from "@/lib/prediction-data";
import { marketsFor } from "@/lib/ticker";
import { getSessionUser } from "@/lib/session";

const ET = "America/New_York";
const dateText = (date: Date) => date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const matchup = await resolveMatchup(slug);
  if (!matchup) return { title: "Matchup not found" };
  const { a, b } = matchup;
  const [summary, next, recent] = await Promise.all([getMatchupSummary(a, b), getNextMeeting(a, b), getRecentMeeting(a, b)]);
  const leader = summary.aWins === summary.bWins ? null : summary.aWins > summary.bWins ? a : b;
  const series = leader ? `${leader.shortName} lead ${Math.max(summary.aWins, summary.bWins)}-${Math.min(summary.aWins, summary.bWins)}${summary.ties ? `-${summary.ties}` : ""}` : `series tied ${summary.aWins}-${summary.bWins}`;
  const nextText = next ? `, next game ${next.scheduledAt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: ET })}` : "";
  const year = currentNflSeasonYear();
  const hi = Math.max(summary.aWins, summary.bWins);
  const lo = Math.min(summary.aWins, summary.bWins);
  const shortDate = (date: Date) => date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: ET });
  // Game week: searchers want this game (score, kickoff, TV), so the title leads with it; the series stays as context.
  if (recent && (!next || !isGameWeek(next.scheduledAt))) {
    const aScore = recent.homeTeamId === a.id ? recent.homeScore : recent.awayScore;
    const bScore = recent.homeTeamId === a.id ? recent.awayScore : recent.homeScore;
    return buildPageMetadata({
      title: [`${a.shortName} vs ${b.shortName} (${shortDate(recent.scheduledAt)})`, `: Final Score ${aScore ?? ""}-${bScore ?? ""}`, " & Head-to-Head"],
      description: `${a.name} vs ${b.name} final score from ${dateText(recent.scheduledAt)}: ${a.shortName} ${aScore ?? "–"}, ${b.shortName} ${bScore ?? "–"}. Box score, plus the head-to-head series since 1999 (${series}).`,
      canonical: `/nfl/matchups/${matchup.canonical}`,
    });
  }
  if (next && isGameWeek(next.scheduledAt)) {
    return buildPageMetadata({
      title: [`${a.shortName} vs ${b.shortName} (${shortDate(next.scheduledAt)})`, ": Time, TV, Odds", " & Head-to-Head"],
      description: `${a.name} vs ${b.name} on ${next.scheduledAt.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: ET })} ET${next.broadcast ? ` on ${next.broadcast}` : ""}: odds, free pick and the head-to-head series since 1999 (${series}).`,
      canonical: `/nfl/matchups/${matchup.canonical}`,
    });
  }
  return buildPageMetadata({
    title: [
      `${a.shortName} vs ${b.shortName}`,
      next ? `: ${year} Odds & H2H` : " Head-to-Head",
      ` (${hi}-${lo})`,
      next ? " · History" : " & History",
    ],
    description: `${a.name} vs ${b.name} head-to-head since 1999: ${summary.meetings.length} games, ${series}${summary.last ? `; last ${dateText(summary.last.gameday)}` : ""}${nextText}. Scores, odds & pick.`,
    canonical: `/nfl/matchups/${matchup.canonical}`,
  });
}

export const revalidate = 3600;

function otherDivisionRivals(team: MatchupTeam, teams: MatchupTeam[]) {
  return teams.filter((other) => other.id !== team.id && other.division && other.division === team.division);
}

export default async function MatchupPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const matchup = await resolveMatchup(slug);
  if (!matchup) notFound();
  if (matchup.canonical !== slug.toLowerCase()) permanentRedirect(`/nfl/matchups/${matchup.canonical}`);
  const { a, b } = matchup;
  const [summary, next, recent, teams, user] = await Promise.all([getMatchupSummary(a, b), getNextMeeting(a, b), getRecentMeeting(a, b), getMatchupTeams(), getSessionUser()]);
  const [nextGame] = next ? await getSlateGames({ gameIds: [next.id] }) : [];
  const market = next ? (await marketsFor([next.id], new Date())).get(next.id) ?? null : null;
  const nameOf = (id: string | null) => (id === a.id ? a.name : id === b.id ? b.name : "Neither team");
  const leader = summary.aWins === summary.bWins ? null : summary.aWins > summary.bWins ? a : b;
  const last = summary.last;
  const lastText = last ? `${dateText(last.gameday)} (${GAME_TYPE_LABEL[last.gameType] ?? last.gameType}${last.gameType === "REG" ? `, Week ${last.week}` : ""}): ${last.winnerId ? `${nameOf(last.winnerId)} won ${Math.max(last.aScore, last.bScore)}-${Math.min(last.aScore, last.bScore)}` : `tied ${last.aScore}-${last.bScore}`}${last.overtime ? " in overtime" : ""}` : null;
  const nextText = next ? `${next.scheduledAt.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: ET })} ET${next.broadcast ? ` on ${next.broadcast}` : ""}, ${next.homeTeamId === a.id ? `at the ${a.name}` : `at the ${b.name}`}` : null;
  const answer = summary.meetings.length
    ? `The ${a.name} and ${b.name} have met ${summary.meetings.length} times since 1999. ${leader ? `The ${leader.shortName} lead the series ${recordText({ wins: Math.max(summary.aWins, summary.bWins), losses: Math.min(summary.aWins, summary.bWins), ties: summary.ties })}` : `The series is tied ${summary.aWins}-${summary.bWins}${summary.ties ? `-${summary.ties}` : ""}`}${summary.playoffMeetings ? `, including ${summary.playoffMeetings} playoff meeting${summary.playoffMeetings === 1 ? "" : "s"}` : ""}. ${lastText ? `Last meeting: ${lastText}.` : ""}${nextText ? ` Next meeting: ${nextText}.` : ""}`
    : `The ${a.name} and ${b.name} have not played each other since 1999 in our records.${nextText ? ` Next meeting: ${nextText}.` : ""}`;
  const faq = [
    { question: `Who has won more games between the ${a.shortName} and ${b.shortName}?`, answer: leader ? `Since 1999 the ${leader.name} lead the series ${Math.max(summary.aWins, summary.bWins)}-${Math.min(summary.aWins, summary.bWins)}${summary.ties ? ` with ${summary.ties} tie${summary.ties === 1 ? "" : "s"}` : ""}.` : `The series is even at ${summary.aWins}-${summary.bWins} since 1999.` },
    ...(lastText ? [{ question: `When did the ${a.shortName} and ${b.shortName} last play?`, answer: `${lastText}.` }] : []),
    ...(nextText ? [{ question: `When do the ${a.shortName} and ${b.shortName} play next?`, answer: `${nextText}.` }] : []),
    ...(summary.playoffMeetings ? [{ question: `Have the ${a.shortName} and ${b.shortName} met in the playoffs?`, answer: `Yes, ${summary.playoffMeetings} time${summary.playoffMeetings === 1 ? "" : "s"} since 1999: ${a.shortName} ${summary.aPlayoffWins}, ${b.shortName} ${summary.bPlayoffWins}.` }] : []),
  ];
  const related = [...otherDivisionRivals(a, teams).map((t) => [a, t] as const), ...otherDivisionRivals(b, teams).map((t) => [b, t] as const)].filter(([x, y]) => !(x.id === a.id && y.id === b.id) && !(x.id === b.id && y.id === a.id)).slice(0, 8);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Matchups", href: "/nfl/matchups" }, { label: `${a.shortName} vs ${b.shortName}` }]} />
      <SeoHubShell title={`${a.shortName} vs ${b.shortName}`} description={`Head-to-head history since 1999, last meeting${next ? ", next game, odds and a free pick" : ""}.`} links={[{ href: `/nfl/teams/${a.slug}`, label: a.name }, { href: `/nfl/teams/${b.slug}`, label: b.name }, { href: "/nfl/matchups", label: "All rivalries" }]}>
        {recent ? (() => {
          const aScore = recent.homeTeamId === a.id ? recent.homeScore : recent.awayScore;
          const bScore = recent.homeTeamId === a.id ? recent.awayScore : recent.homeScore;
          return (
            <section className="card mb-6 border-brand-primary/40" aria-labelledby="latest-result">
              <h2 id="latest-result" className="text-xs font-bold uppercase tracking-wide text-brand-primary">Latest result · {dateText(recent.scheduledAt)}</h2>
              <p className="mt-2 font-display text-2xl font-bold text-brand-text"><Spoiler id={recent.id}>{`${a.shortName} ${aScore ?? "–"}, ${b.shortName} ${bScore ?? "–"}`}</Spoiler></p>
              <Link href={`/games/${recent.id}`} className="mt-2 inline-block text-sm font-semibold text-brand-primary hover:underline">Box score, stats and recap →</Link>
            </section>
          );
        })() : null}
        <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{answer}</p>
        {nextGame ? <div className="mb-6"><h2 className="mb-3 font-display text-xl font-semibold text-brand-text">Next meeting</h2><SlateCard game={nextGame} authenticated={Boolean(user)} market={market} /></div> : null}
        <section className="mb-6 grid gap-3 sm:grid-cols-4">
          {[
            { label: `${a.shortName} wins`, value: summary.aWins },
            { label: `${b.shortName} wins`, value: summary.bWins },
            { label: "Ties", value: summary.ties },
            { label: "Avg score", value: summary.aAvg !== null ? `${summary.aAvg}–${summary.bAvg}` : "—" },
          ].map((stat) => <div key={stat.label} className="card !p-4"><p className="text-xs font-semibold text-brand-muted">{stat.label}</p><p className="scoreboard-num mt-1 text-2xl text-brand-text">{stat.value}</p></div>)}
        </section>
        {summary.meetings.length ? (
          <section className="mb-6">
            <h2 className="mb-3 font-display text-xl font-semibold text-brand-text">Every meeting since 1999</h2>
            <div className="overflow-x-auto rounded-xl border border-brand-border">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-brand-surface"><tr><th className="table-head px-3 py-2 text-left">Date</th><th className="table-head px-3 py-2 text-left">Game</th><th className="table-head px-3 py-2 text-left">Winner</th><th className="table-head px-3 py-2 text-right">Score ({a.abbreviation}–{b.abbreviation})</th></tr></thead>
                <tbody className="divide-y divide-brand-border">
                  {summary.meetings.slice(0, 40).map((m) => <tr key={m.id}><td className="px-3 py-2 text-brand-muted">{dateText(m.gameday)}</td><td className="px-3 py-2">{GAME_TYPE_LABEL[m.gameType] ?? m.gameType}{m.gameType === "REG" ? ` · Wk ${m.week}` : ""} · {m.aHome ? `at ${a.abbreviation}` : `at ${b.abbreviation}`}</td><td className="px-3 py-2 font-semibold">{m.winnerId ? (m.winnerId === a.id ? a.shortName : b.shortName) : "Tie"}{m.overtime ? " (OT)" : ""}</td><td className="scoreboard-num px-3 py-2 text-right">{m.aScore}–{m.bScore}</td></tr>)}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
        <section className="mb-6 space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{a.shortName} vs {b.shortName} FAQ</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        {related.length ? (
          <section>
            <h2 className="mb-3 font-display text-lg font-semibold text-brand-text">More division rivalries</h2>
            <div className="flex flex-wrap gap-2">{related.map(([x, y]) => <Link key={`${x.id}-${y.id}`} href={`/nfl/matchups/${matchupSlug(x, y)}`} className="rounded-full border border-brand-border px-3 py-1.5 text-sm font-semibold text-brand-text hover:border-brand-primary hover:text-brand-primary">{x.shortName} vs {y.shortName}</Link>)}</div>
          </section>
        ) : null}
        <p className="mt-6 text-xs text-brand-muted">Results since the 1999 season from nflverse open data (relocated franchises counted under their current team), including playoffs.</p>
        <RelatedNflHubs context="matchup" excludeHref={`/nfl/matchups/${matchup.canonical}`} />
      </SeoHubShell>
    </>
  );
}
