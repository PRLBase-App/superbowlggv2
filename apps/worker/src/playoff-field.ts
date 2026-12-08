import { isCompleteField, type FieldSeed } from "@sbgg/core";
import { prisma, type Prisma } from "@sbgg/db";
import { ESPN_STANDINGS_URL, parseEspnStandings, type EspnStandingRow } from "./playoff-odds";

/** Seeds 1–7 per conference from ESPN standings rows. */
export function fieldFromStandings(rows: EspnStandingRow[], teams: Array<{ id: string; name: string; conference: string | null }>): FieldSeed[] {
  const byName = new Map(teams.map((team) => [team.name.toLowerCase(), team]));
  const field: FieldSeed[] = [];
  for (const row of rows) {
    const team = byName.get(row.name.toLowerCase());
    if (!team || !row.seed || row.seed > 7 || (team.conference !== "AFC" && team.conference !== "NFC")) continue;
    if (field.some((seed) => seed.conference === team.conference && seed.seed === row.seed)) continue;
    field.push({ teamId: team.id, conference: team.conference, seed: row.seed });
  }
  return field.sort((a, b) => a.conference.localeCompare(b.conference) || a.seed - b.seed);
}

/**
 * Keeps the bracket field current: projected seeds during the season, frozen once every regular-season game is final.
 * The lock is the first postseason kickoff between two field teams (Wild Card Saturday).
 */
export async function syncPlayoffField(): Promise<{ processed: number; final?: boolean; error?: string }> {
  const season = await prisma.season.findFirst({ where: { isCurrent: true, league: { slug: "NFL" } }, orderBy: { year: "desc" } });
  if (!season) return { processed: 0, error: "No current NFL season" };
  const existing = await prisma.playoffField.findUnique({ where: { season: season.year } });
  let seeds = (existing?.seeds as FieldSeed[] | undefined) ?? [];
  let final = existing?.final ?? false;
  if (!final) {
    const [teams, open, last] = await Promise.all([
      prisma.team.findMany({ where: { leagueId: season.leagueId, conference: { in: ["AFC", "NFC"] } }, select: { id: true, name: true, conference: true } }),
      prisma.game.count({ where: { seasonId: season.id, seasonType: "REGULAR", status: { notIn: ["FINAL", "CANCELLED", "POSTPONED"] } } }),
      prisma.game.findFirst({ where: { seasonId: season.id, seasonType: "REGULAR" }, orderBy: { scheduledAt: "desc" }, select: { scheduledAt: true } }),
    ]);
    const response = await fetch(ESPN_STANDINGS_URL(season.year), { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) return { processed: 0, error: `ESPN standings HTTP ${response.status}` };
    const field = fieldFromStandings(parseEspnStandings(await response.json()), teams);
    if (!isCompleteField(field)) return { processed: 0, error: `Incomplete field (${field.length} seeds)` };
    seeds = field;
    // Freeze a few hours after the last kickoff so ESPN's seeds already include Sunday night's result.
    final = open === 0 && Boolean(last) && Date.now() - last!.scheduledAt.getTime() >= 6 * 3_600_000;
  }
  const ids = seeds.map((seed) => seed.teamId);
  const first = ids.length
    ? await prisma.game.findFirst({ where: { seasonId: season.id, seasonType: "POST", homeTeamId: { in: ids }, awayTeamId: { in: ids } }, orderBy: { scheduledAt: "asc" }, select: { scheduledAt: true } })
    : null;
  const data = { seeds: seeds as unknown as Prisma.InputJsonValue, final, lockAt: first?.scheduledAt ?? null };
  await prisma.playoffField.upsert({ where: { season: season.year }, create: { season: season.year, ...data }, update: data });
  return { processed: seeds.length, final };
}
