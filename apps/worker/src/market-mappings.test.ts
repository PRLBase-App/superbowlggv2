import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import observed from "./fixtures/polymarket-nfl-20261004.json";
const mocks = vi.hoisted(() => ({ flag: vi.fn(), games: vi.fn(), previous: vi.fn(), upsert: vi.fn(), update: vi.fn(), retire: vi.fn(), lock: vi.fn(), transaction: vi.fn() }));
vi.mock("@sbgg/db", () => ({ prisma: { featureFlag: { findUnique: mocks.flag }, game: { findMany: mocks.games }, externalMarketMapping: { updateMany: mocks.retire }, $transaction: mocks.transaction } }));
import { MARKET_MAPPING_SOURCE, marketDiscoveryFailure, polymarketNflCandidates, syncNflMarketMappings, unambiguousCandidates, type MappingGame } from "./market-mappings";

const now = new Date(observed.accessedAt);
const game: MappingGame = { id: "cmsovqhhf005mpk5vcjy0e53m", scheduledAt: new Date("2026-10-04T13:30:00Z"), status: "LIVE", league: { slug: "NFL" }, homeTeam: { name: "Washington Commanders" }, awayTeam: { name: "Indianapolis Colts" } };
const candidates = (body: unknown = observed.body, games: MappingGame[] = [game]) => polymarketNflCandidates([body], games, "12185", observed.url, now);
const changed = (fn: (body: typeof observed.body) => void) => { const body = structuredClone(observed.body); fn(body); return body; };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.flag.mockResolvedValue({ enabled: true }); mocks.games.mockResolvedValue([game]); mocks.previous.mockResolvedValue(null); mocks.retire.mockResolvedValue({ count: 0 });
  mocks.transaction.mockImplementation(async (fn) => fn({ $executeRaw: mocks.lock, externalMarketMapping: { findUnique: mocks.previous, upsert: mocks.upsert, update: mocks.update } }));
});
afterEach(() => vi.unstubAllGlobals());

describe("Recorded genuine NFL moneyline identity", () => {
  it("binds each observed outcome to one exact owned game with source evidence", () => {
    const rows = candidates(); expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ gameId: game.id, providerEventId: "909431", providerMarketId: "55191072292387454815694753195916103150712742081012585602610134124350197643160", evidence: { source: MARKET_MAPPING_SOURCE, outcome: "Colts", homeTeam: game.homeTeam.name, awayTeam: game.awayTeam.name, kickoff: game.scheduledAt.toISOString(), observedAt: observed.accessedAt } });
    expect(rows[1]!.label).toBe("Colts vs. Commanders · Commanders");
  });
  it("rejects another sport/series, reversed home-away, duplicate games and final games", () => {
    expect(candidates(changed((e) => { e.sport.sport = "nba"; }))).toEqual([]);
    expect(candidates(changed((e) => { e.sport.series = "other"; }))).toEqual([]);
    expect(candidates(changed((e) => { e.teams[0]!.ordering = "home"; e.teams[1]!.ordering = "away"; }))).toEqual([]);
    expect(candidates(observed.body, [game, { ...game, id: "duplicate-game" }])).toEqual([]);
    expect(candidates(observed.body, [{ ...game, status: "FINAL" }])).toEqual([]);
  });
  it("does not infer dates, timezones, city-only names or fuzzy franchises", () => {
    for (const timestamp of ["2026-10-04T13:30:00", "2026-10-05T13:30:00Z", "unknown"]) expect(candidates(changed((e) => { e.startTime = timestamp; }))).toEqual([]);
    expect(candidates(changed((e) => { e.markets[0]!.gameStartTime = "2026-10-04 13:35:00+00"; }))).toEqual([]);
    expect(candidates(changed((e) => { e.teams[0]!.name = "Indianapolis"; }))).toEqual([]);
    expect(candidates(changed((e) => { e.teams[0]!.name = "Indianapolis Colts reserves"; }))).toEqual([]);
  });
  it("rejects spreads, props, inactive books, wrong outcomes and invalid token identities", () => {
    for (const kind of ["spreads", "totals", "player_prop"]) expect(candidates(changed((e) => { e.markets[0]!.sportsMarketType = kind; }))).toEqual([]);
    expect(candidates(changed((e) => { e.markets[0]!.acceptingOrders = false; }))).toEqual([]);
    expect(candidates(changed((e) => { e.markets[0]!.closed = true; }))).toEqual([]);
    expect(candidates(changed((e) => { e.markets[0]!.outcomes = '["Yes","No"]'; }))).toEqual([]);
    expect(candidates(changed((e) => { e.markets[0]!.clobTokenIds = '["123","123"]'; }))).toEqual([]);
    expect(candidates(changed((e) => { e.markets[0]!.clobTokenIds = JSON.stringify([(2n ** 256n).toString(), "123"]); }))).toEqual([]);
  });
  it("deduplicates identical pages but quarantines conflicting identities across pages", () => {
    const rows = candidates(); expect(unambiguousCandidates([...rows, ...rows])).toHaveLength(2);
    expect(unambiguousCandidates([...rows, { ...rows[0]!, gameId: "different-game" }])).toEqual([rows[1]]);
  });
});

describe("Scoped discovery persistence", () => {
  function providerRead(events: unknown = [observed.body]) {
    const fetchStub = vi.fn(async (url: string) => Response.json(url.endsWith("/sports") ? [{ sport: "nfl", series: "12185" }] : events));
    vi.stubGlobal("fetch", fetchStub); return fetchStub;
  }
  it("creates only verified exact mappings, never orders or wallets", async () => {
    const fetchStub = providerRead(); expect(await syncNflMarketMappings(now)).toEqual({ verified: 2, stale: 0 });
    expect(mocks.upsert).toHaveBeenCalledTimes(2);
    expect(mocks.upsert.mock.calls[0]![0].create).toMatchObject({ provider: "POLYMARKET", status: "VERIFIED", evidence: { source: MARKET_MAPPING_SOURCE } });
    expect(fetchStub.mock.calls.every(([url]) => url.startsWith("https://gamma-api.polymarket.com/"))).toBe(true);
  });
  it("retains same-page conflicts when the original token reappears on a later page", async () => {
    const conflicting = changed((event) => { event.markets[0]!.conditionId = `0x${"a".repeat(64)}`; });
    vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json(url.endsWith("/sports") ? [{ sport: "nfl", series: "12185" }] : new URL(url).searchParams.get("offset") === "0" ? [observed.body, conflicting, {}, {}, {}] : [observed.body])));
    expect((await syncNflMarketMappings(now)).verified).toBe(0);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("does not touch manually reviewed, rejected or foreign-game mappings", async () => {
    providerRead(); mocks.previous.mockResolvedValue({ id: "existing", gameId: "different", providerEventId: "909431", status: "REVIEW", evidence: { source: MARKET_MAPPING_SOURCE } });
    expect((await syncNflMarketMappings(now)).verified).toBe(0); expect(mocks.upsert).not.toHaveBeenCalled(); expect(mocks.update).not.toHaveBeenCalled();
    mocks.previous.mockResolvedValue({ id: "manual", status: "VERIFIED", evidence: null }); await syncNflMarketMappings(now); expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("marks a changed managed identity stale without reassigning it", async () => {
    providerRead(); mocks.previous.mockResolvedValue({ id: "changed", gameId: "different", providerEventId: "909431", status: "VERIFIED", evidence: { source: MARKET_MAPPING_SOURCE } });
    await syncNflMarketMappings(now); expect(mocks.upsert).not.toHaveBeenCalled(); expect(mocks.update).toHaveBeenCalledWith({ where: { id: "changed" }, data: { status: "STALE" } });
  });
  it("retires only its managed absent mappings after a complete successful discovery", async () => {
    providerRead([]); mocks.retire.mockResolvedValue({ count: 2 }); expect(await syncNflMarketMappings(now)).toEqual({ verified: 0, stale: 2 });
    expect(mocks.retire.mock.calls[0]![0].where).toMatchObject({ provider: "POLYMARKET", status: "VERIFIED", evidence: { path: ["source"], equals: MARKET_MAPPING_SOURCE }, providerMarketId: { notIn: [] } });
  });
  it("does not expire existing mappings after a provider failure or truncated pagination", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 }))); await expect(syncNflMarketMappings(now)).rejects.toThrow(); expect(mocks.retire).not.toHaveBeenCalled();
    providerRead(Array.from({ length: 5 }, () => ({}))); await syncNflMarketMappings(now); expect(mocks.retire).not.toHaveBeenCalled();
  });
  it("bounds pages and cancels oversized streams without logging upstream bodies", async () => {
    const cancelled = vi.fn();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(12_000_001)); }, cancel: cancelled }))));
    try { await syncNflMarketMappings(now); throw new Error("Expected bounded stream rejection"); }
    catch (error) { expect(marketDiscoveryFailure(error)).toEqual({ reason: "response-size" }); }
    expect(cancelled).toHaveBeenCalledOnce(); expect(mocks.transaction).not.toHaveBeenCalled();
    expect(marketDiscoveryFailure(new Error("secret upstream body must not be logged"))).toEqual({ reason: "operation-unavailable" });
    const fetchStub = providerRead(); await syncNflMarketMappings(now);
    expect(new URL(fetchStub.mock.calls[1]![0]).searchParams.get("limit")).toBe("5");
  });
  it("respects the read flag and makes no provider or DB mutations when disabled", async () => {
    mocks.flag.mockResolvedValue({ enabled: false }); const fetchStub = providerRead(); expect(await syncNflMarketMappings(now)).toEqual({ verified: 0, stale: 0 });
    expect(fetchStub).not.toHaveBeenCalled(); expect(mocks.games).not.toHaveBeenCalled(); expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
