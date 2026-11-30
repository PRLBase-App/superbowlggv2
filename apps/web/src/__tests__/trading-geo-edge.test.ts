import { afterEach, describe, expect, it, vi } from "vitest";
import { tradingGeoProxy } from "../../../../infra/trading-geo-worker";
import { trustedGeo } from "@/lib/trading/policy";

const secret = Buffer.alloc(32, 7).toString("base64");
const config = { TRADING_ORIGIN_URL: "https://superbowl.gg", TRADING_GEO_HMAC_KEY: secret };
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("Trusted edge geo protocol", () => {
  it("binds trusted edge metadata to the origin path and exact idempotency key", async () => {
    const forward = vi.fn(async (request: Request) => new Response(request.url));
    vi.stubGlobal("fetch", forward);
    const request = Object.assign(new Request("https://superbowl.gg/api/trading/polymarket/quote", { method: "POST", headers: { "idempotency-key": "test-request-key-1234", "cf-connecting-ip": "198.51.100.23", "x-trading-geo": "forged", "x-trading-geo-signature": "forged" }, body: "{}" }), { cf: { country: "ES", regionCode: "M" } });
    expect((await tradingGeoProxy(request, config)).status).toBe(200);
    const forwarded = forward.mock.calls[0]![0] as unknown as Request;
    expect(forwarded.url).toBe("https://superbowl.gg/api/trading/polymarket/quote");
    expect(trustedGeo(forwarded, secret)).toMatchObject({ country: "ES", region: "M" });
    expect(await forwarded.text()).toBe("{}");
    forwarded.headers.set("idempotency-key", "changed-key-12345");
    expect(trustedGeo(forwarded, secret)).toBeNull();
  });
  it("rejects missing trusted metadata and invalid configuration without reaching an origin", async () => {
    const forward = vi.fn(); vi.stubGlobal("fetch", forward);
    const request = new Request("https://superbowl.gg/api/trading/dflow/submit", { method: "POST", headers: { "cf-connecting-ip": "198.51.100.23", "cf-ipcountry": "ES" } });
    expect((await tradingGeoProxy(request, config)).status).toBe(403);
    expect((await tradingGeoProxy(request, { ...config, TRADING_ORIGIN_URL: "https://unrelated.example" })).status).toBe(503);
    expect(forward).not.toHaveBeenCalled();
  });
  it("strips caller-supplied geo claims from non-trading requests", async () => {
    const forward = vi.fn(async (request: Request) => new Response(request.url)); vi.stubGlobal("fetch", forward);
    await tradingGeoProxy(new Request("https://superbowl.gg/settings", { headers: { "x-trading-geo": "forged", "x-trading-geo-signature": "forged" } }), config);
    const forwarded = forward.mock.calls[0]![0] as unknown as Request;
    expect(forwarded.headers.has("x-trading-geo")).toBe(false);
    expect(forwarded.headers.has("x-trading-geo-signature")).toBe(false);
  });
  it.each(["", "not-a-url", "http://sbgg-test.up.railway.app", "https://sbgg-test.up.railway.app/settings", "https://sbgg-test.up.railway.app:8443"])("fails closed for a malformed or unsafe origin: %s", async (origin) => {
    const forward = vi.fn(); vi.stubGlobal("fetch", forward);
    const response = await tradingGeoProxy(new Request("https://superbowl.gg/api/trading/status"), { ...config, TRADING_ORIGIN_URL: origin });
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(forward).not.toHaveBeenCalled();
  });
  it("preserves method, cookie, origin, body and query without caching or reflecting location", async () => {
    const forward = vi.fn<typeof fetch>(async () => new Response("{\"error\":\"Sign in required\"}", { status: 401, headers: { "Content-Type": "application/json", "Set-Cookie": "test-only=1; Secure" } }));
    vi.stubGlobal("fetch", forward);
    const request = Object.assign(new Request("https://superbowl.gg/api/trading/polymarket/connect?step=auth", { method: "PATCH", headers: { cookie: "test-only-session=1", origin: "https://superbowl.gg", "cf-connecting-ip": "198.51.100.23", "idempotency-key": "test-request-key-1234" }, body: "{}" }), { cf: { country: "ES", regionCode: "M" } });
    const response = await tradingGeoProxy(request, config);
    const forwarded = forward.mock.calls[0]![0] as unknown as Request;
    expect(forwarded.url).toBe("https://superbowl.gg/api/trading/polymarket/connect?step=auth");
    expect(forwarded.method).toBe("PATCH");
    expect(forwarded.headers.get("cookie")).toBe("test-only-session=1");
    expect(forwarded.headers.get("origin")).toBe("https://superbowl.gg");
    expect(await forwarded.text()).toBe("{}");
    expect(trustedGeo(forwarded, secret)).toMatchObject({ country: "ES" });
    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toContain("test-only=1");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-sbgg-trading-edge")).toBe("geo-v1");
    expect(response.headers.has("x-trading-geo")).toBe(false);
    expect(await response.text()).not.toContain("198.51.100.23");
  });
  it("does not expose an origin exception or follow redirects", async () => {
    const forward = vi.fn<typeof fetch>(async () => { throw new Error("test-only private upstream detail"); }); vi.stubGlobal("fetch", forward);
    const response = await tradingGeoProxy(new Request("https://superbowl.gg/api/trading/status"), config);
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private");
    expect((forward.mock.calls[0]![0] as unknown as Request).redirect).toBe("manual");
  });
  it("rejects HTTP and alternate hosts rather than issuing signatures through an unowned endpoint", async () => {
    const forward = vi.fn(); vi.stubGlobal("fetch", forward);
    for (const origin of ["http://superbowl.gg", "https://unrelated.example", "https://alternate.workers.dev"]) {
      expect((await tradingGeoProxy(new Request(origin + "/api/trading/status"), config)).status).toBe(403);
    }
    expect(forward).not.toHaveBeenCalled();
  });
});
