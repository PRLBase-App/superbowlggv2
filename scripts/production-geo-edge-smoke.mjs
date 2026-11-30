// Read-only origin/edge verification; no synthetic geography is accepted or provider order attempted.
import { execFileSync } from "node:child_process";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { lookup } from "node:dns";
import { request as httpsRequest } from "node:https";

const output = process.argv[2] ?? "docs/releases/2026-10-04-geo-edge-smoke.json";
const baseline = process.argv[3] === "--expect-no-edge";
const origin = "https://superbowl.gg";
const upstream = "https://superbowl.gg";
const path = "/api/trading/geo/verify";
const probeBody = '{"probe":"geo"}';
const rows = [];
let stage = "configuration";

try {
  const v = JSON.parse(execFileSync("/home/openclaw/.local/bin/railway", ["variable", "list", "-s", "078e3a9e-ccd1-4df5-b558-5fbc778d1373", "-e", "fe2163bb-e8e6-4173-8393-9705212b086c", "--json"], { cwd: "/home/openclaw/releases/superbowl-release-20261003", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
  if (v.RAILWAY_PROJECT_ID !== "658128fc-597e-4366-850f-3673fd1744a2" || v.RAILWAY_SERVICE_ID !== "078e3a9e-ccd1-4df5-b558-5fbc778d1373" || v.APP_URL !== origin || !v.TRADING_RECONCILIATION_SECRET || v.TRADING_RECONCILIATION_SECRET.length < 32) throw new Error("Wrong target");
  function authorizedHeaders() {
    const timestamp = String(Date.now());
    const key = "geo-probe-" + randomUUID();
    const message = `POST\n${path}\n${key}\n${timestamp}\n${createHash("sha256").update(probeBody).digest("hex")}`;
    return { Origin: origin, "Content-Type": "application/json", "Idempotency-Key": key, "x-trading-timestamp": timestamp, "x-trading-probe-signature": createHmac("sha256", v.TRADING_RECONCILIATION_SECRET).update(message).digest("hex") };
  }
  async function directOrigin(pathname, method, headers, body) {
    // Real Railway transport bypassing the edge for NEGATIVE signature tests only.
    // Keep the custom-domain SNI/Host; the CNAME is not a standalone application URL.
    return new Promise((resolve, reject) => {
      const req = httpsRequest(upstream + pathname, { method, headers, lookup: (_host, options, callback) => lookup("vzfbvrfd.up.railway.app", options, callback) }, (response) => {
        const chunks = []; let size = 0;
        response.on("data", (chunk) => { size += chunk.length; if (size > 4000) req.destroy(new Error("Oversized probe result")); else chunks.push(chunk); });
        response.on("end", () => resolve({ status: response.statusCode, headers: new Headers(response.headers), json: async () => JSON.parse(Buffer.concat(chunks).toString("utf8")) }));
        response.on("error", reject);
      });
      req.on("error", reject);
      req.setTimeout(20_000, () => req.destroy(new Error("Probe timeout")));
      req.end(body);
    });
  }
  async function check(name, base, pathname, method, expected, headers = {}, body, expectedEdge = true, direct = false) {
    stage = name;
    const accessedAt = new Date().toISOString();
    if (direct && pathname !== path) throw new Error("Direct transport is restricted to the read-only probe");
    const response = direct ? await directOrigin(pathname, method, headers, body) : await fetch(base + pathname, { method, headers, ...(body === undefined ? {} : { body }), redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(20_000) });
    const value = await response.json().catch(() => null);
    const edge = response.headers.get("x-sbgg-trading-edge") === "geo-v1";
    const noStore = response.headers.get("cache-control")?.includes("no-store") === true;
    const row = { name, url: base + pathname, method, transport: direct ? "Direct Railway origin, existing custom-domain TLS/Host" : "Normal public DNS", accessedAt, status: response.status, expected, edgeMarker: edge, noStore, ...(value?.verified === true ? { verified: true } : {}), ...(typeof value?.error === "string" ? { error: value.error } : {}) };
    rows.push(row);
    if (response.status !== expected || edge !== expectedEdge || pathname === path && !noStore) throw new Error("Probe mismatch");
    if (expected === 200 && pathname === path && (value?.verified !== true || Object.keys(value).some((key) => /ip|country|region|signature|credential/i.test(key)))) throw new Error("Unexpected probe evidence");
    return value;
  }
  const forged = { "x-trading-geo": "forged-client-claim", "x-trading-geo-signature": "0".repeat(64), "cf-ipcountry": "ES", "cf-connecting-ip": "198.51.100.23" };
  await check("operator unauthorized", origin, path, "POST", 401, { Origin: origin, "Content-Type": "application/json", "Idempotency-Key": "unauthorized-geo-smoke-1234" }, probeBody, !baseline);
  await check(baseline ? "valid operator authorization rejected without trusted edge evidence" : "edge-to-origin HMAC verified", origin, path, "POST", baseline ? 403 : 200, authorizedHeaders(), probeBody, !baseline);
  await check(baseline ? "forged caller claims rejected without a live edge" : "caller-supplied claims overwritten by real edge metadata", origin, path, "POST", baseline ? 403 : 200, { ...authorizedHeaders(), ...forged }, probeBody, !baseline);
  await check("direct origin has no trusted edge evidence", upstream, path, "POST", 403, authorizedHeaders(), probeBody, false, true);
  await check("forged direct-origin claims rejected", upstream, path, "POST", 403, { ...authorizedHeaders(), ...forged }, probeBody, false, true);
  await check("invalid origin rejected", origin, path, "POST", 401, { ...authorizedHeaders(), Origin: "https://attacker.example" }, probeBody, !baseline);
  await check("altered probe body rejected", origin, path, "POST", 400, authorizedHeaders(), '{"probe":"changed"}', !baseline);
  const status = await check(baseline ? "read-only provider status before edge activation" : "read-only provider status via edge", origin, "/api/trading/status", "GET", 200, {}, undefined, !baseline);
  const providerFlags = Object.fromEntries(Object.entries(status.providers ?? {}).map(([provider, value]) => [provider, { quoteFlagEnabled: value.quoteFlagEnabled, orderFlagEnabled: value.orderFlagEnabled, ...(value.serverAvailability ? { serverAvailability: value.serverAvailability.status } : {}) }]));
  if (Object.values(providerFlags).some((value) => value.quoteFlagEnabled !== false || value.orderFlagEnabled !== false)) throw new Error("Closed flag baseline changed");
  await check("existing submit authentication preserved", origin, "/api/trading/dflow/submit", "POST", 401, { Origin: origin, "Content-Type": "application/json", "Idempotency-Key": "unauthorized-geo-smoke-1234" }, "{}", !baseline);
  await check("unrelated health is not routed through trading edge", origin, "/api/health", "GET", 200, {}, undefined, false);
  writeFileSync(output, JSON.stringify({ observedAt: new Date().toISOString(), success: true, baseline, edgeVerified: !baseline, rows, providerFlags, scope: baseline ? "Pre-edge operator/direct-origin negative checks; confirms absent trusted geo fails closed, NOT a successful live edge signature test. No user session, KYC approval, wallet signature, provider quote, money test, order or private geography captured." : "Actual edge/origin signature verification and endpoint guards; no user session, provider quote, KYC approval, wallet signature, money test, financial submission or private geography captured. Caller claims used only in negative tests; live signature uses actual Cloudflare metadata." }, null, 2) + "\n");
  console.log(JSON.stringify({ success: true, checks: rows.length, baseline, edgeVerified: !baseline, directOriginRejected: true, flagsUnchanged: true, evidence: output }));
} catch {
  writeFileSync(output, JSON.stringify({ observedAt: new Date().toISOString(), success: false, failedStage: stage, rows, scope: "Sanitized read-only smoke evidence; no private headers, signatures or credentials captured." }, null, 2) + "\n");
  console.error(JSON.stringify({ success: false, failedStage: stage, checksCompleted: rows.length, evidence: output }));
  process.exitCode = 1;
}
