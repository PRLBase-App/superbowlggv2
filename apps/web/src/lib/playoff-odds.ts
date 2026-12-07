import { cache } from "react";
import { prisma } from "@sbgg/db";
import { ratingWinProbability, teamRatings } from "@sbgg/core";

export type OddsTeam = { id: string; name: string; shortName: string; abbreviation: string; slug: string; conference: string | null; division: string | null; logoUrl: string | null; primaryColor: string | null };
export interface RootingRow { gameId: string; winner: OddsTeam; loser: OddsTeam; ifWinner: number; ifLoser: number; kickoff: Date | null; broadcast: string | null }
export interface TeamPlayoffOdds {
  team: OddsTeam;
  playoff: number;
  division: number;
  seed1: number;
  seeds: number[];
  /** Change in playoff probability since the previous week's snapshot (null in the first week). */
  change: number | null;
  clincher: string | null;
  espnSeed: number | null;
  record: string;
  wins: number;
  losses: number;
  ties: number;
  rooting: RootingRow[];
}
export interface PlayoffOddsBoard { season: number; week: number; computedAt: Date; runs: number; teams: TeamPlayoffOdds[] }

const TEAM_SELECT = { id: true, name: true, shortName: true, abbreviation: true, slug: true, conference: true, division: true, logoUrl: true, primaryColor: true } as const;

type StoredRooting = { gameId: string; winnerId: string; loserId: string; ifWinner: number; ifLoser: number };

/** Latest simulated playoff odds for every team, with week-over-week change and resolved rooting games. */
export const getPlayoffOddsBoard = cache(async (): Promise<PlayoffOddsBoard | null> => {
  const latest = await prisma.playoffOddsSnapshot.findFirst({ orderBy: [{ season: "desc" }, { week: "desc" }], select: { season: true, week: true } });
  if (!latest) return null;
  const [rows, previous, teams] = await Promise.all([
    prisma.playoffOddsSnapshot.findMany({ where: { season: latest.season, week: latest.week } }),
    prisma.playoffOddsSnapshot.findMany({ where: { season: latest.season, week: { lt: latest.week } }, orderBy: { week: "desc" }, distinct: ["teamId"], select: { teamId: true, playoff: true } }),
    prisma.team.findMany({ where: { conference: { in: ["AFC", "NFC"] } }, select: TEAM_SELECT }),
  ]);
  if (!rows.length) return null;
  const byId = new Map(teams.map((t) => [t.id, t]));
  const before = new Map(previous.map((p) => [p.teamId, p.playoff]));
  const gameIds = [...new Set(rows.flatMap((r) => (r.rooting as StoredRooting[]).map((x) => x.gameId)))];
  const games = gameIds.length ? await prisma.game.findMany({ where: { id: { in: gameIds } }, select: { id: true, scheduledAt: true, broadcast: true } }) : [];
  const gameById = new Map(games.map((g) => [g.id, g]));
  const board: TeamPlayoffOdds[] = rows.flatMap((row) => {
    const team = byId.get(row.teamId);
    if (!team) return [];
    const rooting = (row.rooting as StoredRooting[]).flatMap((r): RootingRow[] => {
      const winner = byId.get(r.winnerId);
      const loser = byId.get(r.loserId);
      if (!winner || !loser) return [];
      const game = gameById.get(r.gameId);
      return [{ gameId: r.gameId, winner, loser, ifWinner: r.ifWinner, ifLoser: r.ifLoser, kickoff: game?.scheduledAt ?? null, broadcast: game?.broadcast ?? null }];
    });
    const prior = before.get(row.teamId);
    return [{
      team, playoff: row.playoff, division: row.division, seed1: row.seed1, seeds: row.seeds as number[],
      change: prior == null ? null : row.playoff - prior, clincher: row.clincher, espnSeed: row.espnSeed,
      record: `${row.wins}-${row.losses}${row.ties ? `-${row.ties}` : ""}`, wins: row.wins, losses: row.losses, ties: row.ties, rooting,
    }];
  });
  board.sort((a, b) => b.playoff - a.playoff || b.wins - a.wins);
  const computedAt = rows.reduce((max, r) => (r.computedAt > max ? r.computedAt : max), rows[0]!.computedAt);
  return { season: latest.season, week: latest.week, computedAt, runs: rows[0]!.runs, teams: board };
});

export function oddsPercent(value: number): string {
  if (value >= 0.995 && value < 1) return ">99%";
  if (value > 0 && value < 0.005) return "<1%";
  return `${Math.round(value * 100)}%`;
}

export const CLINCHER_LABEL: Record<string, string> = {
  "*": "Clinched No. 1 seed",
  z: "Clinched first-round bye",
  y: "Clinched division",
  x: "Clinched playoff berth",
  e: "Eliminated",
};

/** Plain-language status used in titles, answers and FAQ. */
export function playoffStatus(row: Pick<TeamPlayoffOdds, "clincher" | "playoff">): "clinched" | "eliminated" | "lock" | "likely" | "bubble" | "longshot" | "unlikely" {
  if (row.clincher === "e") return "eliminated";
  if (row.clincher && row.clincher !== "e") return "clinched";
  if (row.playoff >= 0.99) return "lock";
  if (row.playoff >= 0.7) return "likely";
  if (row.playoff >= 0.3) return "bubble";
  if (row.playoff >= 0.05) return "longshot";
  return "unlikely";
}

export interface ScheduleGame { id: string; week: number; homeTeamId: string; awayTeamId: string; kickoff: string | null; homeWinProbability: number }
export interface PlayedGame { homeTeamId: string; awayTeamId: string; homeScore: number; awayScore: number }
export interface SeasonSchedule {
  season: number;
  teams: Array<OddsTeam & { conference: string; division: string; wins: number; losses: number; ties: number; sos: number; sov: number }>;
  played: PlayedGame[];
  remaining: ScheduleGame[];
}

/**
 * Current regular-season state for the predictor and draft order: records, games played, games left (with the
 * same rating-based win probability the simulation uses), strength of schedule and strength of victory.
 */
export const getSeasonSchedule = cache(async (): Promise<SeasonSchedule | null> => {
  const season = await prisma.season.findFirst({ where: { isCurrent: true, league: { slug: "NFL" } }, orderBy: { year: "desc" } });
  if (!season) return null;
  const [teams, games] = await Promise.all([
    prisma.team.findMany({ where: { leagueId: season.leagueId, conference: { in: ["AFC", "NFC"] }, division: { not: null } }, select: TEAM_SELECT }),
    prisma.game.findMany({ where: { seasonId: season.id, seasonType: "REGULAR" }, orderBy: { scheduledAt: "asc" }, select: { id: true, week: true, status: true, scheduledAt: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true } }),
  ]);
  if (teams.length !== 32) return null;
  const ids = new Set(teams.map((t) => t.id));
  const league = games.filter((g) => ids.has(g.homeTeamId) && ids.has(g.awayTeamId) && g.status !== "CANCELLED");
  const played: PlayedGame[] = league.filter((g) => g.status === "FINAL").map((g) => ({ homeTeamId: g.homeTeamId, awayTeamId: g.awayTeamId, homeScore: g.homeScore, awayScore: g.awayScore }));
  const records = new Map(teams.map((t) => [t.id, { wins: 0, losses: 0, ties: 0, beat: [] as string[] }]));
  for (const g of played) {
    const home = records.get(g.homeTeamId)!;
    const away = records.get(g.awayTeamId)!;
    if (g.homeScore > g.awayScore) { home.wins += 1; away.losses += 1; home.beat.push(g.awayTeamId); }
    else if (g.homeScore < g.awayScore) { away.wins += 1; home.losses += 1; away.beat.push(g.homeTeamId); }
    else { home.ties += 1; away.ties += 1; }
  }
  const pct = (ids: string[]) => {
    let w = 0, n = 0;
    for (const id of ids) { const r = records.get(id)!; w += r.wins + r.ties / 2; n += r.wins + r.losses + r.ties; }
    return n ? w / n : 0;
  };
  const opponents = new Map(teams.map((t) => [t.id, [] as string[]]));
  for (const g of league) { opponents.get(g.homeTeamId)!.push(g.awayTeamId); opponents.get(g.awayTeamId)!.push(g.homeTeamId); }
  const ratings = teamRatings(teams, played);
  const remaining: ScheduleGame[] = league.filter((g) => g.status !== "FINAL" && g.status !== "POSTPONED").map((g) => ({
    id: g.id, week: g.week, homeTeamId: g.homeTeamId, awayTeamId: g.awayTeamId, kickoff: g.scheduledAt?.toISOString() ?? null,
    homeWinProbability: ratingWinProbability(ratings.get(g.homeTeamId) ?? 0, ratings.get(g.awayTeamId) ?? 0),
  }));
  return {
    season: season.year,
    played,
    remaining,
    teams: teams.map((t) => {
      const r = records.get(t.id)!;
      return { ...t, conference: t.conference!, division: t.division!, wins: r.wins, losses: r.losses, ties: r.ties, sos: pct(opponents.get(t.id)!), sov: pct(r.beat) };
    }),
  };
});
