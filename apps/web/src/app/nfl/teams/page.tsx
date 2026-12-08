import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { TeamBadge } from "@/components/ui";
import { getTeams } from "@/lib/data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("teamsIdx.metaTitle"), t("teamsIdx.metaTitleSuffix")],
    description: t("teamsIdx.metaDescription"),
    canonical: "/nfl/teams",
    locale,
  });
}

export const revalidate = 3600;

export default async function NflTeamsPage() {
  const [teams, { t }] = await Promise.all([getTeams(), getI18n()]);
  const grouped: Record<string, typeof teams> = {};
  for (const team of teams) (grouped[team.division ?? team.conference ?? "NFL"] ??= []).push(team);

  return (
    <>
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.teams") }]} />
      <SeoHubShell title={t("teamsIdx.title")} description={t("teamsIdx.description")}>
        <div className="grid gap-6 lg:grid-cols-2">
          {Object.entries(grouped).map(([key, rows]) => (
            <section key={key}>
              <h2 className="font-display mb-3 text-lg font-semibold text-brand-text">{key}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {rows.map((team) => (
                  <div key={team.id} className="card card-hover flex flex-col justify-between gap-2">
                    <Link href={`/nfl/teams/${team.slug}`} className="flex items-center gap-3">
                      <TeamBadge abbr={team.abbreviation} color={team.primaryColor} logoUrl={team.logoUrl} size="sm" />
                      <div>
                        <p className="text-sm font-semibold text-brand-text hover:text-brand-primary">{team.name}</p>
                        <p className="text-xs text-brand-muted">{team.stadium}</p>
                      </div>
                    </Link>
                    <div className="flex flex-wrap gap-3 border-t border-brand-border pt-2 text-xs font-semibold text-brand-primary">
                      <Link href={`/nfl/teams/${team.slug}`} className="hover:underline">{t("common.standings")}</Link>
                      <Link href={`/nfl/teams/${team.slug}/schedule`} className="hover:underline">{t("common.schedule")}</Link>
                      <Link href={`/nfl/teams/${team.slug}/roster`} className="hover:underline">{t("teamsIdx.roster")}</Link>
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
