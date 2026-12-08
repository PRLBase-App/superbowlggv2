import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card, EmptyState } from "@/components/ui";
import { SuperBowlFavorites } from "@/components/futures-markets";
import { RegionPartnerOffers } from "@/components/trade-actions";
import { faqJsonLd } from "@/lib/answers";
import { SUPER_BOWLS } from "@/lib/super-bowl-data";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { prisma } from "@sbgg/db";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("sbOdds.metaTitle", { day: easternDay(new Date(), locale) }), t("sbOdds.metaTitleSuffix")],
    description: t("sbOdds.metaDescription"),
    canonical: "/super-bowl/odds",
    locale,
  });
}

export const revalidate = 60;

export default async function SuperBowlOddsPage() {
  const upcoming = SUPER_BOWLS[SUPER_BOWLS.length - 1]!;
  const previous = SUPER_BOWLS[SUPER_BOWLS.length - 2]!;
  const { t, date } = await getI18n();
  const game = await prisma.game.findFirst({
    where: {
      stage: { contains: "super bowl", mode: "insensitive" },
      scheduledAt: { gte: new Date(`${upcoming.year}-01-01T00:00:00Z`), lt: new Date(`${upcoming.year + 1}-01-01T00:00:00Z`) },
    },
    include: {
      homeTeam: true,
      awayTeam: true,
      markets: { where: { key: { in: ["h2h", "spreads", "totals"] }, active: true }, include: { bookmaker: true, outcomes: true } },
    },
  });

  const sbDate = upcoming.scheduledDate ? date(new Date(`${upcoming.scheduledDate}T12:00:00Z`), { month: "long", day: "numeric", year: "numeric" }) : "";
  const faq = [
    { question: t("sbOdds.faq1Q"), answer: t("sbOdds.faq1A", { date: sbDate, venue: upcoming.venue, city: upcoming.city }) },
    { question: t("sbOdds.faq2Q"), answer: t("sbOdds.faq2A") },
    { question: t("sbOdds.faq3Q"), answer: t("sbOdds.faq3A") },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("sb.superBowl"), href: "/super-bowl" }, { label: t("sb.link.odds") }]} />
      <SeoHubShell
        title={t("sbOdds.title", { year: upcoming.year })}
        description={t("sbOdds.description")}
        links={[
          { href: "/nfl/odds-calculator", label: t("sb.link.calculator") },
          { href: "/nfl/playoffs", label: t("sb.link.playoffs") },
          { href: "/super-bowl/predictions", label: t("sb.link.predictions") },
          { href: "/super-bowl/squares", label: t("sbOdds.squaresLink") },
          { href: "/super-bowl/prop-bets", label: t("sb.link.props") },
          { href: "/widgets?widget=super-bowl-odds", label: t("sb.link.widget") },
        ]}
      >
        <SuperBowlFavorites limit={16} />
        <RegionPartnerOffers placement="super_bowl_odds" heading={t("sbOdds.partners")} max={6} />

        <Card>
          <p className="text-xs uppercase tracking-wide text-brand-muted">Super Bowl LXI · {upcoming.year}</p>
          <p className="mt-1 text-lg font-semibold text-brand-text">{game ? `${game.awayTeam.name} ${t("common.vs")} ${game.homeTeam.name}` : t("sbOdds.matchupTbd")}</p>
          <p className="mt-1 text-sm text-brand-muted">{upcoming.venue}, {upcoming.city} · {sbDate}</p>
        </Card>

        {game?.markets.length ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {game.markets.map((market) => (
              <Card key={market.id}>
                <p className="text-xs uppercase tracking-wide text-brand-muted">{market.bookmaker?.name ?? t("sbOdds.sportsbook")}</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-brand-text">{market.name}</h2>
                <div className="mt-3 space-y-1 text-sm">
                  {market.outcomes.map((outcome) => (
                    <div key={outcome.id} className="flex justify-between gap-3">
                      <span className="text-brand-muted">{outcome.description ? `${outcome.description} · ` : ""}{outcome.name}{outcome.point != null ? ` ${outcome.point > 0 ? "+" : ""}${outcome.point}` : ""}</span>
                      <span className="scoreboard-num text-brand-primary">{outcome.price}</span>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        ) : <EmptyState title={t("sbOdds.emptyTitle")} body={t("sbOdds.emptyBody")} />}

        <Card>
          <p className="text-xs uppercase tracking-wide text-brand-muted">{t("sbOdds.previous", { number: previous.number, year: previous.year })}</p>
          <p className="mt-1 text-lg font-semibold text-brand-text">{t("sb.def", { winner: previous.winner, loser: previous.loser, score: previous.score })}</p>
          <p className="mt-1 text-sm text-brand-muted">{t("sb.mvpLine", { mvp: previous.mvp })}</p>
        </Card>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("sbOdds.faqTitle")}</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>

        <p className="text-sm text-brand-muted">
          {t("sb.more")} <Link href="/nfl/odds" className="text-brand-primary hover:underline">{t("sb.link.nflOdds")}</Link> · <Link href="/nfl/odds-calculator" className="text-brand-primary hover:underline">{t("sb.link.calculator")}</Link> · <Link href="/nfl/playoffs" className="text-brand-primary hover:underline">{t("sb.link.playoffs")}</Link> · <Link href="/responsible-gaming" className="text-brand-primary hover:underline">{t("sb.link.responsible")}</Link>
        </p>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/odds" />
      </SeoHubShell>
    </>
  );
}
