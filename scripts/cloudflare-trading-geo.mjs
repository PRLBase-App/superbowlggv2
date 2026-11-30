// Scoped Cloudflare deployment. API token and Railway secrets stay in process memory only.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";

const release = "/home/openclaw/releases/superbowl-release-20261003";
const config = JSON.parse(readFileSync(new URL("../infra/wrangler.trading-geo.json", import.meta.url), "utf8"));
const mode = process.argv[2] ?? "preflight";
const output = process.argv[3] ?? "docs/releases/2026-10-04-geo-edge-cloudflare.json";
const token = process.env.CLOUDFLARE_API_TOKEN;
const route = config.routes[0];
const rows = [];
const protectedValues = new Set(token ? [token] : []);
let stage = "configuration";
let uploaded = false;
let createdRouteId = null;

function safeReason(error) {
  let value = typeof error === "string" ? error : typeof error?.message === "string" ? error.message : null;
  if (!value || value.length > 1000) return null;
  for (const secret of protectedValues) value = value.replaceAll(secret, "[withheld]");
  return value.replace(/[A-Za-z0-9_+/=-]{32,}/g, "[identifier-withheld]").slice(0, 500);
}

async function api(path, init = {}) {
  const response = await fetch("https://api.cloudflare.com/client/v4" + path, {
    ...init, headers: { Authorization: "Bearer " + token, ...init.headers },
    redirect: "error", signal: AbortSignal.timeout(30_000),
  });
  const body = await response.json();
  rows.push({ operation: stage, method: init.method ?? "GET", url: "https://api.cloudflare.com/client/v4" + path, accessedAt: new Date().toISOString(), httpStatus: response.status, success: body.success === true, errorCodes: (body.errors ?? []).map((error) => error?.code).filter((code) => typeof code === "number"), ...(body.success === true ? {} : { reasons: (body.errors ?? []).map(safeReason).filter(Boolean) }) });
  if (!response.ok || body.success !== true) throw new Error("Cloudflare request unavailable");
  return body.result;
}

try {
  if (!token || !["preflight", "deploy", "status"].includes(mode) || config.name !== "sbgg-trading-geo" || config.account_id !== "9bbbfa146ffe23873de1825e65deae39" || config.routes.length !== 1 || route.zone_id !== "01de31fac705ae0a7ceb4f2f9e9bd668" || route.pattern !== "superbowl.gg/api/trading/*" || config.vars.TRADING_ORIGIN_URL !== "https://superbowl.gg") throw new Error("Unexpected deployment target");
  stage = "token verification";
  const verified = await api(`/accounts/${config.account_id}/tokens/verify`);
  if (verified.status !== "active") throw new Error("Inactive token");
  stage = "zone verification";
  const zone = await api(`/zones/${route.zone_id}`);
  if (zone.name !== "superbowl.gg" || zone.account?.id !== config.account_id || zone.status !== "active") throw new Error("Wrong Cloudflare zone");
  stage = "existing scripts";
  const scripts = await api(`/accounts/${config.account_id}/workers/scripts`);
  stage = "existing routes";
  const routes = await api(`/zones/${route.zone_id}/workers/routes`);
  if (!Array.isArray(scripts) || !Array.isArray(routes)) throw new Error("Unknown existing state");
  const before = { observedAt: new Date().toISOString(), matchingScript: scripts.some((script) => script.id === config.name), routes: routes.map(({ id, pattern, script }) => ({ id, pattern, script })) };
  stage = "owned DNS observation";
  const dns = await api(`/zones/${route.zone_id}/dns_records?name=superbowl.gg&type=CNAME`);
  if (!dns.some((record) => record.name === "superbowl.gg" && record.content === "vzfbvrfd.up.railway.app" && record.proxied === true)) throw new Error("Expected proxied origin missing");
  stage = "origin health";
  const health = JSON.parse(execFileSync("curl", ["--connect-to", "superbowl.gg:443:vzfbvrfd.up.railway.app:443", "--fail", "--silent", "--show-error", "--max-time", "15", config.vars.TRADING_ORIGIN_URL + "/api/health"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 20_000 }));
  rows.push({ operation: stage, method: "GET", url: config.vars.TRADING_ORIGIN_URL + "/api/health", transport: "Direct Railway origin with the existing custom-domain TLS/Host name", accessedAt: new Date().toISOString(), httpStatus: 200 });
  if (health.status !== "ok" || health.database !== "connected") throw new Error("Origin unavailable");
  let sourceSha256 = null;
  let scriptModifiedAt = null;
  if (mode === "deploy") {
    // Initial release must never replace a pre-existing worker/route, including a broader route.
    if (before.matchingScript || routes.length) throw new Error("Existing Cloudflare worker or route requires review");
    stage = "Railway secret read";
    const variables = JSON.parse(execFileSync("/home/openclaw/.local/bin/railway", ["variable", "list", "-s", "078e3a9e-ccd1-4df5-b558-5fbc778d1373", "-e", "fe2163bb-e8e6-4173-8393-9705212b086c", "--json"], { cwd: release, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    if (variables.RAILWAY_PROJECT_ID !== "658128fc-597e-4366-850f-3673fd1744a2" || variables.RAILWAY_SERVICE_ID !== "078e3a9e-ccd1-4df5-b558-5fbc778d1373" || variables.RAILWAY_ENVIRONMENT_ID !== "fe2163bb-e8e6-4173-8393-9705212b086c" || variables.APP_URL !== "https://superbowl.gg" || Buffer.from(variables.TRADING_GEO_HMAC_KEY || "", "base64").length !== 32) throw new Error("Wrong Railway target or invalid geo secret");
    protectedValues.add(variables.TRADING_GEO_HMAC_KEY);
    const require = createRequire(new URL("../apps/web/package.json", import.meta.url));
    const ts = require("typescript");
    const source = readFileSync(new URL("../infra/trading-geo-worker.ts", import.meta.url), "utf8");
    const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    if (compiled.includes(token) || compiled.includes(variables.TRADING_GEO_HMAC_KEY)) throw new Error("Secret embedded in source");
    sourceSha256 = createHash("sha256").update(compiled).digest("hex");
    const form = new FormData();
    form.append("metadata", new Blob([JSON.stringify({ main_module: "worker.js", compatibility_date: config.compatibility_date, observability: { enabled: false }, bindings: [
      { name: "TRADING_ORIGIN_URL", type: "plain_text", text: config.vars.TRADING_ORIGIN_URL },
      { name: "TRADING_GEO_HMAC_KEY", type: "secret_text", text: variables.TRADING_GEO_HMAC_KEY },
    ] })], { type: "application/json" }));
    form.append("worker.js", new Blob([compiled], { type: "application/javascript+module" }), "worker.js");
    stage = "worker upload";
    const worker = await api(`/accounts/${config.account_id}/workers/scripts/${config.name}`, { method: "PUT", body: form });
    uploaded = true;
    scriptModifiedAt = worker.modified_on ?? null;
    stage = "disable alternate public worker URLs";
    await api(`/accounts/${config.account_id}/workers/scripts/${config.name}/subdomain`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: false, previews_enabled: false }) });
    stage = "create exact trading route";
    const created = await api(`/zones/${route.zone_id}/workers/routes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pattern: route.pattern, script: config.name }) });
    if (created.pattern !== route.pattern || created.script !== config.name || !/^[a-f0-9]{32}$/.test(created.id)) throw new Error("Unexpected route result");
    createdRouteId = created.id;
  }
  stage = "final route observation";
  const after = await api(`/zones/${route.zone_id}/workers/routes`);
  const matching = after.filter((value) => value.pattern === route.pattern && value.script === config.name);
  if (mode !== "preflight" && matching.length !== 1) throw new Error("Expected exact route missing");
  stage = "alternate URL observation";
  const subdomain = mode === "preflight" && !before.matchingScript ? null : await api(`/accounts/${config.account_id}/workers/scripts/${config.name}/subdomain`);
  if (mode !== "preflight" && (!subdomain || subdomain.enabled !== false || subdomain.previews_enabled !== false)) throw new Error("Alternate worker URL enabled");
  const result = { observedAt: new Date().toISOString(), mode, success: true, before, accountId: config.account_id, zoneId: route.zone_id, worker: config.name, route: route.pattern, sourceSha256, scriptModifiedAt, uploaded, createdRouteId, routesAfter: after.map(({ id, pattern, script }) => ({ id, pattern, script })), workersDevEnabled: subdomain?.enabled ?? null, previewUrlsEnabled: subdomain?.previews_enabled ?? null, rows, scope: "Scoped edge deployment only. Token remains in process memory; geo HMAC is a secret binding. No DNS/email edits, Railway variable changes, fee/wallet exports, provider bypass, quote flags, signatures, financial orders or user eligibility claims." };
  writeFileSync(output, JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify({ success: true, mode, uploaded, exactRoutes: matching.length, workersDevEnabled: result.workersDevEnabled, previewUrlsEnabled: result.previewUrlsEnabled, evidence: output }));
} catch {
  // Never print SDK/child-process errors: they may contain tokens, bindings or environment values.
  writeFileSync(output, JSON.stringify({ observedAt: new Date().toISOString(), mode, success: false, failedStage: stage, uploaded, createdRouteId, rows, scope: "Sanitized scoped deployment observation; no raw provider body or secret is retained." }, null, 2) + "\n");
  console.error(JSON.stringify({ success: false, failedStage: stage, uploaded, createdRouteId, evidence: output }));
  process.exitCode = 1;
}
