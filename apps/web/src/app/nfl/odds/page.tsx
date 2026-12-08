import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { OddsCell, TeamBadge, EmptyState } from "@/components/ui";
import { getGames } from "@/lib/data";
import { sideMarketsFor } from "@/lib/ticker";
import { CryptoTradingStrip } from "@/components/game-odds-card";
import { RegionPartnerOffers, TradeActions } from "@/components/trade-actions";
import { prisma } from "@sbgg/db";
import { faqJsonLd } from "@/lib/answers";
import { getCurrentSlateWeek } from "@/lib/prediction-data";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export async function generateMetadata(): Promise<Metadata> {
  const slate = await getCurrentSlateWeek();
  const weekLabel = slate ? (slate.seasonType === "POST" ? "Playoffs" : `Week ${slate.week}`) : "This Week";
  return buildPageMetadata({
    title: [`NFL Odds ${weekLabel} (${easternDay()})`, ": Spreads, Lines & Markets"],
    description: `Live NFL ${weekLabel} spreads, moneylines, over/under totals and Polymarket win probabilities — compare sportsbook lines vs prediction market odds.`,
    canonical: "/nfl/odds",
  });
}

const ODDS_FAQ = [
  {
    question: "How do NFL prediction market odds compare to sportsbook moneylines?",
    answer: "Prediction market prices trade in cents (e.g. 60¢ = 60% implied probability) without traditional sportsbook vig, while sportsbooks quote American odds such as -150. Use our NFL Odds Calculator to convert between formats and spot edge.",
  },
  {
    question: "What do NFL point spreads, moneylines and totals mean?",
    answer: "The moneyline picks the straight-up winner, the point spread handicaps the favorite by a margin of points (e.g. -3.5), and the total (over/under) is the combined points scored by both teams.",
  },
  {
    question: "Does Superbowl.gg accept real-money sportsbook wagers?",
    answer: "No. Superbowl.gg displays live odds and market probabilities for comparison and free Pick'em contests; it never accepts sportsbook wagers.",
  },
];

export const revalidate = 60;

function normalizedName(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
}

export default async function NflOddsPage() {
  const games = await getGames({ status: "SCHEDULED", limit: 16 });
  const markets = games.length ? await prisma.market.findMany({
    where: { gameId: { in: games.map((game) => game.id) }, active: true, bookmaker: { active: true } },
    include: { outcomes: true, bookmaker: true },
    orderBy: [{ gameId: "asc" }, { bookmaker: { name: "asc" } }, { key: "asc" }],
  }) : [];
  const polymarket = await sideMarketsFor(games.map((game) => game.id));
  const marketsByGame = new Map<string, typeof markets>();
  for (const market of markets) marketsByGame.set(market.gameId, [...(marketsByGame.get(market.gameId) ?? []), market]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(ODDS_FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Odds" }]} />
      <SeoHubShell
        title="NFL Odds"
        description="Compare live NFL spreads, moneylines, totals and prediction-market probabilities for every matchup. Superbowl.gg never accepts wagers."
        links={[
          { href: "/nfl/odds-calculator", label: "Odds & Vig Calculator" },
          { href: "/super-bowl/odds", label: "Super Bowl LXI Odds" },
          { href: "/nfl/playoffs", label: "Playoff Odds" },
          { href: "/predict", label: "Free NFL Pick'em" },
        ]}
      >
        {markets.length === 0 ? (
          <>
            <EmptyState title="No provider odds available right now" body="Odds appear only after a configured provider returns a current market for an upcoming NFL game." />
            <p className="mt-3 text-sm text-brand-muted">While the board refreshes, review <Link href="/nfl/predictions" className="font-semibold text-brand-primary hover:underline">community predictions</Link> or the <Link href="/nfl/playoffs" className="font-semibold text-brand-primary hover:underline">playoff picture</Link> for likely postseason matchups.</p>
          </>
        ) : (
          <>
            <p className="mb-4 text-sm text-brand-muted">Compare these lines with <Link href="/nfl/predictions" className="font-semibold text-brand-primary hover:underline">community NFL predictions</Link> and see which contenders moved in the <Link href="/nfl/power-rankings" className="font-semibold text-brand-primary hover:underline">power rankings</Link>.</p>
          <div className="mb-4"><CryptoTradingStrip /></div>
          <div className="mb-6"><RegionPartnerOffers placement="nfl_odds" heading="Available NFL prediction & pick'em partners" max={6} /></div>
          <div className="space-y-4">
            {games.map((game) => {
              const gameMarkets = marketsByGame.get(game.id) ?? [];
              if (!gameMarkets.length) return null;
              const bookmakerKeys = [...new Set(gameMarkets.map((market) => market.bookmakerId))];
              return (
                <article key={game.id} className="card space-y-4">
                  <Link href={`/games/${game.id}`} className="flex flex-wrap items-center justify-between gap-3">
                    <span className="flex items-center gap-3">
                      <TeamBadge abbr={game.awayTeam.abbreviation} color={game.awayTeam.primaryColor} logoUrl={game.awayTeam.logoUrl} size="sm" />
                      <span className="text-brand-muted">@</span>
                      <TeamBadge abbr={game.homeTeam.abbreviation} color={game.homeTeam.primaryColor} logoUrl={game.homeTeam.logoUrl} size="sm" />
                    </span>
                    <span className="text-xs text-brand-primary">Open Game Center →</span>
                  </Link>
                  {polymarket.get(game.id)?.length ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-primary/5 p-3 text-sm">
                      <span className="font-semibold text-brand-text">Polymarket: {polymarket.get(game.id)!.map((side) => `${side.team} ${side.cents}¢`).join(" · ")}</span>
                      <span className="w-full sm:w-auto sm:min-w-72"><TradeActions gameId={game.id} hasMarket /></span>
                    </div>
                  ) : null}
                  {/* Phones: one compact block per sportsbook instead of a sideways-scrolling table. */}
                  <div className="divide-y divide-brand-border sm:hidden">
                    {[bookmakerKeys.slice(0, 3), bookmakerKeys.slice(3)].map((group, groupIndex) => {
                      const blocks = group.map((bookmakerId) => {
                      const offered = gameMarkets.filter((market) => market.bookmakerId === bookmakerId);
                      const find = (key: string, name: string) => offered.find((market) => market.key === key)?.outcomes.find((outcome) => (key === "totals" ? outcome.name.toLowerCase() === name : normalizedName(outcome.name) === normalizedName(name)));
                      const rows = [
                        { label: "Moneyline", cells: [{ label: game.awayTeam.abbreviation, o: find("h2h", game.awayTeam.name) }, { label: game.homeTeam.abbreviation, o: find("h2h", game.homeTeam.name) }] },
                        { label: "Spread", cells: [{ label: game.awayTeam.abbreviation, o: find("spreads", game.awayTeam.name) }, { label: game.homeTeam.abbreviation, o: find("spreads", game.homeTeam.name) }] },
                        { label: "Total", cells: [{ label: "O", o: find("totals", "over") }, { label: "U", o: find("totals", "under") }] },
                      ].filter((row) => row.cells.some((cell) => cell.o));
                      if (!rows.length) return null;
                      return (
                        <div key={bookmakerId} className="space-y-2 py-3">
                          <p className="font-medium text-brand-text">{offered[0]?.bookmaker?.name ?? "Sportsbook"}</p>
                          {rows.map((row) => (
                            <div key={row.label} className="grid grid-cols-[76px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{row.label}</span>
                              {row.cells.map((cell) => <OddsCell key={cell.label} label={cell.label} price={cell.o?.price} point={row.label === "Moneyline" ? undefined : cell.o?.point} />)}
                            </div>
                          ))}
                        </div>
                      );
                      });
                      if (!groupIndex) return <div key="top" className="divide-y divide-brand-border">{blocks}</div>;
                      return group.length ? <details key="more" className="py-2"><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-brand-primary">Show {group.length} more sportsbook{group.length === 1 ? "" : "s"}</summary><div className="divide-y divide-brand-border">{blocks}</div></details> : null;
                    })}
                  </div>
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full min-w-[640px] text-sm">
                      <thead><tr><th className="table-head py-2 text-left">Sportsbook</th><th className="table-head py-2 text-left">Moneyline</th><th className="table-head py-2 text-left">Spread</th><th className="table-head py-2 text-left">Total</th><th className="table-head py-2 text-left">Props</th></tr></thead>
                      <tbody className="divide-y divide-brand-border">
                        {bookmakerKeys.map((bookmakerId) => {
                          const offered = gameMarkets.filter((market) => market.bookmakerId === bookmakerId);
                          const bookmaker = offered[0]?.bookmaker;
                          const moneyline = offered.find((market) => market.key === "h2h");
                          const spread = offered.find((market) => market.key === "spreads");
                          const total = offered.find((market) => market.key === "totals");
                          const awayMoneyline = moneyline?.outcomes.find((outcome) => normalizedName(outcome.name) === normalizedName(game.awayTeam.name));
                          const homeMoneyline = moneyline?.outcomes.find((outcome) => normalizedName(outcome.name) === normalizedName(game.homeTeam.name));
                          const awaySpread = spread?.outcomes.find((outcome) => normalizedName(outcome.name) === normalizedName(game.awayTeam.name));
                          const homeSpread = spread?.outcomes.find((outcome) => normalizedName(outcome.name) === normalizedName(game.homeTeam.name));
                          const over = total?.outcomes.find((outcome) => outcome.name.toLowerCase() === "over");
                          const under = total?.outcomes.find((outcome) => outcome.name.toLowerCase() === "under");
                          const propCount = offered.filter((market) => market.key.startsWith("player_")).reduce((sum, market) => sum + market.outcomes.length, 0);
                          return (
                            <tr key={bookmakerId}>
                              <td className="py-2.5 pr-3 font-medium text-brand-text">{bookmaker?.name ?? "Sportsbook"}</td>
                              <td className="py-2.5 pr-3"><span className="flex gap-1"><OddsCell label={game.awayTeam.abbreviation} price={awayMoneyline?.price} /><OddsCell label={game.homeTeam.abbreviation} price={homeMoneyline?.price} /></span></td>
                              <td className="py-2.5 pr-3"><span className="flex gap-1"><OddsCell label={game.awayTeam.abbreviation} price={awaySpread?.price} point={awaySpread?.point} /><OddsCell label={game.homeTeam.abbreviation} price={homeSpread?.price} point={homeSpread?.point} /></span></td>
                              <td className="py-2.5 pr-3"><span className="flex gap-1"><OddsCell label="O" price={over?.price} point={over?.point} /><OddsCell label="U" price={under?.price} point={under?.point} /></span></td>
                              <td className="py-2.5 text-brand-muted">{propCount ? `${propCount} outcomes` : "—"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })}
          </div>
          </>
        )}
        <p className="text-xs text-brand-muted">Odds are informational and may change. Every movement is retained as a timestamped snapshot. Review our <Link href="/affiliate-disclosure" className="text-brand-primary hover:underline">affiliate disclosure</Link> and <Link href="/responsible-gaming" className="text-brand-primary hover:underline">responsible gaming guidance</Link>.</p>
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">NFL Odds FAQ</h2>
          {ODDS_FAQ.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="odds" excludeHref="/nfl/odds" />
      </SeoHubShell>
    </>
  );
}
