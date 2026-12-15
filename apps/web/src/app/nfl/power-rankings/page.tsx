import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { TeamBadge } from "@/components/ui";
import { getStandings } from "@/lib/data";
import { getCurrentSlateWeek } from "@/lib/prediction-data";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const [week, standings, { t, locale }] = await Promise.all([getCurrentSlateWeek(), getStandings(), getI18n()]);
  const year = currentNflSeasonYear();
  const weekName = week && week.seasonType !== "POST" ? t("pr.week", { week: week.week }) : week ? t("pr.playoffs") : "";
  const top3 = [...standings]
    .map((s) => ({ ...s, diff: s.pointsFor - s.pointsAgainst }))
    .sort((a, b) => (b.wins - b.losses) - (a.wins - a.losses) || b.diff - a.diff)
    .slice(0, 3)
    .map((s, idx) => `#${idx + 1} ${s.team.shortName} (${s.wins}-${s.losses})`)
    .join(", ");
  return buildPageMetadata({
    title: [t("pr.metaTitle", { label: weekName ? ` ${weekName}` : "", year }), t("pr.metaTitleSuffix")],
    description: t("pr.metaDescription", { forLabel: weekName ? t("pr.forLabel", { label: weekName }) : "", top3: top3 ? t("pr.top3", { list: top3 }) : "" }),
    canonical: "/nfl/power-rankings",
    locale,
  });
}

export const revalidate = 600;

export default async function NflPowerRankingsPage() {
  const [standings, { t }] = await Promise.all([getStandings(), getI18n()]);
  // simple transparent model: wins, then point differential
  const ranked = [...standings]
    .map((s) => ({ ...s, diff: s.pointsFor - s.pointsAgainst }))
    .sort((a, b) => (b.wins - b.losses) - (a.wins - a.losses) || b.diff - a.diff);
  const rankSchema = ranked.length ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: t("pr.schemaName"),
    itemListElement: ranked.map((s, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: { "@type": "SportsTeam", name: s.team.name, url: `https://superbowl.gg/nfl/teams/${s.team.slug}` },
    })),
  } : null;

  return (
    <>
      {rankSchema ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(rankSchema).replace(/</g, "\\u003c") }} /> : null}
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("pr.breadcrumb") }]} />
      <SeoHubShell title={t("pr.title")} description={t("pr.description")}>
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
