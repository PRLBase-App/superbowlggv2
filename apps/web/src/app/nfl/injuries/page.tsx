import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card, Badge, EmptyState } from "@/components/ui";
import { getInjuries, getGames, getSeason } from "@/lib/data";
import { isHistoricalNflSeason } from "@/lib/season";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const [season, { t, locale }] = await Promise.all([getSeason(), getI18n()]);
  const historical = season ? isHistoricalNflSeason(season.year) : false;
  return buildPageMetadata({
    title: historical ? t("inj.archiveTitle", { year: season?.year ?? "" }) : [t("inj.metaTitle", { day: easternDay(new Date(), locale) }), t("inj.metaTitleSuffix")],
    description: historical ? t("inj.archiveDescription", { year: season?.year ?? "" }) : t("inj.metaDescription"),
    canonical: "/nfl/injuries",
    locale,
  });
}

export const revalidate = 120;

export default async function NflInjuriesPage() {
  const [injuries, upcoming, season, { t }] = await Promise.all([getInjuries(), getGames({ status: "SCHEDULED", limit: 4 }), getSeason(), getI18n()]);
  const covered = (season?.providerCoverage as { injuries?: boolean } | null)?.injuries === true;
  const historical = season ? isHistoricalNflSeason(season.year) : false;
  const statusLabel = (status: string) => (status === "OUT" || status === "DOUBTFUL" || status === "QUESTIONABLE" ? t(`inj.status.${status}`) : status);

  return (
    <>
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("inj.breadcrumb") }]} />
      <SeoHubShell title={t("inj.title", { year: season?.year ?? "" })} description={historical ? t("inj.archiveDescShort") : t("inj.description")}>
        {!covered || !injuries.length ? <EmptyState title={t("inj.emptyTitle")} body={t("inj.emptyBody")} /> : null}
        <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
          {(covered ? injuries : []).map((i) => (
            <Card key={i.id} className="!p-3">
              <div className="flex items-center justify-between">
                <Link href={`/nfl/players/${i.player.slug}`} className="text-sm font-semibold text-brand-text hover:text-brand-primary">
                  {i.player.name}
                </Link>
                <Badge tone={i.status === "OUT" ? "red" : i.status === "QUESTIONABLE" ? "gold" : "slate"}>{statusLabel(i.status)}</Badge>
              </div>
              <p className="mt-1 text-xs text-brand-muted">{i.player.team?.abbreviation} · {i.bodyPart || "—"}</p>
            </Card>
          ))}
        </div>
        {upcoming.length ? (
          <p className="mt-6 text-sm text-brand-muted">
            {t("inj.nextSlate")}{" "}
            {upcoming.map((g, i) => (
              <span key={g.id}>
                {i > 0 ? " · " : ""}
                <Link href={`/games/${g.id}`} className="text-brand-primary hover:underline">{g.awayTeam.abbreviation} @ {g.homeTeam.abbreviation}</Link>
              </span>
            ))}
          </p>
        ) : null}
        <RelatedNflHubs context="injuries" excludeHref="/nfl/injuries" />
      </SeoHubShell>
    </>
  );
}
