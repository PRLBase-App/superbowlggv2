import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { TeamBadge } from "@/components/ui";
import { getStandings } from "@/lib/data";
import { getCurrentSlateWeek } from "@/lib/prediction-data";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export async function generateMetadata(): Promise<Metadata> {
  const [week, standings] = await Promise.all([getCurrentSlateWeek(), getStandings()]);
  const year = currentNflSeasonYear();
  const weekLabel = week && week.seasonType !== "POST" ? ` Week ${week.week}` : week ? " Playoffs" : "";
  const top3 = [...standings]
    .map((s) => ({ ...s, diff: s.pointsFor - s.pointsAgainst }))
    .sort((a, b) => (b.wins - b.losses) - (a.wins - a.losses) || b.diff - a.diff)
    .slice(0, 3)
    .map((s, idx) => `#${idx + 1} ${s.team.shortName} (${s.wins}-${s.losses})`)
    .join(", ");
  return buildPageMetadata({
    title: [`NFL Power Rankings${weekLabel} (${year})`, ": All 32 Teams"],
    description: `All 32 NFL teams ranked by record and point differential${weekLabel ? ` for${weekLabel}` : ""}.${top3 ? ` Current top 3: ${top3}.` : ""} Includes next matchups and playoff odds.`,
    canonical: "/nfl/power-rankings",
  });
}

export const revalidate = 600;

export default async function NflPowerRankingsPage() {
  const standings = await getStandings();
  // simple transparent model: wins, then point differential
  const ranked = [...standings]
    .map((s) => ({ ...s, diff: s.pointsFor - s.pointsAgainst }))
    .sort((a, b) => (b.wins - b.losses) - (a.wins - a.losses) || b.diff - a.diff);
  const rankSchema = ranked.length ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "NFL Power Rankings — All 32 Teams",
    itemListElement: ranked.map((s, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: { "@type": "SportsTeam", name: s.team.name, url: `https://superbowl.gg/nfl/teams/${s.team.slug}` },
    })),
  } : null;

  return (
    <>
      {rankSchema ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(rankSchema).replace(/</g, "\\u003c") }} /> : null}
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Power Rankings" }]} />
      <SeoHubShell title="NFL Power Rankings" description="A transparent power ranking: win percentage first, point differential second. Updated as games settle.">
        <div className="space-y-2">
          {ranked.map((s, i) => (
            <Link key={s.id} href={`/nfl/teams/${s.team.slug}`} className="card card-hover flex items-center justify-between !p-3">
              <div className="flex items-center gap-3">
                <span className={`font-display w-8 text-lg font-bold ${i < 8 ? "text-brand-primary" : "text-brand-muted"}`}>{i + 1}</span>
                <TeamBadge abbr={s.team.abbreviation} color={s.team.primaryColor} logoUrl={s.team.logoUrl} size="sm" />
                <span className="text-sm font-medium text-brand-text">{s.team.name}</span>
              </div>
              <div className="text-right text-xs text-brand-muted">
                <p className="scoreboard-num text-sm font-bold text-brand-text">{s.wins}-{s.losses}{s.ties ? `-${s.ties}` : ""}</p>
                <p>±{s.diff}</p>
              </div>
            </Link>
          ))}
        </div>
        <RelatedNflHubs context="power-rankings" excludeHref="/nfl/power-rankings" />
      </SeoHubShell>
    </>
  );
}
