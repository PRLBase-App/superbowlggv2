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

export function generateMetadata(): Metadata {
  return buildPageMetadata({
    title: [`Super Bowl LXI Odds (${easternDay()}): 2027`, " Favorites & Futures"],
    description: "Live 2027 Super Bowl LXI championship odds and market-implied probabilities, plus moneyline, spread & over/under lines once the matchup is set.",
    canonical: "/super-bowl/odds",
  });
}

export const revalidate = 60;

export default async function SuperBowlOddsPage() {
  const upcoming = SUPER_BOWLS[SUPER_BOWLS.length - 1]!;
  const previous = SUPER_BOWLS[SUPER_BOWLS.length - 2]!;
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

  const faq = [
    {
      question: "When is Super Bowl LXI?",
      answer: `Super Bowl LXI is scheduled for February 14, 2027 at ${upcoming.venue} in ${upcoming.city}.`,
    },
    {
      question: "How do prediction-market Super Bowl odds work?",
      answer: "Prediction-market prices trade between 1¢ and 99¢ and reflect the market-implied probability of a team winning Super Bowl LXI. Use our NFL odds calculator to convert between cents, implied probability and American odds.",
    },
    {
      question: "When do Super Bowl LXI point spreads and totals open?",
      answer: "Game-specific spreads, moneylines and totals appear here as soon as the AFC and NFC Championship Games decide the Super Bowl LXI matchup and configured providers publish live lines.",
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Super Bowl", href: "/super-bowl" }, { label: "Odds" }]} />
      <SeoHubShell
        title={`Super Bowl LXI (${upcoming.year}) Odds & Futures`}
        description="Live Super Bowl LXI championship favorites from prediction markets plus verified game lines once the matchup is set. Superbowl.gg never accepts wagers."
        links={[
          { href: "/nfl/odds-calculator", label: "Odds calculator" },
          { href: "/nfl/playoffs", label: "Playoff picture" },
          { href: "/super-bowl/predictions", label: "Predictions" },
          { href: "/super-bowl/squares", label: "Free Squares grid" },
          { href: "/super-bowl/prop-bets", label: "Prop bet sheet" },
          { href: "/widgets?widget=super-bowl-odds", label: "Embed live widget" },
        ]}
      >
        <SuperBowlFavorites limit={16} />
        <RegionPartnerOffers placement="super_bowl_odds" heading="Play Super Bowl LXI odds & picks" max={6} />

        <Card>
          <p className="text-xs uppercase tracking-wide text-brand-muted">Super Bowl LXI · {upcoming.year}</p>
          <p className="mt-1 text-lg font-semibold text-brand-text">{game ? `${game.awayTeam.name} vs ${game.homeTeam.name}` : "Matchup decided in the AFC & NFC Championship Games"}</p>
          <p className="mt-1 text-sm text-brand-muted">{upcoming.venue}, {upcoming.city} · Feb 14, 2027</p>
        </Card>

        {game?.markets.length ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {game.markets.map((market) => (
              <Card key={market.id}>
                <p className="text-xs uppercase tracking-wide text-brand-muted">{market.bookmaker?.name ?? "Sportsbook"}</p>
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
        ) : <EmptyState title="Game-day spread & total lines open after Conference Championships" body="Championship futures update live above. Matchup moneylines, spreads and totals appear here automatically once both Super Bowl LXI teams are set." />}

        <Card>
          <p className="text-xs uppercase tracking-wide text-brand-muted">Previous — SB {previous.number} ({previous.year})</p>
          <p className="mt-1 text-lg font-semibold text-brand-text">{previous.winner} def. {previous.loser} {previous.score}</p>
          <p className="mt-1 text-sm text-brand-muted">MVP: {previous.mvp}</p>
        </Card>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">Super Bowl LXI Odds FAQ</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>

        <p className="text-sm text-brand-muted">
          Compare weekly lines on <Link href="/nfl/odds" className="text-brand-primary hover:underline">NFL odds</Link>, convert prices with the <Link href="/nfl/odds-calculator" className="text-brand-primary hover:underline">NFL odds &amp; prediction-market calculator</Link>, or track contenders in the <Link href="/nfl/playoffs" className="text-brand-primary hover:underline">NFL playoff picture</Link> · <Link href="/responsible-gaming" className="text-brand-primary hover:underline">responsible gaming</Link>.
        </p>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/odds" />
      </SeoHubShell>
    </>
  );
}
