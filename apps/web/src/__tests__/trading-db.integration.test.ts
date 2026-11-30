import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Wallet } from "ethers";
import { prisma } from "@sbgg/db";
import { reserveSubmission, tradingRequest, nflMapping } from "@/lib/trading/server";
import { POST as walletChallenge, PATCH as walletVerify } from "@/app/api/wallets/route";
import { DELETE as unlinkWallet } from "@/app/api/wallets/[id]/route";

const fixtureUser = vi.hoisted(() => "codex_local_trading_integration_user");
vi.mock("@/lib/session", () => ({ getSession: async () => ({ user: { id: fixtureUser } }) }));

const testUrl = process.env.TRADING_TEST_DATABASE_URL;
const enabled = Boolean(testUrl);
let leagueId = "", gameId = "", mappingId = "";

describe.runIf(enabled)("Trading persistence — isolated local PostgreSQL only", () => {
  beforeAll(async () => {
    const url = new URL(testUrl!);
    if (url.hostname !== "127.0.0.1" || url.port !== "54439" || url.pathname !== "/sbgg_trading_test" || process.env.DATABASE_URL !== testUrl) throw new Error("Refusing a non-isolated integration database");
    if (await prisma.league.count() !== 0 || await prisma.user.count() !== 0) throw new Error("Fixture database must be empty; existing data will not be overwritten");
    vi.stubEnv("APP_URL", "https://superbowl.gg");
    vi.stubEnv("NEXT_PUBLIC_REOWN_PROJECT_ID", "synthetic-local-wallet-test-only");
    await prisma.featureFlag.create({ data: { key: "wallet.connect", enabled: true } });
    await prisma.user.create({ data: { id: fixtureUser, email: "codex-trading-fixture@example.invalid", emailVerified: true, status: "ACTIVE" } });
    const league = await prisma.league.create({ data: { slug: "NFL", name: "Synthetic local test league", shortName: "TEST" } }); leagueId = league.id;
    const season = await prisma.season.create({ data: { leagueId, year: 2026, name: "Local test only", startDate: new Date(), endDate: new Date(Date.now() + 86_400_000) } });
    const [home, away] = await Promise.all(["home", "away"].map((side) => prisma.team.create({ data: { leagueId, slug: `codex-fixture-${side}`, name: `Test ${side}`, shortName: side, abbreviation: side.slice(0, 3).toUpperCase() } })));
    const game = await prisma.game.create({ data: { leagueId, seasonId: season.id, homeTeamId: home!.id, awayTeamId: away!.id, week: 1, scheduledAt: new Date(Date.now() + 86_400_000) } }); gameId = game.id;
    const mapping = await prisma.externalMarketMapping.create({ data: { gameId, provider: "POLYMARKET", providerEventId: "synthetic-unit-fixture", providerMarketId: "123", label: "Synthetic fixture — never a provider order", status: "VERIFIED", verifiedAt: new Date() } }); mappingId = mapping.id;
  });

  afterAll(async () => {
    if (leagueId) await prisma.league.delete({ where: { id: leagueId } });
    if (leagueId) await prisma.user.delete({ where: { id: fixtureUser } });
    if (leagueId) await prisma.featureFlag.delete({ where: { key: "wallet.connect" } });
    await prisma.$disconnect();
    vi.unstubAllEnvs();
  });

  async function intent(walletId = randomUUID(), expiresAt = new Date(Date.now() + 60_000)) {
    return prisma.tradeIntent.create({ data: { userId: fixtureUser, gameId, mappingId, provider: "POLYMARKET", idempotencyKey: randomUUID(), status: "QUOTED", maxLoss: 1, expiresAt, quote: { walletId, amountMicros: "1000000" } } });
  }

  it("reserves exactly one submission across 12 concurrent requests", async () => {
    const created = await intent();
    const attempts = await Promise.allSettled(Array.from({ length: 12 }, () => reserveSubmission(created.id, fixtureUser, { synthetic: true }, "fixture-order")));
    expect(attempts.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.externalOrder.count({ where: { intentId: created.id } })).toBe(1);
    expect((await prisma.tradeIntent.findUniqueOrThrow({ where: { id: created.id } })).status).toBe("SUBMITTING");
  });

  it("blocks a different intent while that same wallet has an unknown order", async () => {
    const walletId = randomUUID(), first = await intent(walletId), second = await intent(walletId);
    await reserveSubmission(first.id, fixtureUser, {}, "fixture-unknown-order");
    await prisma.tradeIntent.update({ where: { id: first.id }, data: { status: "UNKNOWN" } });
    await expect(reserveSubmission(second.id, fixtureUser, {}, "fixture-replacement")).rejects.toThrow("existing order");
    expect(await prisma.externalOrder.count({ where: { intentId: second.id } })).toBe(0);
  });

  it("rolls back the claim if durable order creation fails", async () => {
    const created = await intent();
    await expect(reserveSubmission(created.id, fixtureUser, {}, 123 as unknown as string)).rejects.toThrow();
    expect((await prisma.tradeIntent.findUniqueOrThrow({ where: { id: created.id } })).status).toBe("QUOTED");
    expect(await prisma.externalOrder.count({ where: { intentId: created.id } })).toBe(0);
  });

  it("never reserves an expired intent or reuses its idempotency key", async () => {
    const created = await intent(randomUUID(), new Date(Date.now() - 1_000));
    await expect(reserveSubmission(created.id, fixtureUser, {})).rejects.toThrow("expired");
    await expect(prisma.tradeIntent.create({ data: { userId: fixtureUser, gameId, mappingId, provider: "POLYMARKET", idempotencyKey: created.idempotencyKey, maxLoss: 1, expiresAt: new Date(), quote: {} } })).rejects.toMatchObject({ code: "P2002" });
  });

  it("throttles concurrent requests durably across processes", async () => {
    const scope = `test-${randomUUID()}`;
    const requests = Array.from({ length: 12 }, () => new Request("https://superbowl.gg/api/trading/quote", { method: "POST", headers: { origin: "https://superbowl.gg", "content-type": "application/json", "idempotency-key": randomUUID() }, body: "{}" }));
    const results = await Promise.allSettled(requests.map((request) => tradingRequest(request, scope, z.object({}).strict())));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(10);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(2);
    expect(await prisma.tradingRequestAudit.count({ where: { userId: fixtureUser, scope } })).toBe(10);
  });

  it("rejects foreign origins before reserving a request", async () => {
    const scope = `csrf-${randomUUID()}`;
    await expect(tradingRequest(new Request("https://superbowl.gg/api/trading/quote", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json", "idempotency-key": randomUUID() }, body: "{}" }), scope, z.object({}))).rejects.toMatchObject({ status: 403 });
    expect(await prisma.tradingRequestAudit.count({ where: { userId: fixtureUser, scope } })).toBe(0);
  });

  it("links only a signed single-use wallet and idempotently unlinks/wipes local credentials", async () => {
    const wallet = Wallet.createRandom(); // Local crypto fixture, never funded or sent to a provider.
    const request = (path: string, method: string, body: unknown) => new Request(`https://superbowl.gg${path}`, { method, headers: { origin: "https://superbowl.gg", "content-type": "application/json", "idempotency-key": randomUUID() }, body: JSON.stringify(body) });
    const challengeResponse = await walletChallenge(request("/api/wallets", "POST", { chain: "EVM", address: wallet.address, chainId: 137 }));
    expect(challengeResponse.status).toBe(200);
    const challenge = await challengeResponse.json() as { challengeId: string; message: string };
    const body = { challengeId: challenge.challengeId, signature: await wallet.signMessage(challenge.message) };
    const verified = await walletVerify(request("/api/wallets", "PATCH", body));
    expect(verified.status).toBe(200);
    expect((await walletVerify(request("/api/wallets", "PATCH", body))).status).toBe(409);
    const linked = await verified.json() as { id: string };
    await prisma.tradingConnection.create({ data: { userId: fixtureUser, walletId: linked.id, provider: "POLYMARKET", eligibilityStatus: "CONNECTED", encryptedCredentials: "synthetic-local-test-only" } });
    const params = { params: Promise.resolve({ id: linked.id }) };
    expect((await unlinkWallet(request(`/api/wallets/${linked.id}`, "DELETE", {}), params)).status).toBe(200);
    expect((await unlinkWallet(request(`/api/wallets/${linked.id}`, "DELETE", {}), params)).status).toBe(200);
    const connection = await prisma.tradingConnection.findUniqueOrThrow({ where: { walletId_provider: { walletId: linked.id, provider: "POLYMARKET" } } });
    expect(connection.encryptedCredentials).toBeNull();
    expect(connection.revokedAt).not.toBeNull();
    expect(await prisma.tradingRequestAudit.count({ where: { userId: fixtureUser, scope: "wallet.verify" } })).toBe(2);
  });

  it("persists additive mapping evidence and rejects stale or changed schedule identity", async () => {
    const game = await prisma.game.findUniqueOrThrow({ where: { id: gameId }, include: { homeTeam: true, awayTeam: true } });
    const evidence = { source: "polymarket-gamma-nfl-moneyline-v1", gameKickoff: game.scheduledAt.toISOString(), homeTeam: game.homeTeam.name, awayTeam: game.awayTeam.name, observedAt: new Date().toISOString() };
    try {
      await prisma.externalMarketMapping.update({ where: { id: mappingId }, data: { evidence } });
      expect((await nflMapping(mappingId, "POLYMARKET")).evidence).toEqual(evidence);
      await prisma.externalMarketMapping.update({ where: { id: mappingId }, data: { evidence: { ...evidence, observedAt: new Date(Date.now() - 31 * 60_000).toISOString() } } });
      await expect(nflMapping(mappingId, "POLYMARKET")).rejects.toMatchObject({ status: 409 });
      await prisma.externalMarketMapping.update({ where: { id: mappingId }, data: { evidence: { ...evidence, homeTeam: "Changed franchise" } } });
      await expect(nflMapping(mappingId, "POLYMARKET")).rejects.toMatchObject({ status: 409 });
    } finally { await prisma.externalMarketMapping.update({ where: { id: mappingId }, data: { evidence: (await import("@sbgg/db")).Prisma.DbNull } }); }
  });

  it("rejects a formerly verified mapping once its NFL game becomes final", async () => {
    expect((await nflMapping(mappingId, "POLYMARKET")).id).toBe(mappingId);
    await prisma.game.update({ where: { id: gameId }, data: { status: "FINAL" } });
    await expect(nflMapping(mappingId, "POLYMARKET")).rejects.toMatchObject({ status: 404 });
  });
});
