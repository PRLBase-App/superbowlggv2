import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { prisma } from "@sbgg/db";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { currentNflSeasonYear } from "@/lib/season";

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
  return {
    title: `${team.name} Roster ${year}: Depth by Position, Numbers & Status`,
    description: `${team.name} ${year} roster with ${players.length} players by position, jersey numbers, college and injury status${qbs ? ` (QBs: ${qbs})` : ""}.`,
    alternates: { canonical: `/nfl/teams/${team.slug}/roster` },
    ...(isFranchise ? {} : { robots: { index: false, follow: true } }),
  };
}

export const revalidate = 3600;

export default async function TeamRosterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { team, players, year } = data;
  const grouped = GROUPS.map((group) => ({ ...group, players: players.filter((player) => player.position && group.positions.includes(player.position.toUpperCase())) }));
  const other = players.filter((player) => !player.position || !GROUPS.some((group) => group.positions.includes(player.position!.toUpperCase())));
  return (
    <>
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
      </SeoHubShell>
    </>
  );
}
