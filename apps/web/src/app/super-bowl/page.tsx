import type { Metadata } from "next";
import { faqJsonLd } from "@/lib/answers";
import { SuperBowlFavorites } from "@/components/futures-markets";
import { RegionPartnerOffers } from "@/components/trade-actions";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card } from "@/components/ui";
import { SUPER_BOWLS, superBowlChampionships, superBowlRoman } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getI18n } from "@/i18n/server";
import { absoluteSiteUrl, buildSportsEventJsonLd } from "@/lib/event-schema";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("sbHub.metaTitle"), t("sbHub.metaTitleSuffix")],
    description: t("sbHub.metaDescription"),
    canonical: "/super-bowl",
    locale,
  });
}

export const revalidate = 3600;

export default async function SuperBowlHubPage() {
  const { t, tag, date: formatDate, href } = await getI18n();
  const latest = SUPER_BOWLS[SUPER_BOWLS.length - 1]!;
  const champs = superBowlChampionships();

  const previous = SUPER_BOWLS[SUPER_BOWLS.length - 2]!;
  const roman = superBowlRoman;
  const name = `Super Bowl ${roman(latest.number)}`;
  const date = latest.scheduledDate ? new Date(`${latest.scheduledDate}T12:00:00Z`) : null;
  const dateText = date ? formatDate(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : null;
  const leader = champs[0];
  const tied = leader ? champs.filter((c) => c.count === leader.count).map((c) => c.team) : [];
  const lastName = `Super Bowl ${roman(previous.number)}`;
  const place = { name, venue: latest.venue, city: latest.city };
  const teams = new Intl.ListFormat(tag, { type: "conjunction" }).format(tied);
  const answer = [
    dateText ? t("sbHub.answerDate", { ...place, date: dateText }) : t("sbHub.answerVenue", place),
    t("sbHub.answerDecided"),
    previous.winner !== "TBD" ? t("sbHub.answerLast", { winner: previous.winner, loser: previous.loser, score: previous.score, last: lastName }) : "",
  ].filter(Boolean).join(" ");
  const faq = [
    ...(dateText ? [{ question: t("sbHub.faqWhenQ", { name }), answer: t("sbHub.faqWhenA", { name, date: dateText }) }] : []),
    { question: t("sbHub.faqWhereQ", { name }), answer: t("sbHub.answerVenue", place) },
    ...(previous.winner !== "TBD" ? [{ question: t("sbHub.faqLastQ"), answer: t("sbHub.faqLastA", { winner: previous.winner, loser: previous.loser, score: previous.score, last: lastName, year: previous.year, mvp: previous.mvp }) }] : []),
    ...(leader ? [{ question: t("sbHub.faqMostQ"), answer: t(tied.length > 1 ? "sbHub.faqMostTiedA" : "sbHub.faqMostA", { teams, count: leader.count }) }] : []),
  ];
  const eventSchema = buildSportsEventJsonLd({
    name,
    url: absoluteSiteUrl(href("/super-bowl")),
    startDate: latest.scheduledDate ?? "",
    status: "SCHEDULED",
    venue: latest.venue,
    description: `${name}: the National Football League championship game.`,
    image: absoluteSiteUrl(`/super-bowl/opengraph-image?v=${latest.number}`),
    organizer: { name: "National Football League", url: "https://www.nfl.com/" },
    sport: "American football",
  });
  const hubSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Super Bowl Hub",
    ...(eventSchema ? { about: eventSchema } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(hubSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)) }} />
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("sb.superBowl") }]} />
      <SeoHubShell
        title={t("sbHub.h1")}
        description={t("sbHub.description")}
        links={[
          { href: "/super-bowl/predictions", label: t("sb.link.predictions") },
          { href: "/super-bowl/odds", label: t("sb.link.odds") },
          { href: "/super-bowl/squares", label: t("sb.link.squares") },
          { href: "/super-bowl/prop-bets", label: t("sb.link.props") },
          { href: "/super-bowl/schedule", label: t("sb.link.schedule") },
          { href: "/super-bowl/history", label: t("sb.link.history") },
          { href: "/super-bowl/winners", label: t("sb.link.winners") },
          { href: "/super-bowl/mvp", label: t("sb.link.mvp") },
          { href: "/super-bowl/records", label: t("sb.link.records") },
          { href: "/super-bowl/locations", label: t("sb.link.locations") },
          { href: "/super-bowl/stadiums", label: t("sb.link.stadiums") },
        ]}
      >
        <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{answer} <Link href="/predict" className="font-semibold text-brand-primary hover:underline">{t("sbHub.playCta", { name })}</Link>.</p>
        <SuperBowlFavorites />
        <RegionPartnerOffers placement="super_bowl_hub" heading={t("sbHub.partners")} max={4} />
        <section className="grid gap-4 md:grid-cols-3" aria-label={t("sbHub.toolsLabel")}>
          <Link href="/super-bowl/squares" className="card card-hover block">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-primary">{t("sbHub.tool1Kicker")}</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-brand-text">{t("sbHub.tool1Title")}</h2>
            <p className="mt-1 text-sm text-brand-muted">{t("sbHub.tool1Body")}</p>
          </Link>
          <Link href="/super-bowl/prop-bets" className="card card-hover block">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-primary">{t("sbHub.tool2Kicker")}</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-brand-text">{t("sbHub.tool2Title")}</h2>
            <p className="mt-1 text-sm text-brand-muted">{t("sbHub.tool2Body")}</p>
          </Link>
          <Link href="/nfl/odds-calculator" className="card card-hover block">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-primary">{t("sbHub.tool3Kicker")}</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-brand-text">{t("sbHub.tool3Title")}</h2>
            <p className="mt-1 text-sm text-brand-muted">{t("sbHub.tool3Body")}</p>
          </Link>
        </section>
        <section className="card yardlines relative overflow-hidden">
          <Badge_tone />
          <h2 className="font-display text-2xl font-semibold text-brand-text">{name} — {latest.year}</h2>
          <p className="mt-2 text-brand-muted">
            {latest.winner === "TBD" ? t("sbHub.tbdMatchup") : `${latest.winner} ${t("common.vs")} ${latest.loser}`} · {latest.venue}, {latest.city}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/super-bowl/predictions" className="btn-primary">{t("sbHub.predictionsBtn")}</Link>
            <Link href="/super-bowl/odds" className="btn-secondary">{t("sbHub.oddsBtn")}</Link>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section>
            <h2 className="font-display mb-3 text-xl font-semibold">{t("sbHub.recent")}</h2>
            <div className="space-y-2">
              {SUPER_BOWLS.slice(-6, -1).reverse().map((sb) => (
                <Card key={sb.number} className="flex items-center justify-between !p-3 text-sm">
                  <div>
                    <p className="font-semibold text-brand-text">SB {sb.number} ({sb.year})</p>
                    <p className="text-xs text-brand-muted">{t("sb.def", { winner: sb.winner, loser: sb.loser, score: sb.score })}</p>
                  </div>
                  <span className="text-xs text-brand-muted">{sb.mvp}</span>
                </Card>
              ))}
            </div>
          </section>
          <section>
            <h2 className="font-display mb-3 text-xl font-semibold">{t("sbHub.most")}</h2>
            <div className="space-y-2">
              {champs.slice(0, 10).map((c, i) => (
                <Card key={c.team} className="flex items-center justify-between !p-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="font-display w-6 font-bold text-brand-muted">{i + 1}</span>
                    <span className="font-medium text-brand-text">{c.team}</span>
                  </div>
                  <span className="badge bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/30">{c.count}×</span>
                </Card>
              ))}
            </div>
          </section>
        </div>
        <section className="mt-8 space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("sbHub.faqTitle", { name })}</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl" />
      </SeoHubShell>
    </>
  );
}

function Badge_tone() {
  return <span className="badge mb-3 bg-brand-primary/15 text-brand-primary ring-1 ring-brand-primary/30">Super Bowl {SUPER_BOWLS[SUPER_BOWLS.length - 1]!.year}</span>;
}
