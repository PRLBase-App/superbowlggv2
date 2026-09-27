import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { Card, TeamBadge } from "@/components/ui";
import { getSeason, getStandings } from "@/lib/data";
import { prisma } from "@sbgg/db";
import { playoffPicture } from "@sbgg/core";

export const metadata: Metadata = { title: "NFL Playoffs & Playoff Picture", description: "Current NFL division winners and wildcard contenders, with unresolved playoff tiebreakers explained." };
export const revalidate = 600;

export default async function NflPlayoffsPage() {
  const [standings, season] = await Promise.all([getStandings(), getSeason()]);
  const games = season ? await prisma.game.findMany({ where: { seasonId: season.id, seasonType: "REGULAR", status: "FINAL" }, select: { homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true } }) : [];
  return <>
    <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Playoffs" }]} />
    <SeoHubShell title="NFL Playoff Picture" description="Current-season division winners and wildcard contenders, with unresolved tiebreakers identified.">
      <p className="text-sm leading-6 text-brand-muted">Four division winners receive the first four conference seeds; the next three places are wildcards. Projections use completed regular-season results and supported NFL tiebreakers. An unresolved tie is not assigned an invented seed. <Link href="/nfl/standings" className="underline">View all NFC and AFC records</Link>.</p>
      <div className="grid gap-6 lg:grid-cols-2">{(["NFC", "AFC"] as const).map(conf => {
        const teams = standings.filter(s => s.team.conference === conf);
        const slots = playoffPicture(teams.map(s => ({ id: s.teamId, conference: conf, division: s.team.division ?? "", wins: s.wins, losses: s.losses, ties: s.ties })), games);
        return <section key={conf} className="space-y-4"><h2 className="font-display text-xl font-semibold">{conf} — playoff outlook</h2>
          {!slots.length ? <p className="text-sm text-brand-muted">A complete conference dataset is not available.</p> : null}
          {slots.map(slot => <section key={slot.seed} className="space-y-2"><h3 className="text-sm font-semibold">{slot.candidates.length === 1 ? `Projected seed ${slot.seed}` : "Tiebreaker unresolved"}</h3><p className="text-xs text-brand-muted">{slot.reason}</p>
            {slot.candidates.map(id => teams.find(t => t.teamId === id)).filter(s => s != null).map(s => <Card key={s.id} className="flex items-center justify-between gap-3 !p-3"><div className="flex items-center gap-3"><TeamBadge abbr={s.team.abbreviation} color={s.team.primaryColor} logoUrl={s.team.logoUrl} size="sm" /><Link className="text-sm font-medium hover:underline" href={`/nfl/teams/${s.team.slug}`}>{s.team.name}</Link></div><span className="scoreboard-num whitespace-nowrap text-sm">{s.wins}-{s.losses}{s.ties ? `-${s.ties}` : ""}</span></Card>)}
          </section>)}
        </section>;
      })}</div>
      <p className="text-sm leading-6 text-brand-muted">This projection is not an official clinching result. Head-to-head, division/common-game and conference records are evaluated where available. Later tiebreakers requiring complete league-wide rankings or net touchdowns remain unresolved. <a className="underline" href="https://www.nfl.com/standings/tie-breaking-procedures">Official NFL tiebreaking procedures</a> · <Link className="underline" href="/data-methodology">Our data methodology</Link>.</p>
    </SeoHubShell>
  </>;
}
