import { prisma, type Prisma } from "@sbgg/db";
import { ratingWinProbability, simulatePlayoffOdds, teamRatings, type PlayoffGame, type RemainingGame, type SimTeam } from "@sbgg/core";

export { teamRatings };

/** ESPN's public standings (same host family as the scoreboard feed): official clinch markers and current seeds. */
export const ESPN_STANDINGS_URL = (season: number) => `https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season=${season}&seasontype=2`;

export interface EspnStandingRow { name: string; clincher: string | null; seed: number | null }

export function parseEspnStandings(body: unknown): EspnStandingRow[] {
  const groups = body && typeof body === "object" && Array.isArray((body as { children?: unknown }).children) ? (body as { children: unknown[] }).children : [];
  return groups.flatMap((group) => {
    const entries = (group as { standings?: { entries?: unknown[] } }).standings?.entries ?? [];
    return entries.flatMap((raw): EspnStandingRow[] => {
      const entry = raw as { team?: { displayName?: unknown }; stats?: Array<{ name?: unknown; displayValue?: unknown; value?: unknown }> };
      const name = typeof entry.team?.displayName === "string" ? entry.team.displayName : null;
      if (!name || !Array.isArray(entry.stats)) return [];
      const stat = (key: string) => entry.stats!.find((s) => s.name === key);
      const clincher = stat("clincher")?.displayValue;
      const seed = Number(stat("playoffSeed")?.value ?? stat("playoffSeed")?.displayValue);
      return [{ name, clincher: typeof clincher === "string" && /^[xyze*]$/.test(clincher) ? clincher : null, seed: Number.isInteger(seed) && seed > 0 ? seed : null }];
    });
  });
}

/**
 * The week the board is labeled with. Once only a few games of the earliest open week are left (Monday night),
 * the board moves on to the next full slate so every team has an upcoming game to analyze.
 */
export function boardWeek(open: Array<{ week: number }>, stragglers = 3): number {
  const first = Math.min(...open.map((g) => g.week));
  const later = open.filter((g) => g.week > first).map((g) => g.week);
  const leftInFirst = open.filter((g) => g.week === first).length;
  return leftInFirst <= stragglers && later.length ? Math.min(...later) : first;
}

export async function syncPlayoffOdds(runs = Number(process.env.PLAYOFF_SIM_RUNS ?? 5000)): Promise<{ processed: number; week?: number; error?: string }> {
  const season = await prisma.season.findFirst({ where: { isCurrent: true, league: { slug: "NFL" } }, orderBy: { year: "desc" } });
  if (!season) return { processed: 0, error: "No current NFL season" };
  const [teams, games] = await Promise.all([
    prisma.team.findMany({ where: { leagueId: season.leagueId, conference: { in: ["AFC", "NFC"] }, division: { not: null } }, select: { id: true, name: true, conference: true, division: true } }),
    prisma.game.findMany({ where: { seasonId: season.id, seasonType: "REGULAR" }, select: { id: true, week: true, status: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true } }),
  ]);
  if (teams.length !== 32) return { processed: 0, error: `Expected 32 NFL teams, found ${teams.length}` };
  const teamIds = new Set(teams.map((t) => t.id));
  const relevant = games.filter((g) => teamIds.has(g.homeTeamId) && teamIds.has(g.awayTeamId));
  const finals = relevant.filter((g) => g.status === "FINAL");
  const open = relevant.filter((g) => g.status !== "FINAL" && g.status !== "CANCELLED" && g.status !== "POSTPONED");
  if (!open.length) return { processed: 0, error: "Regular season complete" };

  const played: PlayoffGame[] = finals.map((g) => ({ homeTeamId: g.homeTeamId, awayTeamId: g.awayTeamId, homeScore: g.homeScore, awayScore: g.awayScore }));
  const records = new Map(teams.map((t) => [t.id, { wins: 0, losses: 0, ties: 0 }]));
  for (const g of played) {
    const home = records.get(g.homeTeamId)!;
    const away = records.get(g.awayTeamId)!;
    if (g.homeScore > g.awayScore) { home.wins += 1; away.losses += 1; }
    else if (g.homeScore < g.awayScore) { away.wins += 1; home.losses += 1; }
    else { home.ties += 1; away.ties += 1; }
  }
  const simTeams: SimTeam[] = teams.map((t) => ({ id: t.id, conference: t.conference!, division: t.division!, ...records.get(t.id)! }));
  const ratings = teamRatings(teams, played);
  const remaining: RemainingGame[] = open.map((g) => ({ id: g.id, homeTeamId: g.homeTeamId, awayTeamId: g.awayTeamId, homeWinProbability: ratingWinProbability(ratings.get(g.homeTeamId) ?? 0, ratings.get(g.awayTeamId) ?? 0) }));
  const week = boardWeek(open);
  // "Root for" covers the board week plus any stragglers (Monday night) from the week before.
  const rootingGames = open.filter((g) => g.week <= week).map((g) => g.id);

  const result = simulatePlayoffOdds({ teams: simTeams, played, remaining, runs, seed: season.year * 100 + week, rootingGames });

  let espn: EspnStandingRow[] = [];
  try {
    const response = await fetch(ESPN_STANDINGS_URL(season.year), { signal: AbortSignal.timeout(20_000) });
    if (response.ok) espn = parseEspnStandings(await response.json());
  } catch { /* clinch markers are optional; odds still publish */ }
  const espnByName = new Map(espn.map((row) => [row.name.toLowerCase(), row]));

  for (const team of teams) {
    const odds = result.odds.get(team.id)!;
    const record = records.get(team.id)!;
    const marker = espnByName.get(team.name.toLowerCase());
    const data = {
      playoff: odds.playoff, division: odds.division, seed1: odds.seed1, seeds: odds.seeds as Prisma.InputJsonValue,
      rooting: (result.rooting.get(team.id) ?? []).slice(0, 6) as unknown as Prisma.InputJsonValue,
      clincher: marker?.clincher ?? null, espnSeed: marker?.seed ?? null,
      wins: record.wins, losses: record.losses, ties: record.ties, runs, computedAt: new Date(),
    };
    await prisma.playoffOddsSnapshot.upsert({ where: { season_week_teamId: { season: season.year, week, teamId: team.id } }, create: { season: season.year, week, teamId: team.id, ...data }, update: data });
  }
  return { processed: teams.length, week };
}
