import { createHash } from "node:crypto";
import {
  alertLocale,
  alertMatches,
  effectiveAlertSettings,
  entitles,
  env,
  formatAlert,
  isUnreachableChat,
  scoreTypeOf,
  telegramCall,
  telegramMessage,
  watchability,
  type AlertKind,
  type AlertPayload,
  type AlertTeamRef,
} from "@sbgg/core";
import { Prisma, prisma } from "@sbgg/db";
import { sendSquaresUpdates } from "./squares";

const MINUTE = 60_000;
export const KICKOFF_LEAD_MINUTES = 15;
/** Scoring plays first seen longer ago than this are history, not news. */
const SCORE_WINDOW_MS = 20 * MINUTE;
/** Undelivered events older than this are dropped instead of arriving late. */
const STALE_EVENT_MS = 2 * 60 * MINUTE;
const CLOSE_GAME_MARGIN = 8;
const ODDS_MOVE_THRESHOLD = 0.15;
/** Telegram allows about 30 messages per second in total; stay below. */
const SEND_GAP_MS = 40;

export interface NewAlertEvent { key: string; types: AlertKind[]; teamIds: string[]; gameId?: string | null; payload: AlertPayload }

const teamSelect = { id: true, name: true, shortName: true, abbreviation: true, slug: true } as const;

/**
 * Stores detected events (idempotent by key). The first run of each detector only records a baseline, so a deploy in
 * the middle of a game day does not send everything that already happened.
 */
export async function recordAlertEvents(prefix: string, events: NewAlertEvent[], now = new Date()): Promise<number> {
  const sentinel = `${prefix}:baseline`;
  const baseline = !(await prisma.alertEvent.findUnique({ where: { key: sentinel }, select: { id: true } }));
  if (baseline) {
    await prisma.alertEvent.createMany({ data: [{ key: sentinel, types: [], teamIds: [], payload: {}, suppressed: true, dispatchedAt: now }], skipDuplicates: true });
  }
  if (!events.length) return 0;
  const result = await prisma.alertEvent.createMany({
    data: events.map((event) => ({
      key: event.key,
      types: event.types,
      teamIds: event.teamIds,
      gameId: event.gameId ?? null,
      payload: event.payload as unknown as Prisma.InputJsonValue,
      suppressed: baseline,
      ...(baseline ? { dispatchedAt: now } : {}),
    })),
    skipDuplicates: true,
  });
  return baseline ? 0 : result.count;
}

// ─── Game alerts (pure parts are exported for tests) ───

export interface ScoringPlay { id: string; sequence: number | null; type: string; description: string | null; homeScore: number | null; awayScore: number | null; quarter: string | null; clock: string | null; createdAt: Date }

/** Turns a game's scoring plays into alerts: who scored, what kind of score and whether the lead changed hands. */
export function scoringAlerts(plays: ScoringPlay[], since: Date): Array<{ play: ScoringPlay; scorer: "home" | "away"; scoreType: ReturnType<typeof scoreTypeOf>; leadChange: boolean }> {
  const ordered = [...plays].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0) || a.createdAt.getTime() - b.createdAt.getTime());
  const out: ReturnType<typeof scoringAlerts> = [];
  let home = 0;
  let away = 0;
  for (const play of ordered) {
    if (play.homeScore === null || play.awayScore === null) continue;
    const homeGain = play.homeScore - home;
    const awayGain = play.awayScore - away;
    const before = Math.sign(home - away);
    const started = home + away > 0;
    if (homeGain > 0 || awayGain > 0) {
      const scorer = homeGain >= awayGain ? "home" : "away";
      const gain = Math.max(homeGain, awayGain);
      const scoreType = scoreTypeOf(play.type.replace(/^SCORE:/, ""));
      const after = Math.sign(play.homeScore - play.awayScore);
      // A separate extra point or two-point try is part of the touchdown alert, not news of its own.
      const conversion = gain <= 2 && scoreType === "other";
      if (!conversion && play.createdAt >= since) out.push({ play, scorer, scoreType, leadChange: started && after !== 0 && after !== before });
    }
    home = play.homeScore;
    away = play.awayScore;
  }
  return out;
}

function clockSeconds(clock: string | null): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock ?? "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Fourth quarter (or overtime), one score apart, five minutes or less to play. */
export function isCloseGame(game: { quarter: number | null; clock: string | null; homeScore: number; awayScore: number }): boolean {
  if (!game.quarter || game.quarter < 4) return false;
  if (Math.abs(game.homeScore - game.awayScore) > CLOSE_GAME_MARGIN) return false;
  if (game.quarter > 4) return true;
  const seconds = clockSeconds(game.clock);
  return seconds !== null && seconds <= 300;
}

export async function detectGameAlerts(now = new Date()): Promise<number> {
  const games = await prisma.game.findMany({
    where: {
      league: { slug: "NFL" },
      OR: [
        { status: "SCHEDULED", scheduledAt: { gt: now, lte: new Date(now.getTime() + KICKOFF_LEAD_MINUTES * MINUTE) } },
        { status: "LIVE" },
        { status: "FINAL", scheduledAt: { gte: new Date(now.getTime() - 12 * 60 * MINUTE) } },
      ],
    },
    select: {
      id: true, status: true, scheduledAt: true, homeScore: true, awayScore: true, quarter: true, clock: true, broadcast: true, homeTeamId: true, awayTeamId: true,
      homeTeam: { select: teamSelect }, awayTeam: { select: teamSelect },
      lineScores: true,
      liveState: { select: { isRedZone: true, possessionTeamId: true, downDistanceText: true, observedAt: true, winProbability: true } },
    },
  });
  if (!games.length) {
    let created = 0;
    for (const prefix of ["kickoff", "score", "close", "redzone", "final"]) created += await recordAlertEvents(prefix, [], now);
    return created;
  }
  const byPrefix: Record<string, NewAlertEvent[]> = { kickoff: [], score: [], close: [], redzone: [], final: [] };
  const active = games.filter((game) => game.status !== "SCHEDULED").map((game) => game.id);
  const plays = active.length
    ? await prisma.gameEvent.findMany({ where: { gameId: { in: active }, type: { startsWith: "SCORE:" } }, select: { id: true, gameId: true, sequence: true, type: true, description: true, homeScore: true, awayScore: true, quarter: true, clock: true, createdAt: true } })
    : [];
  const since = new Date(now.getTime() - SCORE_WINDOW_MS);

  for (const game of games) {
    const home: AlertTeamRef = game.homeTeam;
    const away: AlertTeamRef = game.awayTeam;
    const teamIds = [game.homeTeamId, game.awayTeamId];
    const base = { gameId: game.id, home, away };
    if (game.status === "SCHEDULED") {
      const minutes = Math.max(1, Math.round((game.scheduledAt.getTime() - now.getTime()) / MINUTE));
      byPrefix.kickoff!.push({ key: `kickoff:${game.id}`, types: ["KICKOFF"], teamIds, gameId: game.id, payload: { kind: "kickoff", ...base, broadcast: game.broadcast, minutes } });
      continue;
    }
    for (const alert of scoringAlerts(plays.filter((play) => play.gameId === game.id), since)) {
      const quarter = Number(alert.play.quarter);
      byPrefix.score!.push({
        key: `score:${alert.play.id}`,
        types: alert.leadChange ? ["SCORE", "LEAD_CHANGE"] : ["SCORE"],
        teamIds,
        gameId: game.id,
        payload: {
          kind: "score", ...base, homeScore: alert.play.homeScore!, awayScore: alert.play.awayScore!, scorer: alert.scorer, scoreType: alert.scoreType,
          play: alert.play.description, quarter: Number.isInteger(quarter) && quarter > 0 ? quarter : null, clock: alert.play.clock, leadChange: alert.leadChange,
        },
      });
    }
    if (game.status === "LIVE") {
      if (isCloseGame(game)) {
        byPrefix.close!.push({ key: `close:${game.id}`, types: ["CLOSE_GAME"], teamIds, gameId: game.id, payload: { kind: "close", ...base, homeScore: game.homeScore, awayScore: game.awayScore, quarter: game.quarter!, clock: game.clock } });
      }
      const live = game.liveState;
      if (live?.isRedZone && live.possessionTeamId && teamIds.includes(live.possessionTeamId) && now.getTime() - live.observedAt.getTime() < 3 * MINUTE) {
        byPrefix.redzone!.push({
          key: `redzone:${game.id}:${live.possessionTeamId}:${game.quarter ?? 0}:${game.homeScore}-${game.awayScore}`,
          types: ["RED_ZONE"], teamIds, gameId: game.id,
          payload: { kind: "redzone", ...base, homeScore: game.homeScore, awayScore: game.awayScore, offense: live.possessionTeamId === game.homeTeamId ? "home" : "away", situation: live.downDistanceText },
        });
      }
    }
    if (game.status === "FINAL") {
      byPrefix.final!.push({ key: `final:${game.id}`, types: ["FINAL"], teamIds, gameId: game.id, payload: { kind: "final", ...base, homeScore: game.homeScore, awayScore: game.awayScore, overtime: (game.quarter ?? 0) > 4, watch: watchability({ homeScore: game.homeScore, awayScore: game.awayScore, quarter: game.quarter, lineScores: game.lineScores, winProbability: game.liveState?.winProbability }) } });
    }
  }
  let created = 0;
  for (const [prefix, events] of Object.entries(byPrefix)) created += await recordAlertEvents(prefix, events, now);
  return created;
}

// ─── Season alerts: clinch / elimination and big playoff-odds swings ───

const CLINCHERS = new Set(["x", "y", "z", "*", "e"]);

export function oddsMoved(before: number, after: number): boolean {
  return Math.abs(after - before) >= ODDS_MOVE_THRESHOLD && after > 0 && after < 1;
}

export async function detectSeasonAlerts(now = new Date()): Promise<number> {
  const latest = await prisma.playoffOddsSnapshot.findFirst({ orderBy: [{ season: "desc" }, { week: "desc" }], select: { season: true, week: true } });
  if (!latest) return 0;
  const [rows, teams, previous] = await Promise.all([
    prisma.playoffOddsSnapshot.findMany({ where: { season: latest.season, week: latest.week }, select: { teamId: true, playoff: true, clincher: true, computedAt: true } }),
    prisma.team.findMany({ where: { league: { slug: "NFL" } }, select: teamSelect }),
    prisma.alertEvent.findMany({ where: { key: { startsWith: `odds:${latest.season}:` } }, orderBy: { createdAt: "desc" }, select: { teamIds: true, payload: true } }),
  ]);
  const team = new Map(teams.map((row) => [row.id, row as AlertTeamRef]));
  const reference = new Map<string, number>();
  for (const event of previous) {
    const teamId = event.teamIds[0];
    const after = (event.payload as { after?: unknown } | null)?.after;
    if (teamId && typeof after === "number" && !reference.has(teamId)) reference.set(teamId, after);
  }
  const clinch: NewAlertEvent[] = [];
  const odds: NewAlertEvent[] = [];
  for (const row of rows) {
    const ref = team.get(row.teamId);
    if (!ref) continue;
    if (row.clincher && CLINCHERS.has(row.clincher)) {
      clinch.push({ key: `clinch:${latest.season}:${row.teamId}:${row.clincher}`, types: ["CLINCH"], teamIds: [row.teamId], payload: { kind: "clinch", team: ref, clincher: row.clincher as "x" | "y" | "z" | "*" | "e" } });
    }
    const before = reference.get(row.teamId);
    // A team without a reference gets one now (recorded silently on the first run, sent only when it moved enough later).
    if (before === undefined || oddsMoved(before, row.playoff)) {
      odds.push({ key: `odds:${latest.season}:${row.teamId}:${row.computedAt.getTime()}`, types: ["ODDS_MOVE"], teamIds: [row.teamId], payload: { kind: "odds", team: ref, before: before ?? row.playoff, after: row.playoff } });
    }
  }
  // Odds events without a real move (first reference for a team) are stored as already handled.
  const silent = odds.filter((event) => event.payload.kind === "odds" && event.payload.before === event.payload.after);
  const moves = odds.filter((event) => !silent.includes(event));
  if (silent.length) {
    await prisma.alertEvent.createMany({ data: silent.map((event) => ({ key: event.key, types: event.types, teamIds: event.teamIds, payload: event.payload as unknown as Prisma.InputJsonValue, suppressed: true, dispatchedAt: now })), skipDuplicates: true });
  }
  return (await recordAlertEvents("clinch", clinch, now)) + (await recordAlertEvents("odds", moves, now));
}

// ─── Injury report changes (called by the nflverse sync before it replaces the report) ───

const STATUS_ORDER: Record<string, number> = { OUT: 0, DOUBTFUL: 1, QUESTIONABLE: 2 };

/** Players whose game status is new or different in the latest report, per team. */
export function injuryChanges(before: Array<{ playerId: string; status: string }>, after: Array<{ playerId: string; teamId: string | null; status: string; bodyPart: string | null }>): Map<string, Array<{ playerId: string; status: string; bodyPart: string | null }>> {
  const previous = new Map(before.map((row) => [row.playerId, row.status]));
  const changes = new Map<string, Array<{ playerId: string; status: string; bodyPart: string | null }>>();
  for (const row of after) {
    if (!row.teamId || !(row.status in STATUS_ORDER) || previous.get(row.playerId) === row.status) continue;
    const list = changes.get(row.teamId) ?? [];
    list.push({ playerId: row.playerId, status: row.status, bodyPart: row.bodyPart });
    changes.set(row.teamId, list);
  }
  for (const list of changes.values()) list.sort((a, b) => STATUS_ORDER[a.status]! - STATUS_ORDER[b.status]! || a.playerId.localeCompare(b.playerId));
  return changes;
}

export async function recordInjuryAlerts(week: number, seasonType: string, before: Array<{ playerId: string; status: string }>, after: Array<{ playerId: string; teamId: string | null; status: string; bodyPart: string | null }>, now = new Date()): Promise<number> {
  const changes = injuryChanges(before, after);
  if (!changes.size) return recordAlertEvents("injury", [], now);
  const ids = [...changes.values()].flat().map((change) => change.playerId);
  const [players, teams] = await Promise.all([
    prisma.player.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, position: true } }),
    prisma.team.findMany({ where: { id: { in: [...changes.keys()] } }, select: teamSelect }),
  ]);
  const player = new Map(players.map((row) => [row.id, row]));
  const events: NewAlertEvent[] = teams.flatMap((team) => {
    const list = changes.get(team.id) ?? [];
    if (!list.length) return [];
    const digest = createHash("sha1").update(list.map((change) => `${change.playerId}:${change.status}`).join("|")).digest("hex").slice(0, 16);
    return [{
      key: `injury:${team.id}:${seasonType}${week}:${digest}`,
      types: ["INJURY"] as AlertKind[],
      teamIds: [team.id],
      payload: {
        kind: "injury" as const, team, week,
        changes: list.map((change) => ({ player: player.get(change.playerId)?.name ?? "Unknown player", position: player.get(change.playerId)?.position ?? null, status: change.status, bodyPart: change.bodyPart })),
      },
    }];
  });
  return recordAlertEvents("injury", events, now);
}

// ─── Sending ───

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function dispatchAlerts(now = new Date()): Promise<{ sent: number; failed: number }> {
  const configuration = env();
  const token = configuration.TELEGRAM_BOT_TOKEN;
  if (!token) return { sent: 0, failed: 0 };
  await prisma.alertEvent.updateMany({ where: { dispatchedAt: null, createdAt: { lt: new Date(now.getTime() - STALE_EVENT_MS) } }, data: { dispatchedAt: now } });
  const events = await prisma.alertEvent.findMany({ where: { dispatchedAt: null, suppressed: false }, orderBy: { createdAt: "asc" }, take: 50 });
  const appUrl = new URL(configuration.APP_URL).origin;
  let sent = 0;
  let failed = 0;
  for (const event of events) {
    const profiles = await prisma.alertProfile.findMany({
      where: { chatId: { not: null }, pausedAt: null, teams: { some: { teamId: { in: event.teamIds } } } },
      select: { userId: true, chatId: true, locale: true, types: true, spoilerFree: true, teams: { select: { teamId: true }, orderBy: { createdAt: "asc" } } },
    });
    const userIds = profiles.map((profile) => profile.userId);
    const [memberships, delivered] = userIds.length
      ? await Promise.all([
        prisma.membership.findMany({ where: { userId: { in: userIds }, status: { in: ["ACTIVE", "PAST_DUE", "CANCELED"] } }, select: { userId: true, plan: true, status: true, currentPeriodEnd: true } }),
        prisma.alertDelivery.findMany({ where: { eventId: event.id, userId: { in: userIds } }, select: { userId: true } }),
      ])
      : [[], []];
    const plus = new Set(memberships.filter((membership) => entitles(membership, now)).map((membership) => membership.userId));
    const done = new Set(delivered.map((row) => row.userId));
    for (const profile of profiles) {
      if (done.has(profile.userId) || !profile.chatId) continue;
      const settings = effectiveAlertSettings({ plus: plus.has(profile.userId), types: profile.types, teamIds: profile.teams.map((team) => team.teamId), spoilerFree: profile.spoilerFree });
      if (!alertMatches(event, settings)) continue;
      // Claim first: a crash between claim and send loses one alert instead of sending it twice.
      try {
        await prisma.alertDelivery.create({ data: { eventId: event.id, userId: profile.userId, status: "SENDING" } });
      } catch {
        continue;
      }
      const message = formatAlert(event.payload as unknown as AlertPayload, alertLocale(profile.locale), { spoilerFree: settings.spoilerFree, appUrl });
      const body = telegramMessage(profile.chatId, message.text, { url: message.url, label: message.button });
      let result = await telegramCall(token, "sendMessage", body);
      if (!result.ok && result.error_code === 429) {
        await sleep(Math.min(30, result.parameters?.retry_after ?? 1) * 1_000);
        result = await telegramCall(token, "sendMessage", body);
      }
      if (result.ok) sent += 1;
      else failed += 1;
      await prisma.alertDelivery.update({ where: { eventId_userId: { eventId: event.id, userId: profile.userId } }, data: { status: result.ok ? "SENT" : "FAILED", error: result.ok ? null : (result.description ?? `error ${result.error_code}`).slice(0, 300) } });
      if (!result.ok && isUnreachableChat(result)) {
        await prisma.alertProfile.update({ where: { userId: profile.userId }, data: { pausedAt: now } });
      }
      await sleep(SEND_GAP_MS);
    }
    await prisma.alertEvent.update({ where: { id: event.id }, data: { dispatchedAt: new Date() } });
  }
  return { sent, failed };
}

/** Background loop: every 20 s around live games and kickoffs, every 2 minutes otherwise. */
export function startAlertFeed(): () => void {
  if (!env().TELEGRAM_BOT_TOKEN) {
    console.warn("[alerts] TELEGRAM_BOT_TOKEN is not configured; Telegram alerts are off");
    return () => {};
  }
  let stopped = false;
  let timer: NodeJS.Timeout | null = null;
  let lastSeason = 0;
  const tick = async () => {
    if (stopped) return;
    let busy = false;
    try {
      const now = new Date();
      busy = (await prisma.game.count({ where: { OR: [{ status: "LIVE" }, { status: "SCHEDULED", scheduledAt: { gte: now, lte: new Date(now.getTime() + 30 * MINUTE) } }] } })) > 0;
      await detectGameAlerts(now);
      if (now.getTime() - lastSeason >= 10 * MINUTE) {
        await detectSeasonAlerts(now);
        lastSeason = now.getTime();
      }
      const result = await dispatchAlerts(now);
      if (result.sent || result.failed) console.info("[alerts] sent", result);
      const squares = await sendSquaresUpdates(now);
      if (squares.sent) console.info("[alerts] squares updates", squares);
    } catch (error) {
      console.warn("[alerts] cycle failed", error instanceof Error ? error.message : error);
    } finally {
      if (!stopped) timer = setTimeout(() => void tick(), busy ? 20_000 : 120_000);
    }
  };
  void tick();
  return () => { stopped = true; if (timer) clearTimeout(timer); };
}
