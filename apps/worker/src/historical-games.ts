import { prisma } from "@sbgg/db";

/** nflverse results since 1999 (free, open data) for head-to-head matchup pages. */
export const NFLVERSE_GAMES_CSV = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv";

/** Relocated franchises map to today's team codes. */
const FRANCHISE: Record<string, string> = { OAK: "LV", SD: "LAC", STL: "LAR", LA: "LAR" };

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { field += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field); field = "";
      if (row.length > 1 || row[0]) rows.push(row);
      row = [];
    } else field += char;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

export interface HistoricalRow { id: string; season: number; gameType: string; week: number; gameday: Date; away: string; home: string; awayScore: number | null; homeScore: number | null; overtime: boolean }

export function parseGamesCsv(text: string): HistoricalRow[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  const col = (name: string) => header.indexOf(name);
  const index = { id: col("game_id"), season: col("season"), type: col("game_type"), week: col("week"), day: col("gameday"), away: col("away_team"), awayScore: col("away_score"), home: col("home_team"), homeScore: col("home_score"), overtime: col("overtime") };
  if (Object.values(index).some((value) => value < 0)) throw new Error("Unexpected nflverse games.csv header");
  const score = (value: string | undefined) => (value === undefined || value === "" || value === "NA" ? null : Number(value));
  return rows.flatMap((row) => {
    const gameday = new Date(`${row[index.day]}T12:00:00Z`);
    const season = Number(row[index.season]);
    if (!row[index.id] || Number.isNaN(gameday.getTime()) || !Number.isInteger(season)) return [];
    const away = row[index.away]!;
    const home = row[index.home]!;
    return [{
      id: row[index.id]!, season, gameType: row[index.type] ?? "REG", week: Number(row[index.week]) || 0, gameday,
      away: FRANCHISE[away] ?? away, home: FRANCHISE[home] ?? home,
      awayScore: score(row[index.awayScore]), homeScore: score(row[index.homeScore]), overtime: row[index.overtime] === "1",
    }];
  });
}

export async function syncHistoricalGames(): Promise<{ processed: number }> {
  const response = await fetch(NFLVERSE_GAMES_CSV, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`nflverse games.csv HTTP ${response.status}`);
  const rows = parseGamesCsv(await response.text());
  const teams = await prisma.team.findMany({ where: { league: { slug: "NFL" } }, select: { id: true, abbreviation: true } });
  const teamId = new Map(teams.map((team) => [team.abbreviation, team.id]));
  let processed = 0;
  // Only completed games are stored; upcoming fixtures come from the live schedule.
  for (const row of rows.filter((candidate) => candidate.awayScore !== null && candidate.homeScore !== null)) {
    const awayTeamId = teamId.get(row.away);
    const homeTeamId = teamId.get(row.home);
    if (!awayTeamId || !homeTeamId) continue;
    const data = { season: row.season, gameType: row.gameType, week: row.week, gameday: row.gameday, awayTeamId, homeTeamId, awayScore: row.awayScore, homeScore: row.homeScore, overtime: row.overtime };
    await prisma.historicalGame.upsert({ where: { id: row.id }, create: { id: row.id, ...data }, update: data });
    processed += 1;
  }
  return { processed };
}
