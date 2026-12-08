import { prisma } from "@sbgg/db";
import { parseCsv } from "./historical-games";
import { recordInjuryAlerts } from "./alerts";

/** Official weekly NFL injury reports republished by nflverse (free, open data). */
export const nflverseInjuriesUrl = (season: number) => `https://github.com/nflverse/nflverse-data/releases/download/injuries/injuries_${season}.csv`;

const FRANCHISE: Record<string, string> = { OAK: "LV", SD: "LAC", STL: "LAR", LA: "LAR" };
const STATUS: Record<string, string> = { out: "OUT", doubtful: "DOUBTFUL", questionable: "QUESTIONABLE" };
const TYPE_ORDER: Record<string, number> = { PRE: 0, REG: 1, POST: 2 };

export interface InjuryReportRow { gsisId: string; team: string; week: number; seasonType: string; status: string; bodyPart: string | null; practice: string | null }

/** Game-status designations (Out/Doubtful/Questionable) from the latest report week in the file. */
export function latestInjuryReport(text: string): { week: number; seasonType: string; rows: InjuryReportRow[] } | null {
  const [header, ...rows] = parseCsv(text);
  if (!header) return null;
  const col = (name: string) => header.indexOf(name);
  const index = { type: col("season_type"), team: col("team"), week: col("week"), gsis: col("gsis_id"), status: col("report_status"), primary: col("report_primary_injury"), practiceInjury: col("practice_primary_injury"), practice: col("practice_status") };
  if (Object.values(index).some((value) => value < 0)) throw new Error("Unexpected nflverse injuries.csv header");
  const parsed = rows.flatMap((row): InjuryReportRow[] => {
    const week = Number(row[index.week]);
    const gsisId = row[index.gsis] ?? "";
    const status = STATUS[(row[index.status] ?? "").trim().toLowerCase()];
    if (!Number.isInteger(week) || !/^\d{2}-\d{7}$/.test(gsisId)) return [];
    const team = row[index.team] ?? "";
    return [{
      gsisId, team: FRANCHISE[team] ?? team, week, seasonType: row[index.type] ?? "REG", status: status ?? "",
      bodyPart: (row[index.primary] || row[index.practiceInjury] || "").trim() || null,
      practice: (row[index.practice] ?? "").trim() || null,
    }];
  });
  if (!parsed.length) return null;
  const latest = parsed.reduce((best, row) => ((TYPE_ORDER[row.seasonType] ?? 1) * 100 + row.week > (TYPE_ORDER[best.seasonType] ?? 1) * 100 + best.week ? row : best));
  const current = parsed.filter((row) => row.week === latest.week && row.seasonType === latest.seasonType && row.status);
  return { week: latest.week, seasonType: latest.seasonType, rows: current };
}

/** Replace the season's injury list with the latest official report (the report itself is a full snapshot). */
export async function syncNflverseInjuries(season: { id: string; year: number; leagueId: string; startDate: Date }): Promise<{ processed: number; week?: number }> {
  const response = await fetch(nflverseInjuriesUrl(season.year), { signal: AbortSignal.timeout(60_000) });
  if (response.status === 404) return { processed: 0 };
  if (!response.ok) throw new Error(`nflverse injuries.csv HTTP ${response.status}`);
  const report = latestInjuryReport(await response.text());
  if (!report || !report.rows.length) return { processed: 0 };
  const [players, teams, games] = await Promise.all([
    prisma.providerEntityMapping.findMany({ where: { provider: "nflverse", entityType: "PLAYER", providerId: { in: report.rows.map((row) => row.gsisId) } }, select: { providerId: true, entityId: true } }),
    prisma.team.findMany({ where: { leagueId: season.leagueId }, select: { id: true, abbreviation: true } }),
    prisma.game.findMany({ where: { seasonId: season.id, week: report.week, seasonType: report.seasonType === "POST" ? "POST" : "REGULAR" }, select: { id: true, homeTeamId: true, awayTeamId: true } }),
  ]);
  const playerId = new Map(players.map((row) => [row.providerId, row.entityId]));
  const teamId = new Map(teams.map((row) => [row.abbreviation, row.id]));
  const data = report.rows.flatMap((row) => {
    const player = playerId.get(row.gsisId);
    if (!player) return [];
    const team = teamId.get(row.team) ?? null;
    const game = team ? games.find((candidate) => candidate.homeTeamId === team || candidate.awayTeamId === team) : undefined;
    return [{ playerId: player, teamId: team, leagueId: season.leagueId, gameId: game?.id ?? null, status: row.status, bodyPart: row.bodyPart, description: row.practice, reportedAt: new Date() }];
  });
  if (!data.length) return { processed: 0, week: report.week };
  const before = await prisma.injury.findMany({ where: { leagueId: season.leagueId }, select: { playerId: true, status: true } });
  await prisma.$transaction([
    // The weekly report is a complete snapshot, so it replaces every earlier entry (including the old provider's).
    prisma.injury.deleteMany({ where: { leagueId: season.leagueId } }),
    prisma.injury.createMany({ data }),
  ]);
  // Telegram alerts for players whose game status is new or changed (never fails the sync).
  try { await recordInjuryAlerts(report.week, report.seasonType, before, data); }
  catch (error) { console.warn("[alerts] injury changes not recorded", error instanceof Error ? error.message : error); }
  return { processed: data.length, week: report.week };
}
