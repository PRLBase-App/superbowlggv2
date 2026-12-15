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
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const [slate, { t, locale }] = await Promise.all([getCurrentSlateWeek(), getI18n()]);
  const weekLabel = slate ? (slate.seasonType === "POST" ? t("pr.playoffs") : t("pr.week", { week: slate.week })) : t("od.weekThis");
  return buildPageMetadata({
    title: [t("od.metaTitle", { week: weekLabel, day: easternDay(new Date(), locale) }), t("od.metaTitleSuffix")],
    description: t("od.metaDescription", { week: weekLabel }),
    canonical: "/nfl/odds",
    locale,
  });
}


export const revalidate = 60;

function normalizedName(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
}

export default async function NflOddsPage() {
  const { t, number } = await getI18n();
  const ODDS_FAQ = ([1, 2, 3] as const).map((n) => ({ question: t(`od.faq${n}Q`), answer: t(`od.faq${n}A`) }));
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
      <Breadcrumbs items={[{ label: t("common.home"), href: "/" }, { label: t("common.nfl"), href: "/nfl" }, { label: t("od.breadcrumb") }]} />
      <SeoHubShell
        title={t("od.title")}
        description={t("od.description")}
        links={[
          { href: "/nfl/odds-calculator", label: t("od.linkVig") },
          { href: "/super-bowl/odds", label: t("od.linkSb") },
          { href: "/nfl/playoffs", label: t("od.linkPlayoff") },
          { href: "/predict", label: t("od.linkPickem") },
        ]}
      >
        {markets.length === 0 ? (
          <>
            <EmptyState title={t("od.emptyTitle")} body={t("od.emptyBody")} />
            <p className="mt-3 text-sm text-brand-muted">{t("od.meanwhile")} <Link href="/nfl/predictions" className="font-semibold text-brand-primary hover:underline">{t("od.linkPredictions")}</Link> · <Link href="/nfl/playoffs" className="font-semibold text-brand-primary hover:underline">{t("od.linkPlayoffPicture")}</Link></p>
          </>
        ) : (
          <>
            <p className="mb-4 text-sm text-brand-muted">{t("od.compare")} <Link href="/nfl/predictions" className="font-semibold text-brand-primary hover:underline">{t("od.linkPredictions")}</Link> · <Link href="/nfl/power-rankings" className="font-semibold text-brand-primary hover:underline">{t("od.linkRankings")}</Link></p>
          <div className="mb-4"><CryptoTradingStrip /></div>
          <div className="mb-6"><RegionPartnerOffers placement="nfl_odds" heading={t("od.partners")} max={6} /></div>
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
                    <span className="text-xs text-brand-primary">{t("od.openCenter")}</span>
                  </Link>
                  {polymarket.get(game.id)?.length ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-primary/5 p-3 text-sm">
                      <span className="font-semibold text-brand-text">{t("od.polymarket", { sides: polymarket.get(game.id)!.map((side) => `${side.team} ${side.cents}¢`).join(" · ") })}</span>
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
                        { label: t("od.moneyline"), id: "ml", cells: [{ label: game.awayTeam.abbreviation, o: find("h2h", game.awayTeam.name) }, { label: game.homeTeam.abbreviation, o: find("h2h", game.homeTeam.name) }] },
                        { label: t("od.spread"), id: "sp", cells: [{ label: game.awayTeam.abbreviation, o: find("spreads", game.awayTeam.name) }, { label: game.homeTeam.abbreviation, o: find("spreads", game.homeTeam.name) }] },
                        { label: t("od.total"), id: "tt", cells: [{ label: "O", o: find("totals", "over") }, { label: "U", o: find("totals", "under") }] },
                      ].filter((row) => row.cells.some((cell) => cell.o));
                      if (!rows.length) return null;
                      return (
                        <div key={bookmakerId} className="space-y-2 py-3">
                          <p className="font-medium text-brand-text">{offered[0]?.bookmaker?.name ?? t("od.sportsbook")}</p>
                          {rows.map((row) => (
                            <div key={row.id} className="grid grid-cols-[76px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{row.label}</span>
                              {row.cells.map((cell) => <OddsCell key={cell.label} label={cell.label} price={cell.o?.price} point={row.id === "ml" ? undefined : cell.o?.point} />)}
                            </div>
                          ))}
                        </div>
                      );
                      });
                      if (!groupIndex) return <div key="top" className="divide-y divide-brand-border">{blocks}</div>;
                      return group.length ? <details key="more" className="py-2"><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-brand-primary">{group.length === 1 ? t("od.moreOne") : t("od.moreMany", { count: group.length })}</summary><div className="divide-y divide-brand-border">{blocks}</div></details> : null;
                    })}
                  </div>
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full min-w-[640px] text-sm">
                      <thead><tr><th className="table-head py-2 text-left">{t("od.sportsbook")}</th><th className="table-head py-2 text-left">{t("od.moneyline")}</th><th className="table-head py-2 text-left">{t("od.spread")}</th><th className="table-head py-2 text-left">{t("od.total")}</th><th className="table-head py-2 text-left">{t("od.props")}</th></tr></thead>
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
                              <td className="py-2.5 pr-3 font-medium text-brand-text">{bookmaker?.name ?? t("od.sportsbook")}</td>
                              <td className="py-2.5 pr-3"><span className="flex gap-1"><OddsCell label={game.awayTeam.abbreviation} price={awayMoneyline?.price} /><OddsCell label={game.homeTeam.abbreviation} price={homeMoneyline?.price} /></span></td>
                              <td className="py-2.5 pr-3"><span className="flex gap-1"><OddsCell label={game.awayTeam.abbreviation} price={awaySpread?.price} point={awaySpread?.point} /><OddsCell label={game.homeTeam.abbreviation} price={homeSpread?.price} point={homeSpread?.point} /></span></td>
                              <td className="py-2.5 pr-3"><span className="flex gap-1"><OddsCell label="O" price={over?.price} point={over?.point} /><OddsCell label="U" price={under?.price} point={under?.point} /></span></td>
                              <td className="py-2.5 text-brand-muted">{propCount ? t("od.outcomes", { count: number(propCount) }) : "—"}</td>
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
        <p className="text-xs text-brand-muted">{t("od.disclaimer")} <Link href="/affiliate-disclosure" className="text-brand-primary hover:underline">{t("od.affiliate")}</Link> · <Link href="/responsible-gaming" className="text-brand-primary hover:underline">{t("sb.link.responsible")}</Link></p>
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{t("od.faqTitle")}</h2>
          {ODDS_FAQ.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="odds" excludeHref="/nfl/odds" />
      </SeoHubShell>
    </>
  );
}
