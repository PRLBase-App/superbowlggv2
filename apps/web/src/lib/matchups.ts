import { cache } from "react";
import { prisma } from "@sbgg/db";

export type MatchupTeam = { id: string; name: string; shortName: string; abbreviation: string; slug: string; division: string | null; conference: string | null; logoUrl: string | null; primaryColor: string | null };

export function teamKey(team: { shortName: string }): string {
  return team.shortName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Canonical pair slug: alphabetical by team key, e.g. "cowboys-vs-eagles". */
export function matchupSlug(a: { shortName: string }, b: { shortName: string }): string {
  const [first, second] = [teamKey(a), teamKey(b)].sort();
  return `${first}-vs-${second}`;
}

export const getMatchupTeams = cache(async (): Promise<MatchupTeam[]> => prisma.team.findMany({
  where: { league: { slug: "NFL" }, conference: { in: ["AFC", "NFC"] } },
  select: { id: true, name: true, shortName: true, abbreviation: true, slug: true, division: true, conference: true, logoUrl: true, primaryColor: true },
  orderBy: { name: "asc" },
}));

/** Resolve "<key>-vs-<key>" in either order. Returns the canonical slug so callers can redirect. */
export async function resolveMatchup(slug: string): Promise<{ a: MatchupTeam; b: MatchupTeam; canonical: string } | null> {
  const parts = slug.toLowerCase().split("-vs-");
  if (parts.length !== 2) return null;
  const teams = await getMatchupTeams();
  const byKey = new Map(teams.map((team) => [teamKey(team), team]));
  const first = byKey.get(parts[0]!);
  const second = byKey.get(parts[1]!);
  if (!first || !second || first.id === second.id) return null;
  const canonical = matchupSlug(first, second);
  const [a, b] = teamKey(first) < teamKey(second) ? [first, second] : [second, first];
  return { a, b, canonical };
}

export interface Meeting { id: string; season: number; gameType: string; week: number; gameday: Date; winnerId: string | null; aScore: number; bScore: number; aHome: boolean; overtime: boolean }

export interface MatchupSummary {
  meetings: Meeting[];
  aWins: number;
  bWins: number;
  ties: number;
  playoffMeetings: number;
  aPlayoffWins: number;
  bPlayoffWins: number;
  aAvg: number | null;
  bAvg: number | null;
  last: Meeting | null;
  streak: { teamId: string; count: number } | null;
}

export async function getMatchupSummary(a: MatchupTeam, b: MatchupTeam): Promise<MatchupSummary> {
  const rows = await prisma.historicalGame.findMany({
    where: { OR: [{ awayTeamId: a.id, homeTeamId: b.id }, { awayTeamId: b.id, homeTeamId: a.id }], awayScore: { not: null }, homeScore: { not: null } },
    orderBy: { gameday: "desc" },
  });
  const meetings: Meeting[] = rows.map((row) => {
    const aHome = row.homeTeamId === a.id;
    const aScore = (aHome ? row.homeScore : row.awayScore) ?? 0;
    const bScore = (aHome ? row.awayScore : row.homeScore) ?? 0;
    return { id: row.id, season: row.season, gameType: row.gameType, week: row.week, gameday: row.gameday, aHome, aScore, bScore, overtime: row.overtime, winnerId: aScore === bScore ? null : aScore > bScore ? a.id : b.id };
  });
  const playoffs = meetings.filter((meeting) => meeting.gameType !== "REG");
  let streak: MatchupSummary["streak"] = null;
  for (const meeting of meetings) {
    if (!meeting.winnerId) break;
    if (!streak) streak = { teamId: meeting.winnerId, count: 1 };
    else if (streak.teamId === meeting.winnerId) streak.count += 1;
    else break;
  }
  const avg = (values: number[]) => (values.length ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10 : null);
  return {
    meetings,
    aWins: meetings.filter((m) => m.winnerId === a.id).length,
    bWins: meetings.filter((m) => m.winnerId === b.id).length,
    ties: meetings.filter((m) => !m.winnerId).length,
    playoffMeetings: playoffs.length,
    aPlayoffWins: playoffs.filter((m) => m.winnerId === a.id).length,
    bPlayoffWins: playoffs.filter((m) => m.winnerId === b.id).length,
    aAvg: avg(meetings.map((m) => m.aScore)),
    bAvg: avg(meetings.map((m) => m.bScore)),
    last: meetings[0] ?? null,
    streak,
  };
}

export async function getNextMeeting(a: MatchupTeam, b: MatchupTeam, now = new Date()) {
  return prisma.game.findFirst({
    where: { OR: [{ awayTeamId: a.id, homeTeamId: b.id }, { awayTeamId: b.id, homeTeamId: a.id }], status: { in: ["SCHEDULED", "LIVE"] }, scheduledAt: { gt: new Date(now.getTime() - 5 * 3_600_000) } },
    orderBy: { scheduledAt: "asc" },
    select: { id: true, scheduledAt: true, broadcast: true, homeTeamId: true, status: true },
  });
}

/** The pair's most recent finished game within `days` (search interest peaks on game day and the days after). */
export async function getRecentMeeting(a: MatchupTeam, b: MatchupTeam, now = new Date(), days = 7) {
  return prisma.game.findFirst({
    where: { OR: [{ awayTeamId: a.id, homeTeamId: b.id }, { awayTeamId: b.id, homeTeamId: a.id }], status: "FINAL", scheduledAt: { gte: new Date(now.getTime() - days * 86_400_000), lte: now } },
    orderBy: { scheduledAt: "desc" },
    select: { id: true, scheduledAt: true, homeTeamId: true, homeScore: true, awayScore: true },
  });
}

/** True when a game is close enough to today that searchers want that game, not the series history. */
export function isGameWeek(date: Date | null | undefined, now = new Date(), days = 7): boolean {
  return Boolean(date && Math.abs(date.getTime() - now.getTime()) <= days * 86_400_000);
}

export const GAME_TYPE_LABEL: Record<string, string> = { REG: "Regular season", WC: "Wild Card", DIV: "Divisional round", CON: "Conference championship", SB: "Super Bowl" };
