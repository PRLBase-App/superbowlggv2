import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { TeamBadge } from "@/components/ui";
import { getTeams } from "@/lib/data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export const metadata: Metadata = buildPageMetadata({
  title: ["NFL Teams: All 32 Teams, Standings", ", Rosters & Schedules"],
  description: "All 32 NFL teams by AFC & NFC division with live W-L records, standings, schedules, rosters, players, playoff odds and next matchups.",
  canonical: "/nfl/teams",
});

export const revalidate = 3600;

export default async function NflTeamsPage() {
  const teams = await getTeams();
  const grouped: Record<string, typeof teams> = {};
  for (const t of teams) (grouped[t.division ?? t.conference ?? "NFL"] ??= []).push(t);

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Teams" }]} />
      <SeoHubShell title="NFL Teams" description="All 32 NFL teams — schedules, standings context, players and community predictions.">
        <div className="grid gap-6 lg:grid-cols-2">
          {Object.entries(grouped).map(([key, rows]) => (
            <section key={key}>
              <h2 className="font-display mb-3 text-lg font-semibold text-brand-text">{key}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {rows.map((t) => (
                  <div key={t.id} className="card card-hover flex flex-col justify-between gap-2">
                    <Link href={`/nfl/teams/${t.slug}`} className="flex items-center gap-3">
                      <TeamBadge abbr={t.abbreviation} color={t.primaryColor} logoUrl={t.logoUrl} size="sm" />
                      <div>
                        <p className="text-sm font-semibold text-brand-text hover:text-brand-primary">{t.name}</p>
                        <p className="text-xs text-brand-muted">{t.stadium}</p>
                      </div>
                    </Link>
                    <div className="flex flex-wrap gap-3 border-t border-brand-border pt-2 text-xs font-semibold text-brand-primary">
                      <Link href={`/nfl/teams/${t.slug}`} className="hover:underline">Standings</Link>
                      <Link href={`/nfl/teams/${t.slug}/schedule`} className="hover:underline">Schedule</Link>
                      <Link href={`/nfl/teams/${t.slug}/roster`} className="hover:underline">Roster &amp; Players</Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
        <RelatedNflHubs context="team" excludeHref="/nfl/teams" />
      </SeoHubShell>
    </>
  );
}
