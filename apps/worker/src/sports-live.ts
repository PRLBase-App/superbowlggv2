import { prisma } from "@sbgg/db";

const SOURCE = "polymarket-sports";
const SOCKET_URL = "wss://sports-api.polymarket.com/ws";

export type SportsScore = {
  providerId: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  status: "LIVE" | "FINAL";
  quarter: number | null;
  clock: string | null;
  providerUpdatedAt: Date | null;
};

export function parseSportsScore(payload: unknown): SportsScore | null {
  if (!payload || typeof payload !== "object") return null;
  const row = payload as Record<string, unknown>;
  if (String(row.leagueAbbreviation ?? "").toLowerCase() !== "nfl") return null;
  const providerId = String(row.gameId ?? "");
  const scores = typeof row.score === "string" ? /^(\d{1,3})-(\d{1,3})$/.exec(row.score.trim()) : null;
  if (!/^\d+$/.test(providerId) || !scores || typeof row.homeTeam !== "string" || typeof row.awayTeam !== "string") return null;
  // Sports scores arrive in away-home order (e.g. PHI at CHI: "7-27").
  const awayScore = Number(scores[1]);
  const homeScore = Number(scores[2]);
  if (homeScore > 150 || awayScore > 150) return null;
  const ended = row.ended === true || row.status === "finished" || row.status === "final";
  if (!ended && row.live !== true) return null;
  const rawPeriod = typeof row.period === "string" ? row.period.trim() : "";
  const quarterMatch = /^(?:Q([1-4])|([1-4])Q|([1-4]))$/i.exec(rawPeriod);
  const rawUpdate = typeof row.last_update === "string" ? new Date(row.last_update) : null;
  return {
    providerId,
    homeTeam: row.homeTeam,
    awayTeam: row.awayTeam,
    homeScore,
    awayScore,
    status: ended ? "FINAL" : "LIVE",
    quarter: quarterMatch ? Number(quarterMatch[1] ?? quarterMatch[2] ?? quarterMatch[3]) : null,
    clock: typeof row.elapsed === "string" && /^\d{1,2}:\d{2}$/.test(row.elapsed) ? row.elapsed : null,
    providerUpdatedAt: rawUpdate && !Number.isNaN(rawUpdate.getTime()) ? rawUpdate : null,
  };
}

function normalized(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
}

export function matchesTeamName(feedName: string, team: { name: string; shortName: string; abbreviation: string; city: string | null }): boolean {
  const candidate = normalized(feedName);
  return Boolean(candidate) && [team.name, team.shortName, team.abbreviation, team.city]
    .some((value) => value != null && normalized(value) === candidate);
}

async function resolveGame(score: SportsScore, observedAt: Date) {
  const mapped = await prisma.providerEntityMapping.findUnique({
    where: { provider_entityType_providerId: { provider: SOURCE, entityType: "GAME", providerId: score.providerId } },
    select: { entityId: true },
  });
  if (mapped) return prisma.game.findUnique({ where: { id: mapped.entityId } });
  const games = await prisma.game.findMany({
    where: {
      league: { slug: "NFL" },
      status: { in: ["SCHEDULED", "LIVE"] },
      scheduledAt: { gte: new Date(observedAt.getTime() - 10 * 60 * 60_000), lte: new Date(observedAt.getTime() + 2 * 60 * 60_000) },
    },
    include: { homeTeam: true, awayTeam: true },
  });
  const exact = games.filter((game) => matchesTeamName(score.homeTeam, game.homeTeam)
    && matchesTeamName(score.awayTeam, game.awayTeam));
  if (exact.length !== 1) return null;
  await prisma.providerEntityMapping.upsert({
    where: { provider_entityType_providerId: { provider: SOURCE, entityType: "GAME", providerId: score.providerId } },
    create: { provider: SOURCE, entityType: "GAME", providerId: score.providerId, entityId: exact[0]!.id, gameId: exact[0]!.id },
    update: { entityId: exact[0]!.id, gameId: exact[0]!.id },
  });
  return exact[0];
}

export async function ingestSportsScore(score: SportsScore, observedAt = new Date()): Promise<boolean> {
  const game = await resolveGame(score, observedAt);
  if (!game || game.status === "FINAL" || game.status === "CANCELLED") return false;
  const providerUpdatedAt = score.providerUpdatedAt ?? observedAt;
  if (providerUpdatedAt.getTime() > observedAt.getTime() + 60_000) return false;
  if (game.liveSource === SOURCE && game.providerUpdatedAt && providerUpdatedAt < game.providerUpdatedAt) return false;
  const changed = game.homeScore !== score.homeScore || game.awayScore !== score.awayScore;
  await prisma.game.update({
    where: { id: game.id },
    data: {
      homeScore: score.homeScore,
      awayScore: score.awayScore,
      status: score.status,
      quarter: score.quarter,
      clock: score.clock,
      providerUpdatedAt,
      liveSource: SOURCE,
      ...(score.status === "FINAL" ? { finalObservedAt: observedAt } : {}),
    },
  });
  if (changed) {
    const providerEventKey = `${score.providerId}:score:${score.awayScore}-${score.homeScore}`;
    const previous = await prisma.gameEvent.findUnique({
      where: { provider_providerEventKey: { provider: SOURCE, providerEventKey } },
      select: { id: true },
    });
    await prisma.gameEvent.upsert({
      where: { provider_providerEventKey: { provider: SOURCE, providerEventKey } },
      create: {
        gameId: game.id, provider: SOURCE, providerEventKey, type: "SCORE_UPDATE",
        quarter: score.quarter?.toString() ?? null, clock: score.clock,
        awayScore: score.awayScore, homeScore: score.homeScore,
        observedAt, providerUpdatedAt,
      },
      update: {
        quarter: score.quarter?.toString() ?? null, clock: score.clock,
        observedAt, providerUpdatedAt, correctedAt: observedAt,
        revision: { increment: 1 },
      },
    });
    if (previous) console.info(`[sports-live] score correction ${score.providerId}`);
  }
  return true;
}

export function startSportsScoreFeed(): () => void {
  let stopped = false;
  let socket: WebSocket | null = null;
  let reconnect: NodeJS.Timeout | null = null;
  let watchdog: NodeJS.Timeout | null = null;
  let attempts = 0;
  let lastMessageAt = 0;
  const schedule = (delay: number) => {
    if (!stopped) reconnect = setTimeout(() => { void connect(); }, delay);
  };
  const connect = async () => {
    if (stopped) return;
    const flag = await prisma.featureFlag.findUnique({ where: { key: "live.score" }, select: { enabled: true } }).catch(() => null);
    if (!flag?.enabled) return schedule(60_000);
    try {
      socket = new WebSocket(SOCKET_URL);
      socket.onopen = () => {
        attempts = 0;
        lastMessageAt = Date.now();
        console.info("[sports-live] connected");
        if (watchdog) clearInterval(watchdog);
        watchdog = setInterval(() => {
          if (Date.now() - lastMessageAt > 30_000) {
            console.warn("[sports-live] heartbeat stale; reconnecting");
            socket?.close();
          }
        }, 15_000);
      };
      socket.onmessage = (event) => {
        lastMessageAt = Date.now();
        const raw = String(event.data);
        if (raw.toLowerCase() === "ping") { socket?.send("pong"); return; }
        try {
          const score = parseSportsScore(JSON.parse(raw));
          if (score) void ingestSportsScore(score).catch((error) => console.error("[sports-live] ingest failed", error));
        } catch { /* non-JSON control message */ }
      };
      socket.onerror = () => console.warn("[sports-live] socket error");
      socket.onclose = () => {
        if (watchdog) clearInterval(watchdog);
        watchdog = null;
        socket = null;
        attempts++;
        console.warn(`[sports-live] disconnected; reconnect attempt ${attempts}`);
        schedule(Math.min(60_000, 1_000 * 2 ** Math.min(attempts, 6)) + Math.floor(Math.random() * 1_000));
      };
    } catch (error) {
      attempts++;
      console.error("[sports-live] connection failed", error);
      schedule(Math.min(60_000, 1_000 * 2 ** Math.min(attempts, 6)));
    }
  };
  void connect();
  return () => {
    stopped = true;
    if (reconnect) clearTimeout(reconnect);
    if (watchdog) clearInterval(watchdog);
    socket?.close();
  };
}
