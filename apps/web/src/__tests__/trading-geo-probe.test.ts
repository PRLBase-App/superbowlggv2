import { createHash, createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GEO_PROBE_BODY, GEO_PROBE_PATH, verifyGeoProbe } from "@/lib/trading/geo-probe";
import { POST } from "@/app/api/trading/geo/verify/route";

// Test-only keys and geography. No provider/account request is made.
const operatorSecret = "test-only-operator-secret-that-is-at-least-32-characters";
const geoSecret = Buffer.alloc(32, 8).toString("base64");
const now = 1_791_155_000_000;
const key = "test-only-geo-probe-1234";
function probe(extra: Record<string, string> = {}, body = GEO_PROBE_BODY, url = "https://superbowl.gg" + GEO_PROBE_PATH) {
  const encoded = Buffer.from(JSON.stringify({ ip: "198.51.100.23", country: "ES", region: "M", timestamp: now })).toString("base64url");
  return new Request(url, { method: "POST", headers: {
    origin: "https://superbowl.gg", "content-type": "application/json", "idempotency-key": key,
    "x-trading-timestamp": String(now),
    "x-trading-probe-signature": createHmac("sha256", operatorSecret).update(`POST\n${GEO_PROBE_PATH}\n${key}\n${now}\n${createHash("sha256").update(GEO_PROBE_BODY).digest("hex")}`).digest("hex"),
    "x-trading-geo": encoded,
    "x-trading-geo-signature": createHmac("sha256", Buffer.from(geoSecret, "base64")).update(`POST\n${GEO_PROBE_PATH}\n${key}\n${encoded}`).digest("hex"),
    ...extra,
  }, body });
}
beforeEach(() => {
  vi.stubEnv("APP_URL", "https://superbowl.gg");
  vi.stubEnv("TRADING_GEO_HMAC_KEY", geoSecret);
  vi.stubEnv("TRADING_RECONCILIATION_SECRET", operatorSecret);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("Operator-only live edge verification", () => {
  it("verifies only fresh, independently authenticated edge evidence and returns no private metadata", async () => {
    const fetchStub = vi.fn(); vi.stubGlobal("fetch", fetchStub);
    const response = await verifyGeoProbe(probe(), now);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toEqual({ verified: true, observedAt: new Date(now).toISOString(), scope: "Location signature verification only; no user eligibility, KYC or trading action." });
    expect(fetchStub).not.toHaveBeenCalled();
  });
  it.each<Record<string, string>>([
    { "x-trading-probe-signature": "" }, { "x-trading-probe-signature": "0".repeat(64) },
    { "x-trading-timestamp": String(now - 30_001) }, { "x-trading-timestamp": String(now + 30_001) },
    { "idempotency-key": "changed-test-only-key" }, { origin: "https://attacker.example" },
  ])("rejects invalid operator authorization: %j", async (headers) => {
    expect((await verifyGeoProbe(probe(headers), now)).status).toBe(401);
  });
  it.each<Record<string, string>>([
    { "x-trading-geo": "", "x-trading-geo-signature": "" },
    { "x-trading-geo": "forged", "x-trading-geo-signature": "0".repeat(64) },
  ])("rejects direct-origin or forged edge evidence after valid operator authorization: %j", async (headers) => {
    expect((await verifyGeoProbe(probe(headers), now)).status).toBe(403);
  });
  it("rejects a body altered after signing, an oversized stream and the wrong route", async () => {
    expect((await verifyGeoProbe(probe({}, '{"probe":"not-geo"}'), now)).status).toBe(400);
    expect((await verifyGeoProbe(probe({}, "x".repeat(129)), now)).status).toBe(400);
    expect((await verifyGeoProbe(probe({}, GEO_PROBE_BODY, "https://superbowl.gg/api/trading/other"), now)).status).toBe(401);
  });
  it.each(["APP_URL", "TRADING_RECONCILIATION_SECRET", "TRADING_GEO_HMAC_KEY"])("fails closed with missing %s", async (name) => {
    vi.stubEnv(name, "");
    expect((await verifyGeoProbe(probe(), now)).status).toBe(name === "TRADING_GEO_HMAC_KEY" ? 403 : 401);
  });
  it("uses the same verifier in the deployed POST route", async () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    expect((await POST(probe())).status).toBe(200);
  });
});
