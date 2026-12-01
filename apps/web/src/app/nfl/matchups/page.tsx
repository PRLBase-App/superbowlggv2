import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { getMatchupTeams, matchupSlug } from "@/lib/matchups";

export const metadata: Metadata = {
  title: "NFL Rivalries & Head-to-Head Records: Every Matchup Since 1999",
  description: "Head-to-head records, last meetings and next games for every NFL matchup, starting with all 48 division rivalries.",
  alternates: { canonical: "/nfl/matchups" },
};

export const revalidate = 86400;

export default async function MatchupsIndex() {
  const teams = await getMatchupTeams();
  const divisions = new Map<string, typeof teams>();
  for (const team of teams) if (team.division) divisions.set(team.division, [...(divisions.get(team.division) ?? []), team]);
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Matchups" }]} />
      <SeoHubShell title="NFL rivalries and head-to-head records" description="Every division rivalry, plus links to each team's matchups.">
        <div className="grid gap-4 md:grid-cols-2">
          {[...divisions.entries()].sort(([x], [y]) => x.localeCompare(y)).map(([division, members]) => (
            <section key={division} className="card !p-4">
              <h2 className="mb-3 font-display text-lg font-semibold text-brand-text">{division}</h2>
              <div className="flex flex-wrap gap-2">
                {members.flatMap((x, i) => members.slice(i + 1).map((y) => <Link key={`${x.id}-${y.id}`} href={`/nfl/matchups/${matchupSlug(x, y)}`} className="rounded-full border border-brand-border px-3 py-1.5 text-sm font-semibold text-brand-text hover:border-brand-primary hover:text-brand-primary">{x.shortName} vs {y.shortName}</Link>))}
              </div>
            </section>
          ))}
        </div>
      </SeoHubShell>
    </>
  );
}
