import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

const mocks = vi.hoisted(() => ({ flags: vi.fn(), wallet: vi.fn() }));
vi.mock("@sbgg/db", () => ({ prisma: { featureFlag: { findMany: mocks.flags }, connectedWallet: { findFirst: mocks.wallet } }, Prisma: {} }));
vi.mock("@/lib/session", () => ({ getSession: vi.fn() }));
import { requireTradeEligibility } from "@/lib/trading/server";

const secret = Buffer.alloc(32, 7).toString("base64");
const flags = ["markets.read", "wallet.connect", "trading.polymarket.quotes", "trading.polymarket", "trading.dflow.quotes", "trading.dflow"].map((key) => ({ key, enabled: true }));
function request(country = "ES", signed = true) {
  const encoded = Buffer.from(JSON.stringify({ ip: "198.51.100.23", country, region: "", timestamp: Date.now() })).toString("base64url");
  const path = "/api/trading/provider/submit", key = "test-only-idempotency";
  const signature = createHmac("sha256", Buffer.from(secret, "base64")).update(`POST\n${path}\n${key}\n${encoded}`).digest("hex");
  return new Request(`https://superbowl.gg${path}`, { method: "POST", headers: { "idempotency-key": key, "x-trading-geo": encoded, "x-trading-geo-signature": signed ? signature : "forged" } });
}
beforeEach(() => {
  vi.resetAllMocks();
  for (const provider of ["POLYMARKET", "DFLOW"]) {
    vi.stubEnv(`TRADING_${provider}_ROLLOUT`, "PUBLIC");
    vi.stubEnv(`TRADING_${provider}_OWNER_TEST_REFERENCE`, "");
    vi.stubEnv(`TRADING_${provider}_APPROVED_WALLETS`, "");
    vi.stubEnv(`TRADING_${provider}_COUNTRIES`, "ES");
  }
  vi.stubEnv("TRADING_GEO_HMAC_KEY", secret);
  mocks.flags.mockResolvedValue(flags);
  mocks.wallet.mockResolvedValue({ id: "test-wallet-id", address: "test-linked-wallet" });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("Public rollout does not bypass mandatory eligibility", () => {
  it("allows a linked non-pilot wallet only after verified geography and a fresh provider allowance", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ blocked: false, country: "ES", ip: "198.51.100.23" })));
    const result = await requireTradeEligibility(request(), "POLYMARKET", "test-wallet-id", "test-user", true, true);
    expect(result.ordersEnabled).toBe(true);
    expect(mocks.wallet.mock.calls[0]![0].where).toMatchObject({ userId: "test-user", chain: "EVM", verifiedAt: { not: null }, revokedAt: null });
  });
  it.each(["markets.read", "wallet.connect", "trading.polymarket.quotes", "trading.polymarket"])("retains the %s kill switch", async (key) => {
    const fetchStub = vi.fn(); vi.stubGlobal("fetch", fetchStub);
    mocks.flags.mockResolvedValue(flags.map((flag) => ({ ...flag, enabled: flag.key !== key })));
    await expect(requireTradeEligibility(request(), "POLYMARKET", "test-wallet-id", "test-user", true, true)).rejects.toMatchObject({ status: 503 });
    expect(fetchStub).not.toHaveBeenCalled();
  });
  it("requires the verified wallet and age acknowledgement", async () => {
    const fetchStub = vi.fn(); vi.stubGlobal("fetch", fetchStub);
    await expect(requireTradeEligibility(request(), "POLYMARKET", "test-wallet-id", "test-user", false, true)).rejects.toMatchObject({ status: 403 });
    mocks.wallet.mockResolvedValue(null);
    await expect(requireTradeEligibility(request(), "POLYMARKET", "test-wallet-id", "test-user", true, true)).rejects.toMatchObject({ status: 403 });
    expect(fetchStub).not.toHaveBeenCalled();
  });
  it("does not accept forged location or a blocked country, even in global mode", async () => {
    const fetchStub = vi.fn(); vi.stubGlobal("fetch", fetchStub);
    vi.stubEnv("TRADING_POLYMARKET_COUNTRIES", "*");
    await expect(requireTradeEligibility(request("ES", false), "POLYMARKET", "test-wallet-id", "test-user", true, true)).rejects.toMatchObject({ status: 403 });
    for (const country of ["US", "DE", "IR", "CA", "UA"]) await expect(requireTradeEligibility(request(country), "POLYMARKET", "test-wallet-id", "test-user", true, true)).rejects.toMatchObject({ status: 403 });
    expect(fetchStub).not.toHaveBeenCalled();
  });
  it("blocks the observed restricted-server response independently of public rollout permission", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ blocked: true, country: "NL", region: "NH", ip: "198.51.100.23" })));
    await expect(requireTradeEligibility(request(), "POLYMARKET", "test-wallet-id", "test-user", true, true)).rejects.toMatchObject({ status: 403 });
  });
  it.each([false, "true", undefined])("still requires literal, live Proof verification: %j", async (verified) => {
    const fetchStub = vi.fn(async () => Response.json({ verified })); vi.stubGlobal("fetch", fetchStub);
    await expect(requireTradeEligibility(request(), "DFLOW", "test-wallet-id", "test-user", true, true)).rejects.toThrow();
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });
  it("never reuses a prior positive Proof observation when verification is revoked", async () => {
    const fetchStub = vi.fn().mockResolvedValueOnce(Response.json({ verified: true })).mockResolvedValueOnce(Response.json({ verified: false }));
    vi.stubGlobal("fetch", fetchStub);
    expect((await requireTradeEligibility(request(), "DFLOW", "test-wallet-id", "test-user", true, true)).ordersEnabled).toBe(true);
    await expect(requireTradeEligibility(request(), "DFLOW", "test-wallet-id", "test-user", true, true)).rejects.toMatchObject({ status: 403 });
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });
});
