import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { SUPER_BOWLS, superBowlChampionships } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { faqJsonLd } from "@/lib/answers";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("sbWin.metaTitle"), t("sbWin.metaTitleSuffix")],
    description: t("sbWin.metaDescription"),
    canonical: "/super-bowl/winners",
    locale,
  });
}

export const revalidate = 3600;

export default async function SuperBowlWinnersPage() {
  const { t, tag } = await getI18n();
  const champs = superBowlChampionships();
  const topCount = champs[0]?.count ?? 6;
  const leaders = champs.filter((c) => c.count === topCount).map((c) => c.team);
  const faq = [
    {
      question: t("sbHub.faqMostQ"),
      answer: leaders.length > 1 ? t("sbWin.faqMostA", { teams: new Intl.ListFormat(tag, { type: "conjunction" }).format(leaders), count: topCount }) : t("sbHub.faqMostA", { teams: leaders[0] ?? "", count: topCount }),
    },
    {
      question: t("sbWin.faqCountQ"),
      answer: t("sbWin.faqCountA", { count: champs.length }),
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("sb.superBowl"), href: "/super-bowl" }, { label: t("sb.link.winners") }]} />
      <SeoHubShell title={t("sbWin.title")} description={t("sbWin.description")}>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="font-display mb-3 text-xl font-semibold">{t("sbWin.byYear")}</h2>
            <div className="space-y-1.5">
              {[...SUPER_BOWLS].reverse().map((sb) => (
                <div key={sb.number} className="flex items-center justify-between rounded-lg border border-brand-border bg-brand-surface px-3 py-2 text-sm">
                  <span className="text-brand-muted">SB {sb.number} · {sb.year}</span>
                  <span className="font-semibold text-brand-text">{sb.winner} <span className="scoreboard-num text-brand-muted">{sb.score}</span></span>
                </div>
              ))}
            </div>
          </div>
          <aside>
            <h2 className="font-display mb-3 text-xl font-semibold">{t("sbWin.byTeam")}</h2>
            <div className="space-y-1.5">
              {champs.map((c) => (
                <div key={c.team} className="flex items-center justify-between rounded-lg border border-brand-border bg-brand-surface px-3 py-2 text-sm">
                  <span className="font-medium text-brand-text">{c.team}</span>
                  <span className="badge bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/30">{c.count}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm text-brand-muted">
              <Link href="/super-bowl/history" className="text-brand-primary hover:underline">{t("sbWin.fullHistory")}</Link> ·{" "}
              <Link href="/super-bowl/mvp" className="text-brand-primary hover:underline">{t("sbWin.mvpList")}</Link>
            </p>
          </aside>
        </div>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/winners" />
      </SeoHubShell>
    </>
  );
}
