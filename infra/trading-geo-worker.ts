// Trusted Cloudflare edge adapter for the scoped superbowl.gg/api/trading/* route.
// Source: https://developers.cloudflare.com/workers/runtime-apis/request/ (2026-10-04).
type Environment = { TRADING_ORIGIN_URL: string; TRADING_GEO_HMAC_KEY: string };
type GeoRequest = Request & { cf?: { country?: string; regionCode?: string } };

const edgeHeaders = { "Cache-Control": "no-store", "X-Sbgg-Trading-Edge": "geo-v1" };
const unavailable = (error: string, status: number) => Response.json({ error }, { status, headers: edgeHeaders });

export async function tradingGeoProxy(request: GeoRequest, env: Environment) {
  const url = new URL(request.url);
  let upstream: URL;
  try { upstream = new URL(env.TRADING_ORIGIN_URL); }
  catch { return unavailable("Invalid trading origin configuration", 503); }
  if (upstream.origin !== "https://superbowl.gg" || upstream.username || upstream.password || upstream.pathname !== "/" || upstream.search || upstream.hash) return unavailable("Invalid trading origin configuration", 503);
  if (url.origin !== upstream.origin) return unavailable("Invalid trading host", 403);
  const headers = new Headers(request.headers);
  headers.delete("x-trading-geo"); headers.delete("x-trading-geo-signature");
  if (url.pathname.startsWith("/api/trading/") && ["POST", "PATCH", "DELETE"].includes(request.method)) {
    const ip = request.headers.get("cf-connecting-ip"), country = request.cf?.country, region = request.cf?.regionCode || "";
    if (!ip || !country || !/^[A-Z]{2}$/.test(country) || ["XX", "ZZ", "AA"].includes(country) || !/^[A-Z0-9-]{0,12}$/.test(region) || !env.TRADING_GEO_HMAC_KEY) return unavailable("Location verification unavailable", 403);
    let secret: Uint8Array<ArrayBuffer>;
    try { secret = Uint8Array.from(atob(env.TRADING_GEO_HMAC_KEY), (value) => value.charCodeAt(0)); }
    catch { return unavailable("Invalid trading location configuration", 503); }
    if (secret.length !== 32) return unavailable("Invalid trading location configuration", 503);
    const encoded = btoa(JSON.stringify({ ip, country, region, timestamp: Date.now() })).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const payload = `${request.method}\n${url.pathname}\n${headers.get("idempotency-key") || ""}\n${encoded}`;
    const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
    headers.set("x-trading-geo", encoded);
    headers.set("x-trading-geo-signature", Array.from(signature, (value) => value.toString(16).padStart(2, "0")).join(""));
  }
  upstream.pathname = url.pathname; upstream.search = url.search;
  try {
    // Same-zone Route subrequests reach the DNS-configured origin, not this Worker.
    // Preserve superbowl.gg for Railway's custom-domain TLS/Host routing; a CNAME
    // target is not itself a public application hostname. Never follow redirects.
    const forwarded = new Request(upstream, { method: request.method, headers, body: ["GET", "HEAD"].includes(request.method) ? null : request.body, redirect: "manual", duplex: "half" } as RequestInit);
    const response = await fetch(forwarded, { cf: { cacheTtlByStatus: { "100-599": -1 } } } as RequestInit);
    const result = new Response(response.body, response);
    for (const [name, value] of Object.entries(edgeHeaders)) result.headers.set(name, value);
    return result;
  } catch { return unavailable("Trading origin temporarily unavailable", 503); }
}

export default { fetch: tradingGeoProxy };
