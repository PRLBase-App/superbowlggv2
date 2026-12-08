import { prisma, Prisma } from "@sbgg/db";

/**
 * Live game center data from ESPN's public JSON endpoints (free, unofficial; can change without notice).
 * Scores stay owned by the existing score feed; this module adds situation, plays, win probability,
 * team stats and TV listings. Every failure is non-fatal and the previous state stays visible.
 */
const BASE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const SOURCE = "espn";

type Json = Record<string, unknown>;
const obj = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? value as Json : {});
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const num = (value: unknown): number | null => {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
};

export interface EspnScoreboardEvent {
  eventId: string;
  startsAt: Date;
  state: "pre" | "in" | "post";
  homeName: string;
  awayName: string;
  homeEspnId: string;
  homeScore: number | null;
  awayScore: number | null;
  period: number | null;
  clock: string | null;
  /** Points per period (overtime included), when ESPN lists them. */
  lines: { home: number[]; away: number[] } | null;
  broadcast: string | null;
  situation: {
    down: number | null;
    distance: number | null;
    ballOnHomeYard: number | null;
    possessionEspnId: string | null;
    downDistanceText: string | null;
    possessionText: string | null;
    isRedZone: boolean;
    lastPlayText: string | null;
    homeWinPct: number | null;
  } | null;
}

export function parseScoreboard(payload: unknown): EspnScoreboardEvent[] {
  const events: EspnScoreboardEvent[] = [];
  for (const event of arr(obj(payload).events)) {
    const competition = obj(arr(obj(event).competitions)[0]);
    const competitors = arr(competition.competitors).map(obj);
    const home = competitors.find((c) => c.homeAway === "home");
    const away = competitors.find((c) => c.homeAway === "away");
    const eventId = str(obj(event).id);
    const startsAt = new Date(String(competition.date ?? obj(event).date ?? ""));
    const state = str(obj(obj(competition.status).type).state);
    if (!home || !away || !eventId || Number.isNaN(startsAt.getTime()) || (state !== "pre" && state !== "in" && state !== "post")) continue;
    const names = arr(competition.broadcasts).flatMap((b) => arr(obj(b).names)).map(str).filter(Boolean) as string[];
    const situation = obj(competition.situation);
    const lastPlay = obj(situation.lastPlay);
    const lineScores = (side: Record<string, unknown>) => arr(side.linescores).map(obj)
      .map((row, index) => ({ period: num(row.period) ?? index + 1, points: num(row.value) }))
      .sort((a, b) => a.period - b.period)
      .map((row) => row.points);
    const homeLines = lineScores(home);
    const awayLines = lineScores(away);
    const linesValid = homeLines.length > 0 && homeLines.length === awayLines.length && [...homeLines, ...awayLines].every((points) => points !== null && Number.isInteger(points) && points >= 0);
    events.push({
      eventId,
      startsAt,
      state,
      homeName: str(obj(home.team).displayName) ?? "",
      awayName: str(obj(away.team).displayName) ?? "",
      homeEspnId: str(obj(home.team).id) ?? "",
      homeScore: num(home.score),
      awayScore: num(away.score),
      period: num(obj(competition.status).period),
      clock: str(obj(competition.status).displayClock),
      lines: linesValid ? { home: homeLines as number[], away: awayLines as number[] } : null,
      broadcast: names.length ? [...new Set(names)].join(", ") : str(competition.broadcast),
      situation: Object.keys(situation).length ? {
        down: num(situation.down),
        distance: num(situation.distance),
        // ESPN measures yardLine from the home team's goal line (verified against play text).
        ballOnHomeYard: num(situation.yardLine),
        possessionEspnId: str(situation.possession),
        downDistanceText: str(situation.downDistanceText) ?? str(situation.shortDownDistanceText),
        possessionText: str(situation.possessionText),
        isRedZone: situation.isRedZone === true,
        lastPlayText: str(lastPlay.text),
        homeWinPct: num(obj(lastPlay.probability).homeWinPercentage),
      } : null,
    });
  }
  return events;
}

export interface EspnPlay { id: string; sequence: number | null; period: number | null; clock: string | null; type: string; text: string; homeScore: number | null; awayScore: number | null; scoring: boolean; occurredAt: Date | null }

export interface EspnSummary {
  homeEspnId: string | null;
  plays: EspnPlay[];
  winProbability: Array<{ play: number; homeWinPct: number }>;
  teamStats: { home: Record<string, string>; away: Record<string, string> };
  currentDrive: { team: string | null; description: string | null; result: string | null } | null;
  lastPlay: { ballOnHomeYard: number | null; down: number | null; distance: number | null; possessionEspnId: string | null } | null;
}

const KEY_STATS = new Set(["1st Downs", "Total Yards", "Passing", "Rushing", "Turnovers", "3rd down efficiency", "Possession", "Penalties", "Sacks-Yards Lost", "Comp/Att"]);

export function parseSummary(payload: unknown, maxWinPoints = 80): EspnSummary {
  const root = obj(payload);
  const competitors = arr(obj(arr(obj(root.header).competitions)[0]).competitors).map(obj);
  const homeEspnId = str(obj(competitors.find((c) => c.homeAway === "home")?.team).id);
  const drives = arr(obj(root.drives).previous).map(obj);
  const current = obj(obj(root.drives).current);
  const allDrives = Object.keys(current).length && !drives.some((d) => d.id && d.id === current.id) ? [...drives, current] : drives;
  const plays: EspnPlay[] = [];
  for (const drive of allDrives) {
    for (const play of arr(drive.plays).map(obj)) {
      const id = str(play.id);
      const text = str(play.text);
      if (!id || !text) continue;
      plays.push({
        id, text,
        sequence: num(play.sequenceNumber),
        period: num(obj(play.period).number),
        clock: str(obj(play.clock).displayValue),
        type: str(obj(play.type).text) ?? "Play",
        homeScore: num(play.homeScore),
        awayScore: num(play.awayScore),
        scoring: play.scoringPlay === true,
        occurredAt: str(play.wallclock) ? new Date(String(play.wallclock)) : null,
      });
    }
  }
  const series = arr(root.winprobability).map(obj).map((point) => num(point.homeWinPercentage)).filter((value): value is number => value !== null);
  const step = Math.max(1, Math.ceil(series.length / maxWinPoints));
  const winProbability = series.filter((_, index) => index % step === 0 || index === series.length - 1).map((homeWinPct, index) => ({ play: index * step, homeWinPct: Math.round(homeWinPct * 1000) / 10 }));
  const teamStats = { home: {} as Record<string, string>, away: {} as Record<string, string> };
  for (const team of arr(obj(root.boxscore).teams).map(obj)) {
    const side = team.homeAway === "home" || (!team.homeAway && str(obj(team.team).id) === homeEspnId) ? "home" : "away";
    for (const stat of arr(team.statistics).map(obj)) {
      const label = str(stat.label);
      const value = str(stat.displayValue);
      if (label && value && KEY_STATS.has(label)) teamStats[side][label] = value;
    }
  }
  const lastDrive = allDrives.at(-1);
  const lastRaw = obj(arr(lastDrive?.plays).map(obj).at(-1)?.end);
  return {
    homeEspnId,
    plays,
    winProbability,
    teamStats,
    currentDrive: lastDrive ? { team: str(obj(lastDrive.team).abbreviation), description: str(lastDrive.description), result: str(lastDrive.displayResult) ?? str(lastDrive.result) } : null,
    lastPlay: Object.keys(lastRaw).length ? { ballOnHomeYard: num(lastRaw.yardLine), down: num(lastRaw.down), distance: num(lastRaw.distance), possessionEspnId: str(obj(lastRaw.team).id) } : null,
  };
}

async function getJson(url: string): Promise<unknown> {
  // Node's default client identification is used as-is (no browser impersonation).
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`ESPN HTTP ${response.status}`);
  return response.json();
}

function ymd(date: Date): string {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}

/** Map ESPN events to our games (by team names and kickoff), store event ids, TV listings and live situations. */
export async function syncEspnScoreboard(now = new Date()): Promise<{ processed: number; live: number }> {
  const dates = [-1, 0, 1, 2, 3, 4, 5, 6].map((offset) => ymd(new Date(now.getTime() + offset * 86_400_000)));
  const events: EspnScoreboardEvent[] = [];
  for (const date of dates) {
    try { events.push(...parseScoreboard(await getJson(`${BASE}/scoreboard?dates=${date}`))); }
    catch (error) { console.warn("[espn] scoreboard unavailable for", date, error instanceof Error ? error.message : error); }
  }
  const teams = await prisma.team.findMany({ where: { league: { slug: "NFL" } }, select: { id: true, name: true } });
  const teamId = new Map(teams.map((team) => [team.name.toLowerCase(), team.id]));
  let processed = 0;
  let live = 0;
  for (const event of events) {
    const homeTeamId = teamId.get(event.homeName.toLowerCase());
    const awayTeamId = teamId.get(event.awayName.toLowerCase());
    if (!homeTeamId || !awayTeamId) continue;
    const game = await prisma.game.findFirst({
      where: { homeTeamId, awayTeamId, scheduledAt: { gte: new Date(event.startsAt.getTime() - 36 * 3_600_000), lte: new Date(event.startsAt.getTime() + 36 * 3_600_000) } },
      select: { id: true, espnEventId: true, broadcast: true, status: true, homeScore: true, awayScore: true, quarter: true, clock: true, lineScores: true },
    });
    if (!game) continue;
    // Quarter-by-quarter points (squares pools score from them), also after another feed already marked the game final.
    if ((event.state === "in" || event.state === "post") && event.lines && JSON.stringify(game.lineScores) !== JSON.stringify(event.lines)) {
      await prisma.game.update({ where: { id: game.id }, data: { lineScores: event.lines } });
    }
    // ESPN is usually first to flip games live/final; use it when our score feed lags behind.
    if ((event.state === "in" || event.state === "post") && event.homeScore !== null && event.awayScore !== null && game.status !== "FINAL") {
      const status = event.state === "in" ? "LIVE" : "FINAL";
      if (game.status !== status || game.homeScore !== event.homeScore || game.awayScore !== event.awayScore || game.quarter !== event.period || game.clock !== event.clock) {
        await prisma.game.update({ where: { id: game.id }, data: { status, homeScore: event.homeScore, awayScore: event.awayScore, quarter: event.period, clock: event.state === "in" ? event.clock : null, liveSource: "ESPN public scoreboard", providerUpdatedAt: now } });
      }
    }
    if (game.espnEventId !== event.eventId || (event.broadcast && game.broadcast !== event.broadcast)) {
      await prisma.game.update({ where: { id: game.id }, data: { espnEventId: event.eventId, ...(event.broadcast ? { broadcast: event.broadcast } : {}) } });
    }
    processed += 1;
    if (event.state === "in" && event.situation) {
      live += 1;
      const situation = event.situation;
      const possessionTeamId = situation.possessionEspnId ? (situation.possessionEspnId === event.homeEspnId ? homeTeamId : awayTeamId) : null;
      const data = {
        source: SOURCE, possessionTeamId, down: situation.down, distance: situation.distance, ballOnHomeYard: situation.ballOnHomeYard,
        downDistanceText: situation.downDistanceText, possessionText: situation.possessionText, isRedZone: situation.isRedZone,
        lastPlayText: situation.lastPlayText, homeWinPct: situation.homeWinPct, observedAt: now,
      };
      await prisma.gameLiveState.upsert({ where: { gameId: game.id }, create: { gameId: game.id, ...data }, update: data });
    }
  }
  return { processed, live };
}

/** Plays, win probability and team stats for games that are live (or finished in the last few hours). */
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** ESPN scoreboard dates (US Eastern) that can hold these kickoffs: night games start after midnight UTC. */
export function scoreboardDatesFor(kickoffs: Date[]): string[] {
  const dates = new Set<string>();
  for (const kickoff of kickoffs) for (const offset of [-1, 0]) dates.add(ymd(new Date(kickoff.getTime() + offset * 86_400_000)));
  return [...dates].sort();
}

/**
 * One-off backfill for finished games the live feed never saw: ESPN event ids and quarter line scores from past
 * scoreboards. Scores and status are left alone (they come from the score feed).
 */
export async function backfillEspnFinals(options: { since: Date; pauseMs?: number }): Promise<{ matched: number }> {
  const games = await prisma.game.findMany({
    where: { status: "FINAL", league: { slug: "NFL" }, scheduledAt: { gte: options.since }, OR: [{ espnEventId: null }, { lineScores: { equals: Prisma.AnyNull } }] },
    select: { scheduledAt: true },
  });
  if (!games.length) return { matched: 0 };
  const teams = await prisma.team.findMany({ where: { league: { slug: "NFL" } }, select: { id: true, name: true } });
  const teamId = new Map(teams.map((team) => [team.name.toLowerCase(), team.id]));
  let matched = 0;
  for (const date of scoreboardDatesFor(games.map((game) => game.scheduledAt))) {
    await pause(options.pauseMs ?? 250);
    let events: EspnScoreboardEvent[];
    try { events = parseScoreboard(await getJson(`${BASE}/scoreboard?dates=${date}`)); }
    catch (error) { console.warn("[espn] scoreboard unavailable for", date, error instanceof Error ? error.message : error); continue; }
    for (const event of events) {
      const homeTeamId = teamId.get(event.homeName.toLowerCase());
      const awayTeamId = teamId.get(event.awayName.toLowerCase());
      if (event.state !== "post" || !homeTeamId || !awayTeamId) continue;
      const game = await prisma.game.findFirst({
        where: { status: "FINAL", homeTeamId, awayTeamId, scheduledAt: { gte: new Date(event.startsAt.getTime() - 36 * 3_600_000), lte: new Date(event.startsAt.getTime() + 36 * 3_600_000) } },
        select: { id: true, espnEventId: true, lineScores: true },
      });
      if (!game) continue;
      const data = { ...(game.espnEventId ? {} : { espnEventId: event.eventId }), ...(event.lines && game.lineScores === null ? { lineScores: event.lines } : {}) };
      if (!Object.keys(data).length) continue;
      try {
        await prisma.game.update({ where: { id: game.id }, data });
        matched += 1;
      } catch (error) {
        console.warn("[espn] backfill skipped", game.id, error instanceof Error ? error.message : error);
      }
    }
  }
  return { matched };
}

/** Win probability series of a finished game from ESPN's summary (for ratings; not stored). */
export async function fetchEspnWinProbability(eventId: string, pauseMs = 250): Promise<EspnSummary["winProbability"] | null> {
  await pause(pauseMs);
  try {
    return parseSummary(await getJson(`${BASE}/summary?event=${encodeURIComponent(eventId)}`)).winProbability;
  } catch (error) {
    console.warn("[espn] summary unavailable for", eventId, error instanceof Error ? error.message : error);
    return null;
  }
}

export async function syncEspnGameDetails(now = new Date()): Promise<{ processed: number }> {
  const games = await prisma.game.findMany({
    where: { espnEventId: { not: null }, OR: [{ status: "LIVE" }, { status: "FINAL", scheduledAt: { gte: new Date(now.getTime() - 8 * 3_600_000) } }] },
    select: { id: true, espnEventId: true, homeTeamId: true, awayTeamId: true, status: true, liveState: { select: { observedAt: true } } },
    take: 16,
  });
  let processed = 0;
  for (const game of games) {
    // Finished games are refreshed a few times for final stats, then left alone.
    if (game.status === "FINAL" && game.liveState && now.getTime() - game.liveState.observedAt.getTime() < 30 * 60_000) continue;
    try {
      const summary = parseSummary(await getJson(`${BASE}/summary?event=${game.espnEventId}`));
      for (const play of summary.plays) {
        const data = {
          gameId: game.id, sequence: play.sequence, quarter: play.period ? String(play.period) : null, clock: play.clock,
          type: play.scoring ? `SCORE:${play.type}` : play.type, description: play.text, homeScore: play.homeScore, awayScore: play.awayScore,
          occurredAt: play.occurredAt, providerUpdatedAt: now,
        };
        await prisma.gameEvent.upsert({
          where: { provider_providerEventKey: { provider: SOURCE, providerEventKey: `${game.espnEventId}:${play.id}` } },
          create: { provider: SOURCE, providerEventKey: `${game.espnEventId}:${play.id}`, ...data },
          update: { description: data.description, homeScore: data.homeScore, awayScore: data.awayScore, clock: data.clock, quarter: data.quarter },
        });
      }
      const last = summary.lastPlay;
      const live = game.status === "LIVE" && last && last.ballOnHomeYard !== null;
      const state = {
        source: SOURCE,
        winProbability: summary.winProbability as unknown as Prisma.InputJsonValue,
        teamStats: summary.teamStats as unknown as Prisma.InputJsonValue,
        currentDrive: (summary.currentDrive ?? Prisma.JsonNull) as Prisma.InputJsonValue | typeof Prisma.JsonNull,
        homeWinPct: summary.winProbability.at(-1)?.homeWinPct != null ? summary.winProbability.at(-1)!.homeWinPct / 100 : undefined,
        ...(live && last ? {
          ballOnHomeYard: last.ballOnHomeYard,
          down: last.down,
          distance: last.distance,
          possessionTeamId: last.possessionEspnId ? (last.possessionEspnId === summary.homeEspnId ? game.homeTeamId : game.awayTeamId) : null,
        } : {}),
        lastPlayText: summary.plays.at(-1)?.text ?? null,
        observedAt: now,
      };
      await prisma.gameLiveState.upsert({ where: { gameId: game.id }, create: { gameId: game.id, ...state }, update: state });
      processed += 1;
    } catch (error) {
      console.warn("[espn] summary unavailable for", game.espnEventId, error instanceof Error ? error.message : error);
    }
  }
  return { processed };
}

/** Background loop: scoreboard every minute around game windows (every 10 minutes otherwise), details every 20 s while live. */
export function startEspnLiveFeed(): () => void {
  let stopped = false;
  let lastScoreboard = 0;
  let timer: NodeJS.Timeout | null = null;
  const tick = async () => {
    if (stopped) return;
    const now = Date.now();
    let liveCount = 0;
    try {
      liveCount = await prisma.game.count({ where: { status: "LIVE" } });
      const soon = await prisma.game.count({ where: { status: "SCHEDULED", scheduledAt: { gte: new Date(now - 3_600_000), lte: new Date(now + 2 * 3_600_000) } } });
      const scoreboardEvery = liveCount || soon ? 60_000 : 10 * 60_000;
      if (now - lastScoreboard >= scoreboardEvery) {
        const result = await syncEspnScoreboard(new Date(now));
        lastScoreboard = now;
        if (result.live) console.info("[espn] scoreboard", result);
      }
      // While games are live refresh details every cycle; otherwise only right after a scoreboard pass (finals).
      if (liveCount || now - lastScoreboard < 5_000) await syncEspnGameDetails(new Date(now));
    } catch (error) {
      console.warn("[espn] live feed cycle failed", error instanceof Error ? error.message : error);
    } finally {
      if (!stopped) timer = setTimeout(() => void tick(), liveCount ? 20_000 : 60_000);
    }
  };
  void tick();
  return () => { stopped = true; if (timer) clearTimeout(timer); };
}
