import type { Metadata } from "next";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { PoolPromo } from "@/components/pool-promo";
import { PlayoffPredictor } from "@/components/playoff-predictor";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { faqJsonLd } from "@/lib/answers";
import { getSeasonSchedule } from "@/lib/playoff-odds";
import { buildPageMetadata } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  const schedule = await getSeasonSchedule();
  const year = schedule?.season ?? new Date().getFullYear();
  const left = schedule?.remaining.length ?? 0;
  return buildPageMetadata({
    title: [t("predictor.metaTitle", { year }), t("predictor.metaTitleSuffix")],
    description: t("predictor.metaDescription", { year, left: left ? t("predictor.metaLeft", { count: left }) : t("predictor.metaLeftFallback") }),
    canonical: "/nfl/playoff-predictor",
    locale,
  });
}

export default async function PlayoffPredictorPage() {
  const { t, href } = await getI18n();
  const FAQ = [
    { question: t("predictor.faqHowQ"), answer: t("predictor.faqHowA") },
    { question: t("predictor.faqTieQ"), answer: t("predictor.faqTieA") },
    { question: t("predictor.faqSavedQ"), answer: t("predictor.faqSavedA") },
  ];
  const schedule = await getSeasonSchedule();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: t("predictor.title"), applicationCategory: "SportsApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, url: `https://superbowl.gg${href("/nfl/playoff-predictor")}` }) }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("common.playoffs"), href: "/nfl/playoffs" }, { label: t("predictor.breadcrumb") }]} />
      <SeoHubShell
        title={t("predictor.title")}
        description={t("predictor.description")}
        links={[
          { href: "/nfl/playoffs", label: t("predictor.linkOdds") },
          { href: "/nfl/playoffs/eliminated", label: t("predictor.linkEliminated") },
          { href: "/nfl/draft-order", label: t("predictor.linkDraft") },
          { href: "/predict", label: t("predictor.linkPickem") },
        ]}
      >
        {schedule ? <PlayoffPredictor schedule={schedule} /> : <p className="card text-sm text-brand-muted">{t("predictor.loading")}</p>}
        <PoolPromo />
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("predictor.faqTitle")}</h2>
          {FAQ.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="playoffs" excludeHref="/nfl/playoff-predictor" />
      </SeoHubShell>
    </>
  );
}
