import { prisma } from "@sbgg/db";
import { getSlateGames } from "./prediction-data";
import { currentNflSeasonYear } from "./season";

export interface TickerMarket {
  provider: "POLYMARKET" | "DFLOW";
  team: string;
  cents: number;
  /** Change in cents versus roughly an hour earlier; null when no earlier observation exists. */
  change: number | null;
}

export interface TickerItem {
  kind: "live" | "next" | "final";
  gameId: string;
  away: string;
  home: string;
  awayScore: number;
  homeScore: number;
  status: string;
  period: number | null;
  clock: string | null;
  kickoff: string;
  awayOdds: number | null;
  homeOdds: number | null;
  market: TickerMarket | null;
}

const CACHE_MS = 15_000;
let cached: { at: number; items: TickerItem[] } | null = null;

function shortName(label: string): string {
  return label.split("·").at(-1)?.trim() ?? label;
}

/** Freshest market price per game (favourite side), with the change versus about an hour ago. */
export async function marketsFor(gameIds: string[], now: Date): Promise<Map<string, TickerMarket>> {
  const result = new Map<string, TickerMarket>();
  if (!gameIds.length) return result;
  const mappings = await prisma.externalMarketMapping.findMany({
    where: { gameId: { in: gameIds }, status: "VERIFIED", verifiedAt: { not: null } },
    select: {
      gameId: true, provider: true, label: true,
      quotes: { where: { expiresAt: { gt: now } }, orderBy: { observedAt: "desc" }, take: 1, select: { price: true } },
    },
  });
  const earlier = await prisma.marketQuoteSnapshot.findMany({
    where: { mapping: { gameId: { in: gameIds }, status: "VERIFIED" }, observedAt: { lte: new Date(now.getTime() - 55 * 60_000), gte: new Date(now.getTime() - 3 * 3_600_000) } },
    orderBy: { observedAt: "desc" },
    select: { price: true, mapping: { select: { gameId: true, label: true } } },
    take: 400,
  });
  for (const mapping of mappings) {
    const latest = mapping.quotes[0];
    if (!latest) continue;
    const current = result.get(mapping.gameId);
    if (current && current.cents >= Math.round(latest.price * 100)) continue;
    const before = earlier.find((row) => row.mapping.gameId === mapping.gameId && row.mapping.label === mapping.label);
    result.set(mapping.gameId, {
      provider: mapping.provider === "DFLOW" ? "DFLOW" : "POLYMARKET",
      team: shortName(mapping.label),
      cents: Math.round(latest.price * 100),
      change: before ? Math.round((latest.price - before.price) * 100) : null,
    });
  }
  return result;
}

/** Live games first, then the next kickoffs, then the latest finals when nothing is live. */
export async function getTickerItems(now = new Date()): Promise<TickerItem[]> {
  if (cached && now.getTime() - cached.at < CACHE_MS) return cached.items;
  const season = { year: currentNflSeasonYear(now) };
  const [live, upcoming, finals] = await Promise.all([
    prisma.game.findMany({ where: { season, status: "LIVE" }, orderBy: { scheduledAt: "asc" }, take: 16, select: { id: true } }),
    prisma.game.findMany({ where: { season, status: "SCHEDULED", scheduledAt: { gt: now } }, orderBy: { scheduledAt: "asc" }, take: 10, select: { id: true } }),
    prisma.game.findMany({ where: { season, status: "FINAL", seasonType: { not: "PRE" } }, orderBy: { scheduledAt: "desc" }, take: 6, select: { id: true } }),
  ]);
  const ids = [...live, ...upcoming, ...(live.length ? [] : finals.slice(0, 4))].map(({ id }) => id);
  const [games, markets, details] = await Promise.all([
    getSlateGames({ gameIds: ids, now }),
    marketsFor(ids, now),
    prisma.game.findMany({ where: { id: { in: ids } }, select: { id: true, quarter: true, clock: true } }),
  ]);
  const order = new Map(ids.map((id, index) => [id, index]));
  const items = games
    .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
    .map((game): TickerItem => {
      const detail = details.find((row) => row.id === game.id);
      return {
        kind: game.status === "LIVE" ? "live" : game.status === "FINAL" ? "final" : "next",
        gameId: game.id,
        away: game.away.abbreviation,
        home: game.home.abbreviation,
        awayScore: game.awayScore,
        homeScore: game.homeScore,
        status: game.status,
        period: detail?.quarter ?? null,
        clock: detail?.clock ?? null,
        kickoff: game.scheduledAt,
        awayOdds: game.quick.away?.price ?? null,
        homeOdds: game.quick.home?.price ?? null,
        market: markets.get(game.id) ?? null,
      };
    });
  cached = { at: now.getTime(), items };
  return items;
}

export interface SideMarket { team: string; cents: number }

/** Polymarket price for each side of a game (freshest unexpired quote per mapped outcome). */
export async function sideMarketsFor(gameIds: string[], now = new Date()): Promise<Map<string, SideMarket[]>> {
  const result = new Map<string, SideMarket[]>();
  if (!gameIds.length) return result;
  const mappings = await prisma.externalMarketMapping.findMany({
    where: { gameId: { in: gameIds }, provider: "POLYMARKET", status: "VERIFIED", verifiedAt: { not: null } },
    select: { gameId: true, label: true, quotes: { where: { expiresAt: { gt: now } }, orderBy: { observedAt: "desc" }, take: 1, select: { price: true } } },
  });
  for (const mapping of mappings) {
    const quote = mapping.quotes[0];
    if (!quote) continue;
    const sides = result.get(mapping.gameId) ?? [];
    const team = shortName(mapping.label);
    if (!sides.some((side) => side.team === team)) sides.push({ team, cents: Math.round(quote.price * 100) });
    result.set(mapping.gameId, sides);
  }
  return result;
}
