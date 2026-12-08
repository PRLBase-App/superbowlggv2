import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { SUPER_BOWLS, superBowlRoman } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { faqJsonLd } from "@/lib/answers";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("sbHist.metaTitle"), t("sbHist.metaTitleSuffix")],
    description: t("sbHist.metaDescription"),
    canonical: "/super-bowl/history",
    locale,
  });
}


export const revalidate = 3600;

export default async function SuperBowlHistoryPage() {
  const { t } = await getI18n();
  const last = [...SUPER_BOWLS].reverse().find((sb) => sb.winner !== "TBD");
  const HISTORY_FAQ = [
    { question: t("sbHist.faq1Q"), answer: t("sbHist.faq1A") },
    ...(last ? [{ question: t("sbHist.faq2Q"), answer: t("sbHist.faq2A", { winner: last.winner, loser: last.loser, score: last.score, year: last.year, last: `Super Bowl ${superBowlRoman(last.number)}`, next: `Super Bowl ${superBowlRoman(last.number + 1)}` }) }] : []),
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(HISTORY_FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("sb.superBowl"), href: "/super-bowl" }, { label: t("sb.link.history") }]} />
      <SeoHubShell title={t("sbHist.title")} description={t("sbHist.description")}>
        <p className="mb-4 text-sm text-brand-muted"><Link href="/super-bowl/winners" className="font-semibold text-brand-primary hover:underline">{t("sbHist.winnersList")}</Link> · <Link href="/super-bowl/records" className="font-semibold text-brand-primary hover:underline">{t("sbHist.recordsLink")}</Link> · <Link href="/super-bowl/schedule" className="font-semibold text-brand-primary hover:underline">{t("sbHist.scheduleLink")}</Link></p>
        <div className="overflow-x-auto rounded-xl border border-brand-border">
          <table className="w-full min-w-[620px] text-sm">
            <thead className="bg-brand-surface">
              <tr>
                <th className="table-head px-4 py-2.5">SB</th>
                <th className="table-head px-4 py-2.5">{t("sbHist.year")}</th>
                <th className="table-head px-4 py-2.5">{t("sbHist.winner")}</th>
                <th className="table-head px-4 py-2.5">{t("sbHist.score")}</th>
                <th className="table-head px-4 py-2.5">{t("sbHist.loser")}</th>
                <th className="table-head hidden px-4 py-2.5 lg:table-cell">MVP</th>
                <th className="table-head hidden px-4 py-2.5 xl:table-cell">{t("sbHist.venue")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {[...SUPER_BOWLS].reverse().map((sb) => (
                <tr key={sb.number} className="hover:bg-brand-surface">
                  <td className="px-4 py-2 font-display font-bold text-brand-primary">{sb.number}</td>
                  <td className="px-4 py-2 text-brand-muted">{sb.year}</td>
                  <td className="px-4 py-2 font-semibold text-brand-text">{sb.winner}</td>
                  <td className="scoreboard-num px-4 py-2 text-brand-text">{sb.score}</td>
                  <td className="px-4 py-2 text-brand-muted">{sb.loser}</td>
                  <td className="hidden px-4 py-2 text-brand-muted lg:table-cell">{sb.mvp}</td>
                  <td className="hidden px-4 py-2 text-brand-muted xl:table-cell">{sb.venue}, {sb.city}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/history" />
      </SeoHubShell>
    </>
  );
}
