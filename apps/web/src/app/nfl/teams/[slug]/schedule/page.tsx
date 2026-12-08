import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { prisma } from "@sbgg/db";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { NextGameCta } from "@/components/next-game-cta";
import { faqJsonLd, recordText } from "@/lib/answers";
import { currentNflSeasonYear, gameWeekTitle } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { Spoiler } from "@/components/spoiler";

const ET = "America/New_York";

const load = cache(async (slug: string) => {
  const team = await prisma.team.findUnique({ where: { slug }, select: { id: true, name: true, shortName: true, slug: true, division: true, conference: true } });
  if (!team) return null;
  const year = currentNflSeasonYear();
  const games = await prisma.game.findMany({
    where: { season: { year }, seasonType: { not: "PRE" }, OR: [{ homeTeamId: team.id }, { awayTeamId: team.id }] },
    include: { homeTeam: { select: { name: true, shortName: true, abbreviation: true, slug: true } }, awayTeam: { select: { name: true, shortName: true, abbreviation: true, slug: true } } },
    orderBy: { scheduledAt: "asc" },
  });
  const standing = await prisma.standing.findFirst({ where: { teamId: team.id, season: { year } }, select: { wins: true, losses: true, ties: true } });
  return { team, games, standing, year };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Team not found" };
  const { team, games, year, standing } = data;
  const isFranchise = team.conference === "AFC" || team.conference === "NFC";
  const next = games.find((game) => game.status === "SCHEDULED" || game.status === "LIVE");
  const opp = next ? (next.homeTeamId === team.id ? next.awayTeam : next.homeTeam) : null;
  const nextWhen = next
    ? `${next.scheduledAt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: ET })} ${next.scheduledAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: ET })} ET`
    : null;
  return buildPageMetadata({
    title: [`${team.shortName} Schedule ${year}`, standing ? ` (${recordText(standing)})` : null, ": Next Game, TV & Results"],
    description: `${year} ${team.name} schedule${standing ? ` (${recordText(standing)})` : ""}${opp && nextWhen ? `: next ${next?.homeTeamId === team.id ? "vs" : "at"} ${opp.shortName} (${nextWhen}${next?.broadcast ? `, ${next.broadcast}` : ""})` : ""}. Every date, TV channel & score.`,
    canonical: `/nfl/teams/${team.slug}/schedule`,
    robots: isFranchise ? undefined : { index: false, follow: true },
  });
}

export const revalidate = 600;

export default async function TeamSchedulePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { team, games, standing, year } = data;
  const next = games.find((game) => game.status === "SCHEDULED" || game.status === "LIVE");
  const remaining = games.filter((game) => game.status === "SCHEDULED");
  const when = (date: Date) => `${date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: ET })}, ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: ET })} ET`;
  const opponentOf = (game: (typeof games)[number]) => (game.homeTeamId === team.id ? game.awayTeam : game.homeTeam);
  const answer = `The ${team.name} play ${games.length} games in the ${year} season${standing ? ` and are ${recordText(standing)}` : ""}.${next ? ` Next: ${next.homeTeamId === team.id ? "vs." : "at"} the ${opponentOf(next).name} on ${when(next.scheduledAt)}${next.broadcast ? ` on ${next.broadcast}` : ""}.` : ""} ${remaining.length ? `${remaining.length} game${remaining.length === 1 ? "" : "s"} remain.` : "The regular season is complete."}`;
  const faq = [
    ...(next ? [{ question: `When do the ${team.shortName} play next?`, answer: `The ${team.name} ${next.homeTeamId === team.id ? "host" : "visit"} the ${opponentOf(next).name} on ${when(next.scheduledAt)}.` }] : []),
    ...(next?.broadcast ? [{ question: `What channel is the ${team.shortName} game on?`, answer: `The next ${team.shortName} game (${next.homeTeamId === team.id ? "vs." : "at"} ${opponentOf(next).shortName}) airs on ${next.broadcast}.` }] : []),
    { question: `How many games do the ${team.shortName} have left?`, answer: remaining.length ? `${remaining.length} regular-season or playoff game${remaining.length === 1 ? "" : "s"} remain on the ${year} schedule.` : `No games remain on the published ${year} schedule.` },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Teams", href: "/nfl/teams" }, { label: team.name, href: `/nfl/teams/${team.slug}` }, { label: "Schedule" }]} />
      <SeoHubShell title={`${team.name} schedule ${year}`} description="Every game with kickoff time, TV channel and result." links={[{ href: `/nfl/teams/${team.slug}`, label: "Standings & stats" }, { href: `/nfl/teams/${team.slug}/roster`, label: "Roster" }, { href: "/nfl/tv-schedule", label: "This week on TV" }]}>
        <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{answer}</p>
        <NextGameCta teamId={team.id} sticky />
        <div className="overflow-x-auto rounded-xl border border-brand-border">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-brand-surface"><tr><th className="table-head px-3 py-2 text-left">Week</th><th className="table-head px-3 py-2 text-left">Date (ET)</th><th className="table-head px-3 py-2 text-left">Opponent</th><th className="table-head px-3 py-2 text-left">TV</th><th className="table-head px-3 py-2 text-right">Result</th></tr></thead>
            <tbody className="divide-y divide-brand-border">
              {games.map((game) => {
                const home = game.homeTeamId === team.id;
                const opponent = opponentOf(game);
                const own = home ? game.homeScore : game.awayScore;
                const opp = home ? game.awayScore : game.homeScore;
                const final = game.status === "FINAL";
                return (
                  <tr key={game.id} className="hover:bg-brand-surface">
                    <td className="px-3 py-2 text-brand-muted">{gameWeekTitle(game.seasonType, game.week).replace("NFL ", "")}</td>
                    <td className="px-3 py-2">{when(game.scheduledAt)}</td>
                    <td className="px-3 py-2"><Link href={`/games/${game.id}`} className="font-semibold text-brand-text hover:text-brand-primary">{home ? "vs" : "@"} {opponent.name}</Link></td>
                    <td className="px-3 py-2 text-brand-muted">{game.broadcast ?? "—"}</td>
                    <td className={`scoreboard-num px-3 py-2 text-right ${final ? (own > opp ? "text-brand-success" : own < opp ? "text-brand-danger" : "") : ""}`}>{final ? <Spoiler id={game.id}>{`${own > opp ? "W" : own < opp ? "L" : "T"} ${own}-${opp}`}</Spoiler> : game.status === "LIVE" ? <>LIVE <Spoiler id={game.id}>{`${own}-${opp}`}</Spoiler></> : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <section className="mt-8 space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{team.shortName} schedule FAQ</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="schedule" excludeHref={`/nfl/teams/${team.slug}/schedule`} />
      </SeoHubShell>
    </>
  );
}
