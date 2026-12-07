import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { prisma } from "@sbgg/db";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { faqJsonLd } from "@/lib/answers";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";

const GROUPS: Array<{ label: string; positions: string[] }> = [
  { label: "Quarterbacks", positions: ["QB"] },
  { label: "Running backs", positions: ["RB", "FB", "HB"] },
  { label: "Wide receivers", positions: ["WR"] },
  { label: "Tight ends", positions: ["TE"] },
  { label: "Offensive line", positions: ["T", "G", "C", "OT", "OG", "OL"] },
  { label: "Defensive line", positions: ["DE", "DT", "NT", "DL"] },
  { label: "Linebackers", positions: ["LB", "ILB", "OLB", "MLB"] },
  { label: "Defensive backs", positions: ["CB", "S", "FS", "SS", "DB", "SAF"] },
  { label: "Special teams", positions: ["K", "P", "LS", "PK"] },
];

const load = cache(async (slug: string) => {
  const team = await prisma.team.findUnique({ where: { slug }, select: { id: true, name: true, shortName: true, slug: true, conference: true } });
  if (!team) return null;
  const year = currentNflSeasonYear();
  const seasonRoster = await prisma.player.count({ where: { teamId: team.id, rosterSeason: year } });
  const players = await prisma.player.findMany({
    where: { teamId: team.id, ...(seasonRoster ? { rosterSeason: year } : {}) },
    select: { id: true, name: true, slug: true, position: true, jerseyNumber: true, status: true, college: true, experienceYears: true },
    orderBy: [{ position: "asc" }, { jerseyNumber: "asc" }],
  });
  return { team, players, year };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Team not found" };
  const { team, players, year } = data;
  const isFranchise = team.conference === "AFC" || team.conference === "NFC";
  const qbs = players.filter((player) => player.position === "QB").slice(0, 2).map((player) => player.name).join(", ");
  const skill = players.filter((player) => ["RB", "WR", "TE"].includes((player.position ?? "").toUpperCase())).slice(0, 2).map((player) => player.name).join(", ");
  return buildPageMetadata({
    title: [`${team.name} Roster & Players ${year}`, ": Depth & Numbers", ": Players"],
    description: `Complete ${year} ${team.name} roster (${players.length} players): ${qbs ? `QBs ${qbs}` : "all position groups"}${skill ? `, plus ${skill}` : ""} — jersey numbers, depth & status.`,
    canonical: `/nfl/teams/${team.slug}/roster`,
    robots: isFranchise ? undefined : { index: false, follow: true },
  });
}

export const revalidate = 3600;

export default async function TeamRosterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { team, players, year } = data;
  const grouped = GROUPS.map((group) => ({ ...group, players: players.filter((player) => player.position && group.positions.includes(player.position.toUpperCase())) }));
  const other = players.filter((player) => !player.position || !GROUPS.some((group) => group.positions.includes(player.position!.toUpperCase())));
  const qbs = players.filter((player) => player.position === "QB").map((player) => player.name);
  const rosterFaq = [
    {
      question: `How many players are on the ${team.name} ${year} roster?`,
      answer: `There are ${players.length} players listed on the ${year} ${team.name} roster across offense, defense and special teams.`,
    },
    ...(qbs.length ? [{
      question: `Who are the quarterbacks on the ${team.name} ${year} roster?`,
      answer: `The ${year} ${team.name} quarterbacks listed are ${qbs.join(", ")}.`,
    }] : []),
  ];
  const teamRosterSchema = {
    "@context": "https://schema.org",
    "@type": "SportsTeam",
    name: team.name,
    url: `https://superbowl.gg/nfl/teams/${team.slug}`,
    sport: "American football",
    athlete: players.slice(0, 25).map((player) => ({
      "@type": "Person",
      name: player.name,
      url: `https://superbowl.gg/nfl/players/${player.slug}`,
    })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(teamRosterSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(rosterFaq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Teams", href: "/nfl/teams" }, { label: team.name, href: `/nfl/teams/${team.slug}` }, { label: "Roster" }]} />
      <SeoHubShell title={`${team.name} roster ${year}`} description={`${players.length} players by position group.`} links={[{ href: `/nfl/teams/${team.slug}`, label: "Standings & stats" }, { href: `/nfl/teams/${team.slug}/schedule`, label: "Schedule" }, { href: "/nfl/injuries", label: "Injury report" }]}>
        <div className="grid gap-4 md:grid-cols-2">
          {[...grouped, ...(other.length ? [{ label: "Other", positions: [], players: other }] : [])].filter((group) => group.players.length).map((group) => (
            <section key={group.label} className="card !p-4">
              <h2 className="mb-2 font-display text-lg font-semibold text-brand-text">{group.label}</h2>
              <ul className="divide-y divide-brand-border text-sm">
                {group.players.map((player) => (
                  <li key={player.id} className="flex items-center justify-between gap-3 py-1.5">
                    <Link href={`/nfl/players/${player.slug}`} className="min-w-0 truncate font-semibold text-brand-text hover:text-brand-primary"><span className="scoreboard-num mr-2 inline-block w-7 text-brand-muted">{player.jerseyNumber ?? "–"}</span>{player.name}</Link>
                    <span className="shrink-0 text-xs text-brand-muted">{player.position}{player.status && player.status !== "ACT" ? ` · ${player.status}` : ""}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <section className="mt-8 space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{team.shortName} roster FAQ</h2>
          {rosterFaq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="roster" excludeHref={`/nfl/teams/${team.slug}/roster`} />
      </SeoHubShell>
    </>
  );
}
