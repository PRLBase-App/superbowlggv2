import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Synthetic provider failures and permission states; no trading request is sent.
const mocks = vi.hoisted(() => ({ flags: vi.fn() }));
vi.mock("@sbgg/db", () => ({ prisma: { featureFlag: { findMany: mocks.flags } }, Prisma: {} }));
vi.mock("@/lib/trading/server", () => ({
  tradeJson: (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } }),
  tradeError: () => Response.json({ error: "unavailable" }, { status: 503 }),
}));
beforeEach(() => { vi.resetModules(); vi.resetAllMocks(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Read-only provider readiness", () => {
  it("records a restricted server without exposing its IP or pretending that public rollout activates orders", async () => {
    const fetchStub = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ blocked: true, country: "NL", region: "NH", ip: "198.51.100.23" }));
    vi.stubGlobal("fetch", fetchStub);
    vi.stubEnv("TRADING_POLYMARKET_ROLLOUT", "PUBLIC");
    mocks.flags.mockResolvedValue([]);
    const { GET } = await import("@/app/api/trading/status/route");
    const response = await GET();
    const result = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(result.providers.polymarket).toMatchObject({ rollout: "PUBLIC", quoteFlagEnabled: false, orderFlagEnabled: false, serverAvailability: { status: "RESTRICTED", source: "https://polymarket.com/api/geoblock" } });
    expect(result.providers.dflow.supportedExecution).toBe("sync-v0-only");
    expect(JSON.stringify(result)).not.toContain("198.51.100.23");
    expect(JSON.stringify(result)).not.toContain('"country"');
    expect(fetchStub.mock.calls[0]![0]).toBe("https://polymarket.com/api/geoblock");
    expect(fetchStub.mock.calls[0]![1]).toMatchObject({ cache: "no-store", redirect: "error" });
  });
  it("does not confuse live provider allowance or enabled flags with user eligibility", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ blocked: false, country: "ES", ip: "198.51.100.23" })));
    mocks.flags.mockResolvedValue([{ key: "trading.polymarket.quotes", enabled: true }, { key: "trading.polymarket", enabled: true }]);
    const { GET } = await import("@/app/api/trading/status/route");
    const result = await (await GET()).json();
    expect(result.providers.polymarket).toMatchObject({ quoteFlagEnabled: true, orderFlagEnabled: true, serverAvailability: { status: "ALLOWED" } });
    expect(result.providers.polymarket.message).toContain("does not establish your eligibility");
    expect(result.scope).toContain("no user eligibility");
  });
  it.each([null, { blocked: "false" }, { blocked: false }, { blocked: false, country: "ES", ip: "not-an-ip" }])("fails closed for malformed provider observations: %j", async (raw) => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(raw)));
    const { polymarketServerAvailability } = await import("@/lib/trading/readiness");
    expect((await polymarketServerAvailability()).status).toBe("UNKNOWN");
  });
  it("coalesces diagnostic reads for thirty seconds and expires previous allowance on an outage", async () => {
    vi.useFakeTimers();
    const fetchStub = vi.fn().mockResolvedValueOnce(Response.json({ blocked: false, country: "ES", ip: "198.51.100.23" })).mockRejectedValueOnce(new Error("test-only outage"));
    vi.stubGlobal("fetch", fetchStub);
    const { polymarketServerAvailability } = await import("@/lib/trading/readiness");
    const observations = await Promise.all([polymarketServerAvailability(), polymarketServerAvailability(), polymarketServerAvailability()]);
    expect(observations.every((value) => value.status === "ALLOWED")).toBe(true);
    expect(fetchStub).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(30_001);
    expect((await polymarketServerAvailability()).status).toBe("UNKNOWN");
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });
  it("does not publish a normal status when the flag read fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ blocked: true })));
    mocks.flags.mockRejectedValue(new Error("test-only DB outage"));
    const { GET } = await import("@/app/api/trading/status/route");
    expect((await GET()).status).toBe(503);
  });
});
