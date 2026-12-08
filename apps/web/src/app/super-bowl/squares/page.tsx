import type { Metadata } from "next";
import Link from "@/components/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { SuperBowlSquaresBoard } from "@/components/super-bowl-squares";
import { faqJsonLd } from "@/lib/answers";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("sbSq.metaTitle"), t("sbSq.metaTitleSuffix")],
    description: t("sbSq.metaDescription"),
    canonical: "/super-bowl/squares",
    locale,
  });
}

export const revalidate = 86_400;


export default async function SuperBowlSquaresPage() {
  const { t, href } = await getI18n();
  const FAQ = ([1, 2, 3, 4] as const).map((n) => ({ question: t(`sbSq.faq${n}Q`), answer: t(`sbSq.faq${n}A`) }));
  const appSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: t("sbHub.tool1Title"),
    url: `https://superbowl.gg${href("/super-bowl/squares")}`,
    applicationCategory: "GameApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    description: t("sbSq.metaDescription"),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("sb.superBowl"), href: "/super-bowl" }, { label: t("sb.link.squares") }]} />
      <SeoHubShell
        title={t("sbSq.metaTitle")}
        description={t("sbSq.description")}
        links={[
          { href: "/super-bowl/prop-bets", label: t("sb.link.props") },
          { href: "/super-bowl/odds", label: t("sb.link.odds") },
          { href: "/super-bowl/predictions", label: t("sb.link.predictions") },
          { href: "/nfl/playoffs", label: t("sb.link.playoffs") },
        ]}
      >
        <aside className="no-print flex flex-col gap-3 rounded-2xl border border-emerald-400/40 bg-gradient-to-br from-emerald-400/10 to-transparent p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-brand-text">
              <span className="mr-1.5 rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">{t("sbSq.poolsBadge")}</span>
              {t("sbSq.poolsTitle")}
            </p>
            <p className="mt-1 text-sm text-brand-muted">
              {t("sbSq.poolsBody")}
            </p>
          </div>
          <Link href="/pools?type=squares#create-pool" className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-400">
            {t("sbSq.poolsCta")}
          </Link>
        </aside>
        <SuperBowlSquaresBoard />

        <section className="no-print card space-y-3">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("sbSq.howTitle")}</h2>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-6 text-brand-muted">
            {([1, 2, 3, 4] as const).map((n) => <li key={n}>{t(`sbSq.step${n}`)}</li>)}
          </ol>
          <p className="text-xs text-brand-muted">
            {t("sbSq.disclaimer")} {t("sbSq.alsoTry")}{" "}
            <Link href="/super-bowl/prop-bets" className="font-semibold text-brand-primary hover:underline">{t("sbHub.tool2Title")}</Link> ·{" "}
            <Link href="/predict" className="font-semibold text-brand-primary hover:underline">{t("sb.link.pickem")}</Link>
          </p>
        </section>

        <section className="no-print space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("sbSq.faqTitle")}</h2>
          {FAQ.map((item) => (
            <details key={item.question} className="card">
              <summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary>
              <p className="mt-2 text-sm text-brand-muted">{item.answer}</p>
            </details>
          ))}
        </section>
        <div className="no-print">
          <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/squares" />
        </div>
      </SeoHubShell>
    </>
  );
}
