import { prisma, type SeasonType } from "@sbgg/db";
import { CONSENSUS_MIN_PICKS, quickPickFromOptions, type QuickPickOptions, type QuickSide } from "./quick-pick";
import { buildPredictionOptions, prioritizePickBoardGames, type CommunityPlayerOption, type PredictionOptionsResult } from "./prediction-options";
import { currentNflSeasonYear } from "./season";

const optionInclude = {
  homeTeam: true,
  awayTeam: true,
  markets: {
    where: { active: true },
    include: {
      bookmaker: true,
      outcomes: { orderBy: { lastUpdated: "desc" as const } },
    },
    orderBy: { createdAt: "asc" as const },
  },
  odds: { orderBy: { capturedAt: "desc" as const } },
} as const;

export async function getPredictionOptions(gameId: string, now = new Date()): Promise<PredictionOptionsResult | null> {
  const game = await prisma.game.findUnique({ where: { id: gameId }, include: optionInclude });
  if (!game) return null;
  const players = await verifiedPlayersForTeams([game.homeTeamId, game.awayTeamId], [game.homeTeam, game.awayTeam]);
  return buildPredictionOptions(game, game.odds, now, players);
}

async function verifiedPlayersForTeams(
  teamIds: string[],
  teams: Array<{ id: string; abbreviation: string }>,
): Promise<CommunityPlayerOption[]> {
  const players = await prisma.player.findMany({
    where: { teamId: { in: teamIds } },
    select: { id: true, name: true, position: true, teamId: true },
    orderBy: [{ teamId: "asc" }, { name: "asc" }],
  });
  if (!players.length) return [];
  const mappings = await prisma.providerEntityMapping.findMany({
    where: { entityType: "PLAYER", entityId: { in: players.map(({ id }) => id) } },
    select: { entityId: true },
  });
  const verified = new Set(mappings.map(({ entityId }) => entityId));
  const abbreviations = new Map(teams.map((team) => [team.id, team.abbreviation]));
  return players.filter(({ id }) => verified.has(id)).map((player) => ({
    ...player,
    teamAbbreviation: player.teamId ? abbreviations.get(player.teamId) ?? "NFL" : "NFL",
  }));
}

export async function getPickBoardGames(now = new Date(), limit = 12) {
  const games = await prisma.game.findMany({
    where: {
      season: { year: currentNflSeasonYear(now) },
      status: "SCHEDULED",
      scheduledAt: { gt: now },
    },
    include: optionInclude,
    orderBy: { scheduledAt: "asc" },
    // Look beyond short stretches of unsupported games so a later open market
    // can still be surfaced without hiding the next games entirely.
    take: Math.max(limit * 4, 48),
  });
  const teams = Array.from(new Map(games.flatMap((game) => [game.homeTeam, game.awayTeam]).map((team) => [team.id, team])).values());
  const verifiedPlayers = await verifiedPlayersForTeams(teams.map(({ id }) => id), teams);
  const pickBoardGames = games.map((game) => ({
    id: game.id,
    week: game.week,
    seasonType: game.seasonType,
    scheduledAt: game.scheduledAt.toISOString(),
    venue: game.venue,
    homeTeam: {
      name: game.homeTeam.name,
      abbreviation: game.homeTeam.abbreviation,
      logoUrl: game.homeTeam.logoUrl,
      primaryColor: game.homeTeam.primaryColor,
    },
    awayTeam: {
      name: game.awayTeam.name,
      abbreviation: game.awayTeam.abbreviation,
      logoUrl: game.awayTeam.logoUrl,
      primaryColor: game.awayTeam.primaryColor,
    },
    options: buildPredictionOptions(
      game,
      game.odds,
      now,
      verifiedPlayers.filter(({ teamId }) => teamId === game.homeTeamId || teamId === game.awayTeamId),
    ),
  }));
  return prioritizePickBoardGames(pickBoardGames, limit);
}

export interface SlateTeam {
  name: string;
  shortName: string;
  abbreviation: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string | null;
}

export interface SlateGame {
  id: string;
  week: number;
  seasonType: string;
  scheduledAt: string;
  status: string;
  homeScore: number;
  awayScore: number;
  venue: string | null;
  home: SlateTeam;
  away: SlateTeam;
  quick: QuickPickOptions;
  consensus: { home: number; away: number; total: number } | null;
  myPick: QuickSide | null;
}

/**
 * The week people are currently playing. When only a straggler or two (e.g. Monday Night Football)
 * is left in a week, the next full week is already the slate players care about.
 */
export async function getCurrentSlateWeek(now = new Date()): Promise<{ seasonType: SeasonType; week: number } | null> {
  const season = { year: currentNflSeasonYear(now) };
  const upcoming = await prisma.game.findMany({
    where: { season, seasonType: { not: "PRE" }, status: { in: ["SCHEDULED", "LIVE"] } },
    orderBy: { scheduledAt: "asc" },
    select: { seasonType: true, week: true },
    take: 40,
  });
  if (upcoming.length) {
    const groups: Array<{ seasonType: SeasonType; week: number; count: number }> = [];
    for (const game of upcoming) {
      const group = groups.find((entry) => entry.seasonType === game.seasonType && entry.week === game.week);
      if (group) group.count += 1;
      else groups.push({ ...game, count: 1 });
    }
    const slate = groups[0]!.count < 3 && groups[1] ? groups[1] : groups[0]!;
    return { seasonType: slate.seasonType, week: slate.week };
  }
  const last = await prisma.game.findFirst({
    where: { season, seasonType: { not: "PRE" } },
    orderBy: { scheduledAt: "desc" },
    select: { seasonType: true, week: true },
  });
  return last ?? null;
}

/** Open games kicking off soonest, across week boundaries (for the homepage hero). */
export async function getNextOpenGameIds(limit = 3, now = new Date()): Promise<string[]> {
  const games = await prisma.game.findMany({
    where: { season: { year: currentNflSeasonYear(now) }, seasonType: { not: "PRE" }, status: "SCHEDULED", scheduledAt: { gt: now } },
    orderBy: { scheduledAt: "asc" },
    select: { id: true },
    take: limit,
  });
  return games.map(({ id }) => id);
}

function slateTeam(team: { name: string; shortName: string | null; abbreviation: string; slug: string; logoUrl: string | null; primaryColor: string | null }): SlateTeam {
  return { name: team.name, shortName: team.shortName ?? team.name, abbreviation: team.abbreviation, slug: team.slug, logoUrl: team.logoUrl, primaryColor: team.primaryColor };
}

/** Moneyline consensus from real, non-test community picks. */
export async function getMoneylineConsensus(gameIds: string[]): Promise<Map<string, { home: number; away: number; total: number }>> {
  const result = new Map<string, { home: number; away: number; total: number }>();
  if (!gameIds.length) return result;
  const rows = await prisma.prediction.groupBy({
    by: ["gameId", "selection"],
    where: { gameId: { in: gameIds }, marketType: "MONEYLINE", isPublic: true, user: { isTestAccount: false } },
    _count: { _all: true },
  });
  for (const row of rows) {
    const entry = result.get(row.gameId) ?? { home: 0, away: 0, total: 0 };
    if (row.selection === "home") entry.home += row._count._all;
    if (row.selection === "away") entry.away += row._count._all;
    entry.total = entry.home + entry.away;
    result.set(row.gameId, entry);
  }
  return result;
}

/** Light, serializable slate for one-tap picks. Full market trees are loaded on demand by the advanced composer. */
export async function getSlateGames(opts: { seasonType?: SeasonType; week?: number; gameIds?: string[]; userId?: string | null; limit?: number; now?: Date } = {}): Promise<SlateGame[]> {
  const now = opts.now ?? new Date();
  const games = await prisma.game.findMany({
    where: opts.gameIds
      ? { id: { in: opts.gameIds } }
      : { season: { year: currentNflSeasonYear(now) }, seasonType: opts.seasonType, week: opts.week },
    include: optionInclude,
    orderBy: { scheduledAt: "asc" },
    take: opts.limit ?? 32,
  });
  const ids = games.map(({ id }) => id);
  const [consensus, mine] = await Promise.all([
    getMoneylineConsensus(ids),
    opts.userId
      ? prisma.prediction.findMany({ where: { userId: opts.userId, gameId: { in: ids }, marketType: "MONEYLINE" }, select: { gameId: true, selection: true }, orderBy: { publishedAt: "desc" } })
      : Promise.resolve([]),
  ]);
  const myPicks = new Map<string, QuickSide>();
  for (const pick of mine) if (!myPicks.has(pick.gameId) && (pick.selection === "home" || pick.selection === "away")) myPicks.set(pick.gameId, pick.selection);
  return games.map((game) => {
    const options = buildPredictionOptions(game, game.odds, now, []);
    const votes = consensus.get(game.id);
    return {
      id: game.id,
      week: game.week,
      seasonType: game.seasonType,
      scheduledAt: game.scheduledAt.toISOString(),
      status: game.status,
      homeScore: game.homeScore,
      awayScore: game.awayScore,
      venue: game.venue,
      home: slateTeam(game.homeTeam),
      away: slateTeam(game.awayTeam),
      quick: quickPickFromOptions(options, game.homeTeam, game.awayTeam),
      consensus: votes && votes.total >= CONSENSUS_MIN_PICKS ? votes : null,
      myPick: myPicks.get(game.id) ?? null,
    };
  });
}
