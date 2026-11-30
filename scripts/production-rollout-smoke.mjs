// Public owned-site reads only: no account, wallet, signature, quote or submission.
import { writeFileSync } from "node:fs";

const origin = "https://superbowl.gg";
const rows = [];
try {
  for (const spoof of [false, true]) {
    const url = origin + "/api/trading/status";
    const accessedAt = new Date().toISOString();
    const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000), headers: spoof ? { "cf-ipcountry": "ES", "x-trading-geo": "forged", "x-trading-geo-signature": "forged" } : {} });
    const status = await response.json();
    const poly = status.providers?.polymarket, dflow = status.providers?.dflow;
    if (response.status !== 200 || !response.headers.get("cache-control")?.includes("no-store") || poly?.rollout !== "PUBLIC" || dflow?.rollout !== "PUBLIC" || poly.quoteFlagEnabled !== false || poly.orderFlagEnabled !== false || dflow.quoteFlagEnabled !== false || dflow.orderFlagEnabled !== false || !["ALLOWED", "RESTRICTED", "UNKNOWN"].includes(poly.serverAvailability?.status) || poly.serverAvailability.source !== "https://polymarket.com/api/geoblock" || dflow.supportedExecution !== "sync-v0-only") throw new Error("Unexpected rollout observation");
    const age = Date.now() - Date.parse(poly.serverAvailability.observedAt);
    if (!Number.isFinite(age) || age < -5_000 || age > 45_000 || /"(?:ip|address|signature|encryptedCredentials|country|region)"\s*:/.test(JSON.stringify(status))) throw new Error("Unexpected diagnostic age or private fields");
    rows.push({ url, accessedAt, status: response.status, cacheControl: response.headers.get("cache-control"), spoofedCallerClaims: spoof, observation: status });
  }
  const url = origin + "/api/health", accessedAt = new Date().toISOString();
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12_000) });
  const health = await response.json();
  if (response.status !== 200 || health.status !== "ok" || health.database !== "connected" || !response.headers.get("cache-control")?.includes("no-store")) throw new Error("Health check unavailable");
  rows.push({ url, accessedAt, status: response.status, cacheControl: response.headers.get("cache-control"), healthy: true });
  const settings = await fetch(origin + "/settings", { redirect: "manual", signal: AbortSignal.timeout(12_000) });
  if (settings.status !== 307 || !settings.headers.get("location")?.includes("/auth/sign-in")) throw new Error("Settings authentication guard changed");
  rows.push({ url: origin + "/settings", accessedAt: new Date().toISOString(), status: settings.status, signInRequired: true });
  console.log(JSON.stringify({ passed: true, checks: rows.length, serverAvailability: rows[0].observation.providers.polymarket.serverAvailability.status }));
} catch {
  console.error("Read-only rollout smoke failed; no account or financial mutation attempted");
  process.exitCode = 1;
} finally {
  writeFileSync(process.argv[2] ?? "docs/releases/2026-10-04-rollout-smoke.json", JSON.stringify({ observedAt: new Date().toISOString(), rows, scope: "Public infrastructure/health reads and sign-in guard only. Spoofed caller claims do not change infrastructure flags or provider observation. Not a signed-geo/Proof/wallet or financial E2E." }, null, 2) + "\n");
}
