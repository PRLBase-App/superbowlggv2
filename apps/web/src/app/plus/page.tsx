import type { Metadata } from "next";
import Link from "@/components/link";
import { PlusCheckout, PlusViewTracker, type PlusPlanView } from "@/components/plus-checkout";
import { faqJsonLd } from "@/lib/answers";
import { getPlusStatus, PLUS_PRICE_CENTS } from "@/lib/plus/membership";
import { getSession } from "@/lib/session";
import { buildPageMetadata } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/messages";

type When = "december" | "wildcard" | "superbowl" | "january";
const FEATURES: Array<{ key: string; when?: When }> = [
  { key: "adfree" },
  { key: "badge" },
  { key: "alerts", when: "december" },
  { key: "spoiler", when: "december" },
  { key: "predictor", when: "december" },
  { key: "bracket", when: "wildcard" },
  { key: "squares", when: "superbowl" },
  { key: "widget", when: "january" },
];

const COMPARE: Array<{ key: string; free: MessageKey; plus: MessageKey }> = [
  { key: "pools", free: "plus.compare.poolsFree", plus: "plus.compare.poolsPlus" },
  { key: "alerts", free: "plus.compare.alertsFree", plus: "plus.compare.alertsPlus" },
  { key: "predictor", free: "plus.compare.predictorFree", plus: "plus.compare.predictorPlus" },
  { key: "spoiler", free: "plus.compare.no", plus: "plus.compare.yes" },
  { key: "ads", free: "plus.compare.adsFree", plus: "plus.compare.adsPlus" },
  { key: "widget", free: "plus.compare.widgetFree", plus: "plus.compare.widgetPlus" },
];

const FAQ = ["cancel", "refund", "features", "money", "payment", "lifetime"] as const;

async function prices() {
  const { number } = await getI18n();
  const usd = (cents: number) => number(cents / 100, { style: "currency", currency: "USD" });
  return { annual: usd(PLUS_PRICE_CENTS.ANNUAL), lifetime: usd(PLUS_PRICE_CENTS.LIFETIME), monthly: usd(Math.round(PLUS_PRICE_CENTS.ANNUAL / 12)) };
}

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  const { annual, lifetime } = await prices();
  return buildPageMetadata({ title: t("plus.metaTitle"), description: t("plus.metaDescription", { annual, lifetime }), canonical: "/plus", locale });
}

export default async function PlusPage({ searchParams }: { searchParams: Promise<{ checkout?: string; plan?: string }> }) {
  const [{ t, date }, session, params, price] = await Promise.all([getI18n(), getSession(), searchParams, prices()]);
  const status = await getPlusStatus(session?.user.id);
  const membership = status.active ? status.membership : null;

  const plans: PlusPlanView[] = [
    { plan: "ANNUAL" as const, name: t("plus.annualName"), price: price.annual, per: t("plus.annualPer"), note: t("plus.annualNote", { monthly: price.monthly }) },
    { plan: "LIFETIME" as const, name: t("plus.lifetimeName"), price: price.lifetime, per: t("plus.lifetimePer"), note: t("plus.lifetimeNote"), highlight: t("plus.bestValue") },
  ].filter((option) => !membership || (membership.plan === "ANNUAL" && option.plan === "LIFETIME"));

  const faq = FAQ.map((id) => ({ question: t(`plus.faq.${id}Q`), answer: t(`plus.faq.${id}A`) }));
  const endDate = membership?.currentPeriodEnd ? date(membership.currentPeriodEnd, { month: "long", day: "numeric", year: "numeric" }) : "";

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <PlusViewTracker member={Boolean(membership)} />

      <section className="card yardlines relative overflow-hidden">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{t("plus.eyebrow")}</p>
        <h1 className="mt-2 font-display text-4xl font-bold text-brand-text sm:text-5xl">
          SBGG<span className="text-brand-gold">+</span>
        </h1>
        <p className="mt-3 max-w-2xl text-base text-brand-muted sm:text-lg">{t("plus.lead")}</p>
        {params.checkout === "cancelled" && !membership ? (
          <p role="status" className="mt-4 rounded-xl bg-brand-surface2 px-4 py-3 text-sm text-brand-text ring-1 ring-brand-border">{t("plus.cancelled")}</p>
        ) : null}

        {membership ? (
          <div className="mt-6 rounded-2xl border border-brand-gold/60 bg-brand-gold/10 p-5">
            <p className="font-display text-xl font-bold text-brand-text">{t("plus.memberTitle")}</p>
            <p className="mt-1 text-sm text-brand-muted">
              {membership.plan === "LIFETIME"
                ? t("plus.memberLifetime")
                : t(membership.cancelAtPeriodEnd || membership.status === "CANCELED" ? "plus.memberEnds" : "plus.memberRenews", { date: endDate })}
            </p>
            <Link href="/settings#membership" className="btn-ghost mt-4 inline-flex">{t("plus.manage")}</Link>
          </div>
        ) : null}

        {plans.length ? (
          <div className="mt-6">
            <PlusCheckout plans={plans} signedIn={Boolean(session)} initialPlan={params.plan === "lifetime" ? "LIFETIME" : "ANNUAL"} />
          </div>
        ) : null}
      </section>

      <section aria-labelledby="plus-features" className="space-y-4">
        <h2 id="plus-features" className="font-display text-2xl font-bold text-brand-text">{t("plus.featuresTitle")}</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map((feature) => (
            <li key={feature.key} className="card flex flex-col gap-2">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-brand-text">{t(`plus.f.${feature.key}` as MessageKey)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${feature.when ? "bg-brand-surface2 text-brand-muted ring-1 ring-brand-border" : "bg-emerald-500/15 text-emerald-400"}`}>
                  {feature.when ? t("plus.soon", { when: t(`plus.when.${feature.when}` as MessageKey) }) : t("plus.live")}
                </span>
              </span>
              <span className="text-sm text-brand-muted">{t(`plus.f.${feature.key}Body` as MessageKey)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="plus-compare" className="space-y-4">
        <h2 id="plus-compare" className="font-display text-2xl font-bold text-brand-text">{t("plus.compareTitle")}</h2>
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-brand-border text-xs uppercase tracking-wide text-brand-muted">
              <tr>
                <th scope="col" className="px-4 py-3">{t("plus.compare.feature")}</th>
                <th scope="col" className="px-4 py-3">{t("plus.compare.free")}</th>
                <th scope="col" className="px-4 py-3 text-brand-gold">SBGG+</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((row) => (
                <tr key={row.key} className="border-b border-brand-border/60 last:border-0">
                  <th scope="row" className="px-4 py-3 font-medium text-brand-text">{t(`plus.compare.${row.key}` as MessageKey)}</th>
                  <td className="px-4 py-3 text-brand-muted">{t(row.free)}</td>
                  <td className="px-4 py-3 text-brand-text">{t(row.plus)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="plus-faq" className="space-y-4">
        <h2 id="plus-faq" className="font-display text-2xl font-bold text-brand-text">{t("plus.faqTitle")}</h2>
        <div className="space-y-2">
          {faq.map((item) => (
            <details key={item.question} className="card group">
              <summary className="cursor-pointer list-none font-semibold text-brand-text">{item.question}</summary>
              <p className="mt-2 text-sm leading-relaxed text-brand-muted">{item.answer}</p>
            </details>
          ))}
        </div>
        <p className="text-xs text-brand-muted">
          {t("plus.legal")} <Link href="/terms#plus" className="underline hover:text-brand-primary">{t("plus.terms")}</Link>.
        </p>
      </section>
    </div>
  );
}
