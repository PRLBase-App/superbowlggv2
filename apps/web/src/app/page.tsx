import Link from "@/components/link";
import type { Metadata } from "next";
import { ArrowRight, BarChart3, BookOpenCheck, CheckCircle2, Newspaper, ShieldCheck, Trophy, Zap } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { getCurrentSlateWeek, getNextOpenGameIds, getSlateGames } from "@/lib/prediction-data";
import { SlateCard } from "@/components/slate";
import { marketsFor } from "@/lib/ticker";
import { SuperBowlFavorites } from "@/components/futures-markets";
import { FieldPattern } from "@/components/field-art";
import { getGames, getLeaderboard, getNews, getPredictionFeed, getSeason, getStandings, getTeams } from "@/lib/data";
import { getVisibleOffersForUser } from "@/lib/plus/offers";
import { Badge, Card, EmptyState, SectionTitle, TeamBadge } from "@/components/ui";
import { pickOddsLabel, selectionLabel } from "@/lib/prediction-label";
import { NewsCard } from "@/components/news-card";
import { TeamMarquee } from "@/components/team-marquee";
import { SUPER_BOWLS } from "@/lib/super-bowl-data";
import { currentNflSeasonYear } from "@/lib/season";
import { getPublishedArticles } from "@/lib/articles";
import { ArticleCard } from "@/components/article-card";
import { ExternalMarkets } from "@/components/external-markets";
import { buildPageMetadata } from "@/lib/seo-titles";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return buildPageMetadata({
    title: [t("home.metaTitle"), t("home.metaTitleSuffix")],
    description: t("home.metaDescription"),
    canonical: "/",
    locale,
  });
}

export const revalidate = 60;


export default async function HomePage() {
  const { t, number, weekBadge } = await getI18n();
  const FAQ = ([1, 2, 3, 4] as const).map((n) => ({ question: t(`home.faq${n}Q`), answer: t(`home.faq${n}A`) }));
  const currentYear = currentNflSeasonYear();
  const [user, slate, nextOpenIds] = await Promise.all([getSessionUser(), getCurrentSlateWeek(), getNextOpenGameIds(3)]);
  const [slateGames, nextOpenGames, games, liveGames, trending, leaderboard, standings, season, teams, news, editorial, visibleOffers] = await Promise.all([
    slate ? getSlateGames({ seasonType: slate.seasonType, week: slate.week, userId: user?.id }) : Promise.resolve([]),
    nextOpenIds.length ? getSlateGames({ gameIds: nextOpenIds, userId: user?.id }) : Promise.resolve([]),
    getGames({ status: "SCHEDULED", limit: 8 }),
    getGames({ status: "LIVE", limit: 4 }),
    getPredictionFeed({ filter: "trending", limit: 6 }),
    getLeaderboard("allTime", 5),
    getStandings(),
    getSeason(),
    getTeams(),
    getNews(5),
    getPublishedArticles({ limit: 3 }),
    getVisibleOffersForUser(user?.id),
  ]);
  const { offers, affiliateOffers } = visibleOffers;

  const today = new Date().toDateString();
  const todayGames = games.filter((game) => game.scheduledAt.toDateString() === today);
  const showGames = liveGames.length ? liveGames : todayGames.length ? todayGames : games;
  const nextSuperBowl = SUPER_BOWLS[SUPER_BOWLS.length - 1]!;
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })),
  };

  const slateTitle = slate ? (slate.seasonType === "POST" ? t("home.slatePlayoff") : t("home.slateWeek", { week: slate.week })) : t("home.slateDefault");
  const heroGames = (nextOpenGames.length ? nextOpenGames : slateGames).slice(0, 3);
  const markets = await marketsFor([...new Set([...heroGames, ...slateGames].map(({ id }) => id))], new Date());
  const moreGames = slateGames.filter((game) => game.status === "SCHEDULED" && !heroGames.some((hero) => hero.id === game.id)).slice(0, 6);

  return (
    <div className="space-y-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />

      <section className="reveal-up relative overflow-hidden rounded-[28px] bg-brand-nav text-white shadow-[0_24px_70px_rgba(19,21,32,0.22)]">
        <FieldPattern />
        <div className="relative grid items-center gap-8 px-5 py-10 sm:px-10 lg:grid-cols-[0.9fr_1.1fr] lg:px-12 lg:py-12">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#9dd3ff] backdrop-blur">
              <ShieldCheck className="h-4 w-4" /> {t("home.badge", { year: currentYear, slate: slateTitle })}
            </span>
            {user ? <p className="mt-5 text-sm text-white/60">{t("home.welcome", { name: user.name?.split(" ")[0] ?? user.username ?? "" })}</p> : null}
            <h1 className="mt-4 max-w-2xl font-display text-4xl font-bold leading-[1.05] text-white sm:text-5xl">
              {t("home.h1a")}<br /><span className="text-[#65b7ff]">{t("home.h1b")}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/70">
              {t("home.heroBody")}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/predict" className="btn-primary min-h-12">{t("home.playCta", { slate: slateTitle })} <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/nfl/scores" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/16">{t("home.liveScores")}</Link>
              <Link href="/nfl/standings" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/16">{t("common.standings")}</Link>
            </div>
            <p className="mt-4 text-xs text-white/50">{t("home.virtual")}</p>
          </div>
          <div className="grid min-w-0 gap-3 text-brand-text">
            {heroGames.length ? heroGames.map((game) => <SlateCard key={game.id} game={game} authenticated={Boolean(user)} compact market={markets.get(game.id) ?? null} />) : <EmptyState title={t("home.loadingTitle")} body={t("home.loadingBody")} />}
          </div>
        </div>
      </section>

      {moreGames.length ? (
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <SectionTitle sub={t("home.moreSub")}>{t("home.moreGames", { slate: slateTitle })}</SectionTitle>
            <Link href="/predict" className="inline-flex items-center gap-2 text-sm font-bold text-brand-primary hover:underline">{t("home.pickFull", { count: slateGames.length })} <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{moreGames.map((game) => <SlateCard key={game.id} game={game} authenticated={Boolean(user)} market={markets.get(game.id) ?? null} />)}</div>
          {showGames[0] ? <div className="mt-6"><ExternalMarkets gameId={showGames[0].id} /></div> : null}
        </section>
      ) : null}

      <section>
        <SectionTitle sub={t("home.snapshotSub")}><Link href="/nfl/standings" className="text-brand-text hover:text-brand-primary">{t("home.snapshot", { year: currentYear })}</Link></SectionTitle>
        {standings.length ? (
          <div className="space-y-4">
            {(["AFC", "NFC"] as const).map((conf) => {
              const top4 = standings.filter((s) => s.team.conference === conf).slice(0, 4);
              if (!top4.length) return null;
              return (
                <div key={conf}>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-muted">{t("home.top4", { conf })}</p>
                    <Link href="/nfl/standings" className="text-xs font-semibold text-brand-primary hover:underline">{t("home.fullConf", { conf })}</Link>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{top4.map((standing) => (
                    <Card key={standing.id} hover><TeamBadge abbr={standing.team.abbreviation} color={standing.team.primaryColor} logoUrl={standing.team.logoUrl} size="sm" name={standing.team.shortName} link={`/nfl/teams/${standing.team.slug}`} /><div className="mt-3 flex items-center justify-between text-sm"><span className="font-bold text-brand-text">{standing.wins}-{standing.losses}{standing.ties ? `-${standing.ties}` : ""}</span><span className="rounded-full bg-brand-success/10 px-2 py-1 text-xs font-bold text-brand-success">{standing.streak}</span></div></Card>
                  ))}</div>
                </div>
              );
            })}
          </div>
        ) : <EmptyState title={t("home.standings0Title", { year: currentYear })} body={season ? t("home.standings0BodyA") : t("home.standings0BodyB")} />}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div>
          <SectionTitle sub={t("home.trendSub")}><Link href="/predictions" className="text-brand-text hover:text-brand-primary">{t("home.trendTitle")}</Link></SectionTitle>
          <div className="space-y-3">{trending.slice(0, 4).map((prediction) => (
            <Link key={prediction.id} href={`/predictions/${prediction.id}`} className="card card-hover flex items-center justify-between gap-4">
              <div><p className="text-sm font-bold text-brand-text">@{prediction.user.profile?.username ?? t("home.predictor")}</p><p className="mt-1 text-xs text-brand-muted">{t("ui.slate.matchup", { away: prediction.game.awayTeam.abbreviation, home: prediction.game.homeTeam.abbreviation })} · {weekBadge(prediction.game.seasonType, prediction.game.week)}</p><p className="mt-2 text-sm font-semibold text-brand-primary">{selectionLabel(prediction, t)}</p></div>
              <div className="text-right"><Badge tone="blue">{t(`pred.conf.${prediction.confidence}`)}</Badge><p className="mt-2 text-xs text-brand-muted">{pickOddsLabel(prediction.oddsAtCreation, t)}</p></div>
            </Link>
          ))}{!trending.length ? <EmptyState title={t("home.trendEmptyTitle", { year: currentYear })} body={t("home.trendEmptyBody")} action={{ href: "/predict", label: t("home.openBoard") }} /> : null}</div>
        </div>
        <div>
          <SectionTitle sub={t("home.topSub")}><Link href="/leaderboard" className="text-brand-text hover:text-brand-primary">{t("home.topTitle")}</Link></SectionTitle>
          <p className="mb-4 text-sm text-brand-muted">{t("home.topCompare")} <Link href="/nfl/predictions" className="font-semibold text-brand-primary hover:underline">{t("home.topLink")}</Link> {t("home.topBefore")}</p>
          <div className="space-y-2">{leaderboard.map((row, index) => (
            <Link key={row.user.id} href={`/users/${row.user.profile?.username ?? row.user.email}`} className="card card-hover flex items-center justify-between">
              <div className="flex items-center gap-3"><span className={`flex h-9 w-9 items-center justify-center rounded-xl font-display text-lg font-bold ${index === 0 ? "bg-brand-gold/15 text-brand-gold" : "bg-brand-primary/10 text-brand-primary"}`}>{index + 1}</span><div><p className="text-sm font-bold text-brand-text">{row.user.profile?.displayName ?? row.user.name}</p><p className="text-xs text-brand-muted">@{row.user.profile?.username ?? t("home.predictor")}</p></div></div>
              <div className="text-right"><p className="scoreboard-num font-bold text-brand-text">{Math.round(row.accuracy * 100)}%</p><p className="text-xs text-brand-muted">{t("home.settled", { count: number(row.settled) })}</p></div>
            </Link>
          ))}{!leaderboard.length ? <EmptyState title={t("home.topEmptyTitle")} body={t("home.topEmptyBody")} action={{ href: "/predict", label: t("home.makePicks") }} /> : null}</div>
        </div>
      </section>

      <SuperBowlFavorites />

      <section className="relative overflow-hidden rounded-[28px] bg-[#0d393a] text-white shadow-xl">
        <div className="grid lg:grid-cols-[1.2fr_0.8fr]">
          <div className="p-7 sm:p-10"><Badge tone="gold">{t("home.sbBadge", { number: nextSuperBowl.number, year: nextSuperBowl.year })}</Badge><h2 className="mt-4 font-display text-3xl font-bold sm:text-4xl">{t("home.sbH2")}</h2><p className="mt-4 max-w-2xl text-sm leading-7 text-white/70">{t("home.sbBody", { venue: nextSuperBowl.venue, city: nextSuperBowl.city })}</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/super-bowl" className="btn-primary">{t("home.sbExplore")}</Link><Link href="/super-bowl/history" className="inline-flex items-center rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">{t("home.sbHistory")}</Link></div></div>
          <div className="relative min-h-64 overflow-hidden"><FieldPattern className="opacity-90" /></div>
        </div>
      </section>

      <div>
        <div className="mb-4 flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-muted">{t("home.exploreTeams")}</p><Link href="/nfl/teams" className="text-sm font-semibold text-brand-primary hover:underline">{t("home.browseTeams")}</Link></div>
        <TeamMarquee teams={teams} />
      </div>

      <section>
        <SectionTitle sub={t("home.newsSub")}>
          <Link href="/nfl/news" className="text-brand-text hover:text-brand-primary">{t("nw.title")}</Link>
        </SectionTitle>
        {news.length ? (
          <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
            <NewsCard item={news[0]!} featured />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">{news.slice(1, 3).map((item) => <NewsCard key={item.id} item={item} />)}</div>
          </div>
        ) : <EmptyState title={t("nw.emptyTitle")} body={t("home.newsEmptyBody")} />}
        <div className="mt-4 text-right"><Link href="/nfl/news" className="inline-flex items-center gap-2 text-sm font-bold text-brand-primary hover:underline">{t("home.newsAll")} <ArrowRight className="h-4 w-4" /></Link></div>
      </section>

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-brand-primary"><BookOpenCheck className="h-4 w-4" /> {t("home.edKicker")}</p><h2 className="mt-2 font-display text-2xl font-semibold text-brand-text sm:text-3xl"><Link href="/blog" className="hover:text-brand-primary">{t("home.edTitle")}</Link></h2><p className="mt-1 text-sm text-brand-muted">{t("home.edSub")}</p></div>
          <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-bold text-brand-primary hover:underline">{t("home.edOpen")} <ArrowRight className="h-4 w-4" /></Link>
        </div>
        {editorial.articles.length ? <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{editorial.articles.map((article) => <ArticleCard key={article.id} article={article} />)}</div> : <EmptyState title={t("home.edEmptyTitle")} body={t("home.edEmptyBody")} />}
      </section>

      {(offers.length || affiliateOffers.length) ? <section><SectionTitle sub={t("home.offersSub")}>{t("home.offersTitle")}</SectionTitle><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{offers.slice(0, 3).map((offer) => <Link key={offer.id} href={`/marketplace/${offer.slug}`} className="card card-hover"><Badge tone="gold">{t("home.coinReward")}</Badge><p className="mt-3 font-bold text-brand-text">{offer.title}</p><p className="mt-1 text-sm leading-6 text-brand-muted">{offer.description}</p></Link>)}{affiliateOffers.slice(0, 3).map((offer) => <Link key={offer.id} href={`/go/${offer.slug}`} className="card card-hover"><Badge tone="blue">{t("home.sponsored")}</Badge><p className="mt-3 font-bold text-brand-text">{offer.title}</p><p className="mt-1 text-sm leading-6 text-brand-muted">{offer.description}</p></Link>)}</div></section> : null}

      <section>
        <SectionTitle sub={t("home.howSub")}>{t("home.howTitle")}</SectionTitle>
        <div className="grid gap-4 md:grid-cols-3">{[
          { number: "01", title: t("home.step1Title"), body: t("home.step1Body") },
          { number: "02", title: t("home.step2Title"), body: t("home.step2Body") },
          { number: "03", title: t("home.step3Title"), body: t("home.step3Body") },
        ].map((step) => <Card key={step.number} className="relative overflow-hidden !p-6"><span className="font-display text-5xl font-bold text-brand-primary/10">{step.number}</span><h3 className="-mt-3 font-display text-xl font-semibold normal-case text-brand-text">{step.title}</h3><p className="mt-3 text-sm leading-7 text-brand-muted">{step.body}</p></Card>)}</div>
      </section>

      <section className="grid gap-8 rounded-[28px] border border-brand-border bg-brand-surface p-7 shadow-sm lg:grid-cols-2 lg:p-10">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-primary">{t("home.platKicker")}</p><h2 className="mt-3 font-display text-3xl font-bold text-brand-text">{t("home.platTitle")}</h2><div className="mt-5 space-y-4 text-[15px] leading-7 text-brand-muted"><p>{t("home.plat1")}</p><p>{t("home.plat2")}</p><p>{t("home.plat3")}</p></div></div>
        <div className="grid gap-4 sm:grid-cols-2">{[
          { icon: Newspaper, title: t("home.feat1Title"), body: t("home.feat1Body") },
          { icon: BarChart3, title: t("home.feat2Title"), body: t("home.feat2Body") },
          { icon: Zap, title: t("home.feat3Title"), body: t("home.feat3Body") },
          { icon: Trophy, title: t("home.feat4Title"), body: t("home.feat4Body") },
        ].map((feature) => <Card key={feature.title} className="!p-5"><feature.icon className="h-6 w-6 text-brand-primary" /><h3 className="mt-4 font-display text-lg font-semibold normal-case text-brand-text">{feature.title}</h3><p className="mt-2 text-sm leading-6 text-brand-muted">{feature.body}</p></Card>)}</div>
      </section>

      <section className="grid gap-8 lg:grid-cols-[0.72fr_1.28fr]">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-primary">{t("home.ansKicker")}</p><h2 className="mt-3 font-display text-3xl font-bold text-brand-text">{t("home.ansTitle")}</h2><p className="mt-4 text-sm leading-7 text-brand-muted">{t("home.ansBody")}</p></div>
        <div className="space-y-3">{FAQ.map((item) => <details key={item.question} className="group rounded-2xl border border-brand-border bg-brand-surface p-5 shadow-sm"><summary className="cursor-pointer list-none font-display text-lg font-semibold normal-case text-brand-text"><span className="flex items-center justify-between gap-4">{item.question}<span className="text-brand-primary transition group-open:rotate-45">+</span></span></summary><p className="mt-3 text-sm leading-7 text-brand-muted">{item.answer}</p></details>)}</div>
      </section>

      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-brand-border pt-6 text-xs text-brand-muted"><span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-success" /> {t("home.realData")}</span><Link href="/data-methodology" className="hover:text-brand-primary">{t("home.sources")}</Link><Link href="/responsible-gaming" className="hover:text-brand-primary">{t("sb.link.responsible")}</Link></div>
    </div>
  );
}
