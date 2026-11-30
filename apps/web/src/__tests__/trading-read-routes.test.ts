import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { TradingError } from "@/lib/trading/errors";

const mocks = vi.hoisted(() => ({
  request: vi.fn(), session: vi.fn(), wallet: vi.fn(), connection: vi.fn(), upsert: vi.fn(), orders: vi.fn(), count: vi.fn(),
}));
vi.mock("@sbgg/db", () => ({ prisma: { connectedWallet: { findFirst: mocks.wallet }, tradingConnection: { findUnique: mocks.connection, upsert: mocks.upsert }, externalOrder: { findMany: mocks.orders, count: mocks.count } } }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/trading/server", async () => {
  const { TradingError } = await import("@/lib/trading/errors");
  return { TradingError, tradingRequest: mocks.request, tradeJson: (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } }), tradeError: (error: unknown) => Response.json({ error: error instanceof Error ? error.message : "unavailable" }, { status: error instanceof TradingError ? error.status : 503 }) };
});
import { POST as proof } from "@/app/api/trading/dflow/proof/route";
import { GET as history } from "@/app/api/trading/orders/route";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.request.mockResolvedValue({ userId: "test-user", input: { walletId: "test-wallet-id" } });
  mocks.wallet.mockResolvedValue({ id: "test-wallet-id", address: "test-public-address" });
  mocks.connection.mockResolvedValue(null);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("Protected KYC refresh", () => {
  it("uses the common request guard and exact owned verified Solana wallet", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ verified: true })));
    const response = await proof(new Request("https://superbowl.gg/api/trading/dflow/proof", { method: "POST" }));
    expect(response.status).toBe(200);
    expect(mocks.request.mock.calls[0]![1]).toBe("dflow.proof");
    expect(mocks.wallet.mock.calls[0]![0].where).toMatchObject({ userId: "test-user", chain: "SOLANA", revokedAt: null, verifiedAt: { not: null } });
    expect(mocks.upsert.mock.calls[0]![0].create.eligibilityStatus).toBe("VERIFIED");
  });
  it("does not store verification from malformed provider responses or a rejected request", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ verified: "true" })));
    expect((await proof(new Request("https://superbowl.gg/api/trading/dflow/proof", { method: "POST" }))).status).toBe(503);
    expect(mocks.upsert).not.toHaveBeenCalled();
    mocks.request.mockRejectedValueOnce(new TradingError("Invalid origin", 403));
    expect((await proof(new Request("https://superbowl.gg/api/trading/dflow/proof", { method: "POST" }))).status).toBe(403);
  });
  it("returns a recent settings-only observation without treating a redirect as KYC", async () => {
    const fetchStub = vi.fn(); vi.stubGlobal("fetch", fetchStub);
    mocks.connection.mockResolvedValue({ eligibilityStatus: "UNVERIFIED", updatedAt: new Date(), revokedAt: null });
    const response = await proof(new Request("https://superbowl.gg/api/trading/dflow/proof", { method: "POST" }));
    expect(await response.json()).toMatchObject({ status: "UNVERIFIED", cached: true });
    expect(fetchStub).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("checks live Proof on return or explicit refresh, ignoring the recent display cache", async () => {
    const fetchStub = vi.fn(async () => Response.json({ verified: false })); vi.stubGlobal("fetch", fetchStub);
    mocks.request.mockResolvedValue({ userId: "test-user", input: { walletId: "test-wallet-id", refresh: true } });
    mocks.connection.mockResolvedValue({ eligibilityStatus: "VERIFIED", updatedAt: new Date(), revokedAt: null });
    const response = await proof(new Request("https://superbowl.gg/api/trading/dflow/proof", { method: "POST" }));
    expect(await response.json()).toMatchObject({ status: "UNVERIFIED", cached: false });
    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(mocks.upsert.mock.calls[0]![0].update.eligibilityStatus).toBe("UNVERIFIED");
  });
});

describe("Owned unresolved order history", () => {
  it("includes old unresolved orders before recent history, deduplicating without exposing another user", async () => {
    mocks.session.mockResolvedValue({ user: { id: "test-user" } });
    mocks.orders.mockResolvedValueOnce([{ id: "old-unknown", status: "UNKNOWN" }]).mockResolvedValueOnce([{ id: "recent-final", status: "SETTLED" }, { id: "old-unknown", status: "UNKNOWN" }]);
    mocks.count.mockResolvedValue(1);
    const response = await history();
    expect((await response.json()).orders.map((order: { id: string }) => order.id)).toEqual(["old-unknown", "recent-final"]);
    expect(mocks.orders.mock.calls.every(([query]) => query.where.intent.userId === "test-user")).toBe(true);
    expect(mocks.orders.mock.calls[0]![0]).toMatchObject({ take: 100, orderBy: { submittedAt: "asc" } });
  });
  it("does not query order history for an unauthenticated visitor", async () => {
    mocks.session.mockResolvedValue(null);
    expect((await history()).status).toBe(401);
    expect(mocks.orders).not.toHaveBeenCalled();
  });
});
