import { execFileSync } from "node:child_process";
import { createHash, createHmac } from "node:crypto";
import { writeFileSync } from "node:fs";

const cli = "/home/openclaw/.local/bin/railway";
const environment = "fe2163bb-e8e6-4173-8393-9705212b086c";
const service = "078e3a9e-ccd1-4df5-b558-5fbc778d1373";
const variables = JSON.parse(execFileSync(cli, ["variable", "list", "-s", service, "-e", environment, "--json"], {
  encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
}));
if (variables.RAILWAY_PROJECT_ID !== "658128fc-597e-4366-850f-3673fd1744a2" ||
    variables.RAILWAY_SERVICE_ID !== service || variables.APP_URL !== "https://superbowl.gg") {
  throw new Error("Wrong production target");
}
const origin = variables.APP_URL;
const rows = [];
const check = async (path, method, expected, extra = {}) => {
  const url = origin + path;
  const accessedAt = new Date().toISOString();
  const response = await fetch(url, {
    method, redirect: "error", signal: AbortSignal.timeout(20_000),
    ...(method !== "GET" ? {
      headers: { "Content-Type": "application/json", Origin: origin, "Idempotency-Key": "production-auth-smoke-20261003", ...extra.headers },
      body: extra.body ?? "{}",
    } : {}),
  });
  const body = await response.json();
  // Do not persist signatures, credentials, environment values, user records or provider payloads.
  rows.push({ url, method, accessedAt, status: response.status, expected,
    ...(response.ok ? { observed: body.observed, unavailable: body.unavailable, attention: body.attention } : { error: body.error }),
  });
  if (response.status !== expected) throw new Error(`Unexpected status for ${method} ${path}`);
};

try {
  await check("/api/wallets", "GET", 401);
  await check("/api/trading/orders", "GET", 401);
  for (const path of [
    "/api/trading/dflow/proof", "/api/trading/dflow/quote", "/api/trading/dflow/prepare", "/api/trading/dflow/submit",
    "/api/trading/polymarket/connect", "/api/trading/polymarket/quote", "/api/trading/polymarket/submit",
    "/api/internal/trading/reconcile",
  ]) await check(path, "POST", 401);
  const secret = variables.TRADING_RECONCILIATION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Reconciliation secret unavailable");
  const path = "/api/internal/trading/reconcile", body = '{"limit":5}', timestamp = String(Date.now());
  const signature = createHmac("sha256", secret)
    .update(`POST\n${path}\n${timestamp}\n${createHash("sha256").update(body).digest("hex")}`).digest("hex");
  await check(path, "POST", 200, { body, headers: { "x-trading-timestamp": timestamp, "x-trading-signature": signature } });
} finally {
  writeFileSync(process.argv[2] ?? "docs/releases/2026-10-03-production-trading-smoke.json", JSON.stringify({
    verifiedAt: new Date().toISOString(), rows,
    scope: "Unauthenticated endpoint guards and authorized read-only zero-order reconciliation; no wallet sign, account quote, provider submit, real-money test or authenticated geo/Proof E2E",
  }, null, 2) + "\n");
}
console.log(JSON.stringify({ passed: true, checks: rows.length }));
