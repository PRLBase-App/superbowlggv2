import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card } from "@/components/ui";
import { SUPER_BOWLS } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("sbSched.metaTitle"), t("sbSched.metaTitleSuffix")],
    description: t("sbSched.metaDescription"),
    canonical: "/super-bowl/schedule",
    locale,
  });
}

export const revalidate = 3600;

export default async function SuperBowlSchedulePage() {
  const latest = SUPER_BOWLS[SUPER_BOWLS.length - 1]!;
  const { t, date } = await getI18n();

  return (
    <>
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("sb.superBowl"), href: "/super-bowl" }, { label: t("sb.link.schedule") }]} />
      <SeoHubShell title={t("sbSched.title")} description={t("sbSched.description", { name: `Super Bowl ${latest.number}`, year: latest.year })}>
        <Card className="yardlines">
          <p className="text-xs uppercase tracking-wide text-brand-muted">{t("sbSched.next")}</p>
          <h2 className="font-display mt-1 text-2xl font-semibold text-brand-text">Super Bowl {latest.number} — {latest.year}</h2>
          <p className="mt-2 text-sm text-brand-muted">
            {t("sbSched.date")} <strong className="text-brand-text">{latest.scheduledDate ? date(new Date(`${latest.scheduledDate}T12:00:00Z`), { month: "long", day: "numeric", year: "numeric" }) : t("sbSched.tba")}</strong>. {t("sbSched.venue")} <strong className="text-brand-text">{latest.venue}</strong>, {latest.city}.
          </p>
          <p className="mt-2 text-sm text-brand-muted">
            {t("sbSched.wait")} <Link href="/games" className="text-brand-primary hover:underline">{t("sbSched.predict")}</Link> ·{" "}
            <Link href="/leaderboard" className="text-brand-primary hover:underline">{t("sbSched.leaderboard")}</Link>
          </p>
        </Card>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/schedule" />
      </SeoHubShell>
    </>
  );
}
