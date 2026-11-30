// Read-only provider/configuration evidence. Never signs, submits, transfers or rotates keys.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const cli = "/home/openclaw/.local/bin/railway";
const release = "/home/openclaw/releases/superbowl-release-20261003";
const output = process.argv[2] ?? "docs/releases/2026-10-04-provider-readiness.json";
const fingerprint = (value) => value ? createHash("sha256").update(value).digest("hex").slice(0, 12) : null;

function variables(cwd, project, environment, service) {
  const result = JSON.parse(execFileSync(cli, ["variable", "list", "-s", service, "-e", environment, "--json"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
  if (result.RAILWAY_PROJECT_ID !== project || result.RAILWAY_SERVICE_ID !== service || result.RAILWAY_ENVIRONMENT_ID !== environment) throw new Error("Unexpected Railway target");
  return result;
}

async function readJson(url, init = {}) {
  const accessedAt = new Date().toISOString();
  const response = await fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error("Provider read unavailable");
  return { accessedAt, status: response.status, body: await response.json() };
}

try {
  // Serialize CLI reads and use the correct linked cwd; never expose variable values.
  const sb = variables(release, "658128fc-597e-4366-850f-3673fd1744a2", "fe2163bb-e8e6-4173-8393-9705212b086c", "078e3a9e-ccd1-4df5-b558-5fbc778d1373");
  const prophed = variables("/home/openclaw/prlbase", "727a8ecc-e76b-412b-b440-835e65763578", "018d54b1-f5e8-4e23-a110-53139cd4910c", "385cc260-496e-4ec8-b19e-8e29b7857964");
  const rows = [];
  const comparedAt = new Date().toISOString();
  const sharedConfiguration = ["POLYMARKET_BUILDER_CODE", "POLYMARKET_BUILDER_API_KEY", "POLYMARKET_BUILDER_SECRET", "POLYMARKET_BUILDER_PASSPHRASE", "DFLOW_API_KEY", "KALSHI_FEE_ACCOUNT"].map((name) => ({ name, presentInSuperbowl: Boolean(sb[name]), presentInProphed: Boolean(prophed[name]), identical: Boolean(sb[name] && sb[name] === prophed[name]) }));
  const rollout = Object.fromEntries(["POLYMARKET", "DFLOW"].map((provider) => [provider.toLowerCase(), sb[`TRADING_${provider}_ROLLOUT`] === "PUBLIC" ? "PUBLIC" : !sb[`TRADING_${provider}_ROLLOUT`] || sb[`TRADING_${provider}_ROLLOUT`] === "PILOT" ? "PILOT" : "DISABLED"]));
  const required = ["TRADING_POLYMARKET_COUNTRIES", "TRADING_DFLOW_COUNTRIES", "DFLOW_ROUTER_PROGRAM_IDS"];
  for (const provider of ["POLYMARKET", "DFLOW"]) if (rollout[provider.toLowerCase()] === "PILOT") required.push(`TRADING_${provider}_OWNER_TEST_REFERENCE`, `TRADING_${provider}_APPROVED_WALLETS`);
  const missingActivationConfiguration = required.filter((name) => !sb[name]?.trim());

  if (/^0x[0-9a-fA-F]{64}$/.test(sb.POLYMARKET_BUILDER_CODE ?? "")) {
    const url = `https://clob.polymarket.com/fees/builder-fees/${sb.POLYMARKET_BUILDER_CODE}`;
    try {
      const result = await readJson(url);
      const fee = result.body;
      rows.push({ url, accessedAt: result.accessedAt, status: result.status, builderEnabled: fee.enabled === true, codeMatches: fee.code?.toLowerCase() === sb.POLYMARKET_BUILDER_CODE.toLowerCase(), observedMakerFeeBps: fee.builder_maker_fee_rate_bps, observedTakerFeeBps: fee.builder_taker_fee_rate_bps });
    } catch { rows.push({ url, accessedAt: new Date().toISOString(), available: false }); }
  }

  if (sb.SOLANA_RPC_URL && sb.KALSHI_FEE_ACCOUNT) {
    // RPC URL can contain credentials: only the stable public protocol docs are recorded.
    const sourceUrl = "https://solana.com/docs/rpc/http/getaccountinfo";
    try {
      const result = await readJson(sb.SOLANA_RPC_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [sb.KALSHI_FEE_ACCOUNT, { encoding: "jsonParsed", commitment: "finalized" }] }) });
      const account = result.body.result?.value;
      const info = account?.data?.parsed?.info;
      rows.push({ sourceUrl, accessedAt: result.accessedAt, status: result.status, rpcUrlWithheld: true, method: "getAccountInfo", accountFingerprint: fingerprint(sb.KALSHI_FEE_ACCOUNT), exists: Boolean(account), tokenAccount: account?.data?.parsed?.type === "account", tokenProgram: account?.owner, mint: info?.mint, initialized: info?.state === "initialized", ownerFingerprint: fingerprint(info?.owner), expectedUsdc: info?.mint === "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" });
    } catch { rows.push({ sourceUrl, accessedAt: new Date().toISOString(), available: false, rpcUrlWithheld: true }); }
  }

  const sportsUrl = "https://gamma-api.polymarket.com/sports";
  try {
    const result = await readJson(sportsUrl);
    const nfl = Array.isArray(result.body) ? result.body.filter((sport) => sport.sport === "nfl") : [];
    rows.push({ url: sportsUrl, accessedAt: result.accessedAt, status: result.status, nflSeries: nfl.map((sport) => ({ seriesId: sport.series, name: sport.name, ordering: sport.ordering })) });
  } catch { rows.push({ url: sportsUrl, accessedAt: new Date().toISOString(), available: false }); }

  if (sb.DFLOW_METADATA_API_BASE && sb.DFLOW_API_KEY) {
    const url = new URL("/api/v1/events", sb.DFLOW_METADATA_API_BASE);
    if (url.protocol !== "https:" || url.hostname !== "prediction-markets-api.dflow.net" || url.username || url.password || url.port) throw new Error("Unreviewed metadata origin");
    url.search = new URLSearchParams({ seriesTickers: "KXNFLGAME", withNestedMarkets: "true", limit: "100", status: "active" }).toString();
    try {
      const result = await readJson(url, { headers: { "x-api-key": sb.DFLOW_API_KEY } });
      const events = Array.isArray(result.body) ? result.body : result.body.events;
      rows.push({ url: url.toString(), accessedAt: result.accessedAt, status: result.status, eventsInThisQuery: Array.isArray(events) ? events.length : null, limitation: "This bounded query is not a count of all NFL markets and does not establish a usable transaction route." });
    } catch { rows.push({ url: url.toString(), accessedAt: new Date().toISOString(), available: false }); }
  }

  writeFileSync(output, JSON.stringify({ observedAt: new Date().toISOString(), comparedAt, sharedConfiguration, rollout, missingActivationConfiguration, rows, scope: "Read-only configuration comparison and public/provider reads. Public rollout permission replaces only pilot-wallet restrictions; it is not technical readiness or authorization to spend. No secret transfer, rotation, wallet export, KYC completion, quote/sign/submit, payout-wallet ownership or money-test proof. Zero fees apply only to the observed builder code/time, not all markets. The existing dFlow fee account is not enabled by the zero-platform-fee rail." }, null, 2) + "\n");
  console.log(JSON.stringify({ recorded: true, rows: rows.length, matchedConfiguration: sharedConfiguration.filter((row) => row.identical).length, missingActivationConfiguration }));
} catch {
  // child_process/SDK errors can include secret values; never print the raw exception.
  console.error("Provider readiness read failed; no configuration or trading mutation attempted");
  process.exitCode = 1;
}
