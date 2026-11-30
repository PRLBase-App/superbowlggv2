import { Prisma, prisma } from "@sbgg/db";

export const MARKET_MAPPING_SOURCE = "polymarket-gamma-nfl-moneyline-v1";
const SPORTS_URL = "https://gamma-api.polymarket.com/sports";
const WINDOW_BEFORE = 8 * 60 * 60_000, WINDOW_AFTER = 7 * 24 * 60 * 60_000;
const PAGE_SIZE = 5, MAX_PAGES = 20, RESPONSE_LIMIT = 12_000_000;

class MetadataReadError extends Error {
  constructor(public readonly reason: "http" | "response-size" | "series" | "event-shape", public readonly status?: number) { super("NFL market metadata unavailable"); }
}
export function marketDiscoveryFailure(error: unknown) {
  return error instanceof MetadataReadError ? { reason: error.reason, ...(error.status ? { status: error.status } : {}) } : { reason: "operation-unavailable" };
}

export type MappingGame = {
  id: string; scheduledAt: Date; status: string;
  league: { slug: string }; homeTeam: { name: string }; awayTeam: { name: string };
};
export type MappingCandidate = {
  gameId: string; providerEventId: string; providerMarketId: string; label: string; url: string;
  evidence: { source: string; seriesId: string; marketId: string; conditionId: string; outcome: string;
    homeTeam: string; awayTeam: string; kickoff: string; gameKickoff: string; observedAt: string; eventsUrl: string; sportsUrl: string };
};
function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function normalized(value: string) { return value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, ""); }
function time(value: unknown): number | null {
  // Require a timezone. Gamma's market timestamps use both ISO Z and "...+00".
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}(?::?\d{2})?)$/.test(value)) return null;
  const parsed = Date.parse(value.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
  return Number.isFinite(parsed) ? parsed : null;
}
function strings(value: unknown): string[] | null {
  try { const parsed = typeof value === "string" ? JSON.parse(value) : value; return Array.isArray(parsed) && parsed.every((v) => typeof v === "string") ? parsed : null; }
  catch { return null; }
}

/** Exact observed franchise identities, home/away ordering, kickoff and outcome IDs; no fuzzy title mapping. */
function observedNflCandidates(raw: unknown, games: MappingGame[], seriesId: string, eventsUrl: string, observedAt: Date): MappingCandidate[] {
  if (!Array.isArray(raw) || !/^\d+$/.test(seriesId)) return [];
  const candidates: MappingCandidate[] = [];
  for (const value of raw) {
    const event = object(value), sport = object(event?.sport);
    if (!event || sport?.sport !== "nfl" || sport.series !== seriesId || event.active !== true || event.closed !== false || event.ended === true || event.archived === true) continue;
    if (typeof event.id !== "string" || !/^\d{1,30}$/.test(event.id) || typeof event.slug !== "string" || !/^[a-z0-9][a-z0-9-]{0,160}$/.test(event.slug)) continue;
    if (!Array.isArray(event.series) || !event.series.some((s) => object(s)?.id === seriesId) || !Array.isArray(event.teams) || event.teams.length !== 2) continue;
    const teams = event.teams.map(object);
    if (teams.some((t) => !t || t.league !== "nfl" || typeof t.name !== "string" || !t.name)) continue;
    const home = teams.filter((t) => t?.ordering === "home"), away = teams.filter((t) => t?.ordering === "away");
    if (home.length !== 1 || away.length !== 1) continue;
    const homeName = home[0]!.name as string, awayName = away[0]!.name as string;
    if (normalized(homeName) === normalized(awayName)) continue;
    const kickoff = time(event.startTime);
    if (kickoff == null || kickoff < observedAt.getTime() - WINDOW_BEFORE || kickoff > observedAt.getTime() + WINDOW_AFTER) continue;
    const matches = games.filter((g) => g.league.slug === "NFL" && ["SCHEDULED", "LIVE"].includes(g.status) && Math.abs(g.scheduledAt.getTime() - kickoff) <= 60_000 && normalized(g.homeTeam.name) === normalized(homeName) && normalized(g.awayTeam.name) === normalized(awayName));
    if (matches.length !== 1 || !Array.isArray(event.markets)) continue;
    const game = matches[0]!;
    const aliases = teams.map((t) => [t!.name, t!.alias].filter((v): v is string => typeof v === "string" && Boolean(v)).map(normalized));
    for (const input of event.markets) {
      const market = object(input);
      if (!market || market.sportsMarketType !== "moneyline" || market.active !== true || market.closed !== false || market.acceptingOrders !== true || market.enableOrderBook !== true || market.archived === true) continue;
      const marketKickoff = time(market.gameStartTime);
      if (marketKickoff == null || Math.abs(marketKickoff - kickoff) > 60_000 || typeof market.id !== "string" || !/^\d{1,30}$/.test(market.id) || typeof market.question !== "string" || !market.question || market.question.length > 250 || typeof market.conditionId !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(market.conditionId)) continue;
      const outcomes = strings(market.outcomes), tokens = strings(market.clobTokenIds);
      if (!outcomes || outcomes.length !== 2 || !tokens || tokens.length !== 2 || new Set(tokens).size !== 2 || tokens.some((id) => !/^[1-9]\d{0,77}$/.test(id) || BigInt(id) >= 2n ** 256n)) continue;
      const matchedTeams = outcomes.map((outcome) => aliases.flatMap((values, index) => values.includes(normalized(outcome)) ? [index] : []));
      if (matchedTeams.some((indices) => indices.length !== 1) || matchedTeams[0]![0] === matchedTeams[1]![0]) continue;
      for (let index = 0; index < 2; index++) candidates.push({
        gameId: game.id, providerEventId: event.id, providerMarketId: tokens[index]!, label: `${market.question} · ${outcomes[index]}`, url: `https://polymarket.com/event/${event.slug}`,
        evidence: { source: MARKET_MAPPING_SOURCE, seriesId, marketId: market.id, conditionId: market.conditionId, outcome: outcomes[index]!, homeTeam: homeName, awayTeam: awayName,
          kickoff: new Date(kickoff).toISOString(), gameKickoff: game.scheduledAt.toISOString(), observedAt: observedAt.toISOString(), eventsUrl, sportsUrl: SPORTS_URL },
      });
    }
  }
  return candidates;
}

export function polymarketNflCandidates(raw: unknown, games: MappingGame[], seriesId: string, eventsUrl: string, observedAt: Date): MappingCandidate[] {
  return unambiguousCandidates(observedNflCandidates(raw, games, seriesId, eventsUrl, observedAt));
}

/** Also apply across pages; repeated token IDs must never pick the first conflicting game. */
export function unambiguousCandidates(candidates: MappingCandidate[]): MappingCandidate[] {
  const groups = new Map<string, MappingCandidate[]>();
  for (const candidate of candidates) groups.set(candidate.providerMarketId, [...(groups.get(candidate.providerMarketId) ?? []), candidate]);
  return [...groups.values()].flatMap((rows) => rows.every((r) => r.gameId === rows[0]!.gameId && r.providerEventId === rows[0]!.providerEventId && r.url === rows[0]!.url && r.evidence.outcome === rows[0]!.evidence.outcome && r.evidence.conditionId === rows[0]!.evidence.conditionId && r.evidence.marketId === rows[0]!.evidence.marketId && r.evidence.kickoff === rows[0]!.evidence.kickoff) ? [rows[0]!] : []);
}

async function publicJson(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new MetadataReadError("http", response.status);
  if (Number(response.headers.get("content-length") ?? 0) > RESPONSE_LIMIT) { await response.body?.cancel(); throw new MetadataReadError("response-size"); }
  const reader = response.body?.getReader();
  if (!reader) throw new MetadataReadError("event-shape");
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const { value, done } = await reader.read(); if (done) break;
    size += value.length;
    if (size > RESPONSE_LIMIT) { await reader.cancel(); throw new MetadataReadError("response-size"); }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

/** Production read smoke can exercise the identical bounded discovery with no DB writes. */
export async function previewNflMarketMappings(games: MappingGame[], now = new Date()) {
  const scheduledAt = { gte: new Date(now.getTime() - WINDOW_BEFORE), lte: new Date(now.getTime() + WINDOW_AFTER) };
  const sports = await publicJson(SPORTS_URL);
  const nfl = Array.isArray(sports) ? sports.map(object).filter((s) => s?.sport === "nfl" && typeof s.series === "string" && /^\d+$/.test(s.series)) : [];
  if (nfl.length !== 1) throw new MetadataReadError("series");
  const seriesId = nfl[0]!.series as string;
  const candidates: MappingCandidate[] = [];
  let complete = false;
  // Bounded provider discovery; never retire mappings based on a truncated or failed read.
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL("https://gamma-api.polymarket.com/events");
    url.search = new URLSearchParams({ series_id: seriesId, tag_id: "100639", active: "true", closed: "false", limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE), end_date_min: scheduledAt.gte.toISOString(), end_date_max: new Date(scheduledAt.lte.getTime() + 24 * 60 * 60_000).toISOString() }).toString();
    const raw = await publicJson(url.toString());
    if (!Array.isArray(raw) || raw.length > PAGE_SIZE) throw new MetadataReadError("event-shape");
    // Quarantine only after collecting every page: an earlier conflict must not
    // disappear and accidentally make a repeated token on a later page safe.
    candidates.push(...observedNflCandidates(raw, games, seriesId, url.toString(), now));
    if (raw.length < PAGE_SIZE) { complete = true; break; }
  }
  return { candidates: unambiguousCandidates(candidates), complete };
}

export async function syncNflMarketMappings(now = new Date()): Promise<{ verified: number; stale: number }> {
  if (!(await prisma.featureFlag.findUnique({ where: { key: "markets.read" }, select: { enabled: true } }))?.enabled) return { verified: 0, stale: 0 };
  const scheduledAt = { gte: new Date(now.getTime() - WINDOW_BEFORE), lte: new Date(now.getTime() + WINDOW_AFTER) };
  const games = await prisma.game.findMany({ where: { league: { slug: "NFL" }, season: { isCurrent: true }, status: { in: ["SCHEDULED", "LIVE"] }, scheduledAt }, include: { league: { select: { slug: true } }, homeTeam: { select: { name: true } }, awayTeam: { select: { name: true } } }, take: 100 });
  const { candidates, complete } = await previewNflMarketMappings(games, now);
  const seen = new Set<string>();
  let verified = 0;
  for (const candidate of candidates) {
    if (seen.has(candidate.providerMarketId)) continue;
    seen.add(candidate.providerMarketId);
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`external-market:POLYMARKET:${candidate.providerMarketId}`}))`;
      const where = { provider_providerMarketId: { provider: "POLYMARKET", providerMarketId: candidate.providerMarketId } };
      const previous = await tx.externalMarketMapping.findUnique({ where });
      if (previous && (object(previous.evidence)?.source !== MARKET_MAPPING_SOURCE || !["VERIFIED", "STALE"].includes(previous.status))) return;
      if (previous && (previous.gameId !== candidate.gameId || previous.providerEventId !== candidate.providerEventId || object(previous.evidence)?.conditionId !== candidate.evidence.conditionId)) {
        await tx.externalMarketMapping.update({ where: { id: previous.id }, data: { status: "STALE" } });
        return;
      }
      const data = { gameId: candidate.gameId, providerEventId: candidate.providerEventId, label: candidate.label, url: candidate.url, status: "VERIFIED", verifiedAt: now, evidence: candidate.evidence as Prisma.InputJsonValue };
      await tx.externalMarketMapping.upsert({ where, create: { ...data, provider: "POLYMARKET", providerMarketId: candidate.providerMarketId }, update: data });
      verified++;
    });
  }
  const retired = complete ? await prisma.externalMarketMapping.updateMany({ where: { provider: "POLYMARKET", status: "VERIFIED", evidence: { path: ["source"], equals: MARKET_MAPPING_SOURCE }, game: { scheduledAt }, providerMarketId: { notIn: [...seen] } }, data: { status: "STALE" } }) : { count: 0 };
  return { verified, stale: retired.count };
}
