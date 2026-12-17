import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card, EmptyState } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { buildPageMetadata } from "@/lib/seo-titles";
import { getCollegeScoreboard, getCommitteeRanking } from "@/lib/cfb/espn";

export const revalidate = 1800;

const FAQ = [
  { question: "Where do the college football rankings come from?", answer: "The top 25 comes from the College Football Playoff selection committee ranking when it is published, and from the AP Top 25 poll otherwise. Superbowl.gg shows the order as published and does not change it." },
  { question: "How does the 24-team playoff work?", answer: "As proposed for 2027, the top eight conference champions or highest-ranked teams get a first-round bye, and seeds 9 to 24 play first-round games. Later rounds re-pair the remaining teams by seed. Check the official College Football Playoff announcement for final rules." },
  { question: "Is the scoreboard live?", answer: "Scores and kickoff times come from ESPN's public feed and refresh about every five minutes. Official times and TV windows can still change, so confirm on the broadcaster before you plan." },
];

export function generateMetadata(): Metadata {
  return buildPageMetadata({
    title: ["College Football Rankings, Scores & Playoff Bracket", " · CFB Hub"],
    description: "College football top 25, this week's games with kickoff times and TV, and a 24-team College Football Playoff bracket you can fill in yourself.",
    canonical: "/college-football",
  });
}

export default async function CollegeFootballHub() {
  const [board, games] = await Promise.all([getCommitteeRanking(), getCollegeScoreboard()]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "College football" }]} />
      <SeoHubShell title="College football hub" description="Rankings, this week's games and the 24-team playoff bracket, in one place." links={[{ href: "/college-football/playoff", label: "24-team playoff bracket" }, { href: "/pools", label: "Playoff pools" }]}>
        <section className="mb-8 space-y-3">
          <h2 className="font-display text-2xl font-semibold text-brand-text">{board ? board.name : "Top 25"}</h2>
          {board?.teams.length ? (
            <Card className="!p-0 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-brand-surface2 text-left text-xs uppercase tracking-wide text-brand-muted">
                  <tr><th className="px-4 py-2">Rank</th><th className="px-4 py-2">Team</th><th className="px-4 py-2">Record</th></tr>
                </thead>
                <tbody>
                  {board.teams.slice(0, 25).map((team) => (
                    <tr key={team.teamId} className="border-t border-brand-border">
                      <td className="scoreboard-num px-4 py-2 font-semibold">{team.rank}</td>
                      <td className="px-4 py-2">{team.name}</td>
                      <td className="scoreboard-num px-4 py-2 text-brand-muted">{team.record ?? "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ) : <EmptyState title="Rankings are not available right now" body="The ESPN ranking feed did not answer. Try again in a few minutes." />}
          {board?.updated ? <p className="text-xs text-brand-muted">Last updated {new Date(board.updated).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" })} ET</p> : null}
        </section>

        <section className="mb-8 space-y-3">
          <h2 className="font-display text-2xl font-semibold text-brand-text">This week&apos;s games</h2>
          {games.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {games.slice(0, 60).map((game) => (
                <Card key={game.id} className="!p-4">
                  <p className="text-xs uppercase tracking-wide text-brand-muted">{game.status}{game.broadcast ? ` · ${game.broadcast}` : ""}</p>
                  <p className="mt-1 font-semibold text-brand-text">{game.away.rank ? `#${game.away.rank} ` : ""}{game.away.name} at {game.home.rank ? `#${game.home.rank} ` : ""}{game.home.name}</p>
                  <p className="scoreboard-num mt-1 text-sm text-brand-muted">{game.away.score ?? "–"} – {game.home.score ?? "–"} · {new Date(game.date).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} ET</p>
                </Card>
              ))}
            </div>
          ) : <EmptyState title="No games loaded" body="The scoreboard feed is not available right now." />}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-brand-text">Frequently asked</h2>
          {FAQ.map((item) => (
            <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>
          ))}
          <p className="text-sm text-brand-muted">Data comes from ESPN&apos;s public feeds. Superbowl.gg is not affiliated with ESPN or the NCAA. <Link href="/data-methodology" className="underline">How we handle sources</Link>.</p>
        </section>
      </SeoHubShell>
    </>
  );
}
