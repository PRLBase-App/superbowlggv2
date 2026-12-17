/**
 * Public ESPN college football endpoints (no key). Unofficial: every field is checked, and a failed request
 * returns an empty result so the pages still render.
 */
const BASE = "https://site.api.espn.com/apis/site/v2/sports/football/college-football";
const TIMEOUT_MS = 8_000;

export interface RankedTeam {
  rank: number;
  teamId: string;
  name: string;
  abbreviation: string;
  logo: string | null;
  record: string | null;
}

export interface RankingBoard {
  name: string;
  updated: string | null;
  teams: RankedTeam[];
}

export interface CollegeGame {
  id: string;
  date: string;
  name: string;
  status: string;
  home: { name: string; abbreviation: string; logo: string | null; score: string | null; rank: number | null };
  away: { name: string; abbreviation: string; logo: string | null; score: string | null; rank: number | null };
  broadcast: string | null;
}

type Json = Record<string, unknown>;
const asArray = (value: unknown): Json[] => (Array.isArray(value) ? (value as Json[]) : []);
const asText = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

async function getJson(path: string, revalidate: number): Promise<Json | null> {
  try {
    const response = await fetch(`${BASE}/${path}`, { next: { revalidate }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return null;
    return (await response.json()) as Json;
  } catch {
    return null;
  }
}

/** The selection committee's ranking, falling back to the AP poll when the committee board is not published yet. */
export async function getCommitteeRanking(): Promise<RankingBoard | null> {
  const data = await getJson("rankings", 1800);
  if (!data) return null;
  const boards = asArray(data.rankings);
  const board = boards.find((item) => /playoff committee/i.test(String(item.name))) ?? boards.find((item) => /^ap top 25/i.test(String(item.name))) ?? boards[0];
  if (!board) return null;
  const teams = asArray(board.ranks).flatMap((entry): RankedTeam[] => {
    const team = (entry.team ?? {}) as Json;
    const rank = typeof entry.current === "number" ? entry.current : Number(entry.current);
    const teamId = asText(team.id);
    if (!teamId || !Number.isInteger(rank)) return [];
    return [{
      rank,
      teamId,
      name: asText(team.location) ? `${team.location} ${team.name ?? ""}`.trim() : String(team.name ?? teamId),
      abbreviation: asText(team.abbreviation) ?? "",
      logo: asText(team.logo),
      record: asText(entry.recordSummary),
    }];
  });
  return { name: String(board.name), updated: asText(board.lastUpdated), teams: teams.sort((a, b) => a.rank - b.rank) };
}

/** This week's college football games from the scoreboard (ESPN returns the current week by default). */
export async function getCollegeScoreboard(): Promise<CollegeGame[]> {
  const data = await getJson("scoreboard?groups=80&limit=300", 300);
  if (!data) return [];
  return asArray(data.events).flatMap((event): CollegeGame[] => {
    const competition = asArray(event.competitions)[0];
    if (!competition) return [];
    const competitors = asArray(competition.competitors);
    const side = (homeAway: string) => {
      const entry = competitors.find((item) => item.homeAway === homeAway) ?? {};
      const team = (entry.team ?? {}) as Json;
      const rank = (entry.curatedRank ?? {}) as Json;
      return {
        name: String(team.displayName ?? team.name ?? "TBD"),
        abbreviation: String(team.abbreviation ?? ""),
        logo: asText(team.logo),
        score: asText(entry.score),
        rank: typeof rank.current === "number" && rank.current <= 25 ? rank.current : null,
      };
    };
    const broadcasts = asArray(competition.broadcasts);
    return [{
      id: String(event.id ?? ""),
      date: String(event.date ?? ""),
      name: String(event.shortName ?? event.name ?? ""),
      status: String(((competition.status as Json | undefined)?.type as Json | undefined)?.detail ?? ""),
      home: side("home"),
      away: side("away"),
      broadcast: asText((broadcasts[0]?.names as unknown[] | undefined)?.[0]),
    }];
  });
}
