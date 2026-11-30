// Audit scoped release inputs against current in-memory secrets; never print secret values.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, statSync, writeFileSync } from "node:fs";

try {
  const cli = "/home/openclaw/.local/bin/railway";
  const values = new Set();
  // An operator-supplied deployment token need not be stored in the app runtime.
  if (process.env.CLOUDFLARE_API_TOKEN?.length >= 8) values.add(process.env.CLOUDFLARE_API_TOKEN);
  const protectedNames = ["API_SPORTS_KEY", "THE_ODDS_API_KEY", "RESEND_API_KEY", "SEMRUSH_API_KEY", "POLYMARKET_BUILDER_API_KEY", "POLYMARKET_BUILDER_SECRET", "POLYMARKET_BUILDER_PASSPHRASE", "DFLOW_API_KEY", "TRADING_CREDENTIALS_KEY", "TRADING_GEO_HMAC_KEY", "TRADING_RECONCILIATION_SECRET", "AUTH_SECRET", "AUTH_BETTER_SECRET", "HERMES_PROJECT_SUPERBOWL_HMAC", "TRADING_ALERT_BOT_TOKEN", "PGPASSWORD"];
  for (const service of ["078e3a9e-ccd1-4df5-b558-5fbc778d1373", "ebf1568b-28ec-4839-a959-ce2cfe65b767", "b1d914ae-c489-41ef-8ee4-7d046dd6bb14"]) {
    const v = JSON.parse(execFileSync(cli, ["variable", "list", "-s", service, "-e", "fe2163bb-e8e6-4173-8393-9705212b086c", "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    if (v.RAILWAY_PROJECT_ID !== "658128fc-597e-4366-850f-3673fd1744a2" || v.RAILWAY_SERVICE_ID !== service) throw new Error("Wrong target");
    for (const name of protectedNames) if (typeof v[name] === "string" && v[name].length >= 8) values.add(v[name]);
    for (const name of ["DATABASE_URL", "DATABASE_PRIVATE_URL", "SOLANA_RPC_URL", "POLYGON_RPC_URL"]) {
      if (!v[name]) continue;
      const url = new URL(v[name]);
      const credentials = [url.password, ...[...url.searchParams.entries()].filter(([key]) => /key|token|secret|password/i.test(key)).map(([, value]) => value)].filter((value) => value.length >= 8);
      if (credentials.length) { values.add(v[name]); credentials.forEach((value) => values.add(decodeURIComponent(value))); }
    }
  }
  const git = (args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).split("\0").filter(Boolean);
  const paths = [...new Set([...git(["diff", "--name-only", "--diff-filter=ACMR", "HEAD", "-z"]), ...git(["ls-files", "--others", "--exclude-standard", "-z"])])].sort();
  const matches = [];
  const inputs = createHash("sha256");
  let filesChecked = 0, applicationInputs = 0;
  for (const path of paths) {
    if (path.startsWith("/") || path.split("/").includes("..")) throw new Error("Unscoped file");
    if (!statSync(path).isFile()) continue;
    const bytes = readFileSync(path); filesChecked++;
    if ([...values].some((value) => bytes.includes(Buffer.from(value)))) matches.push(path);
    if (!path.startsWith("docs/")) { inputs.update(path).update("\0").update(bytes).update("\0"); applicationInputs++; }
  }
  const result = { observedAt: new Date().toISOString(), filesChecked, protectedValuesChecked: values.size, matchCount: matches.length, matchingPaths: matches, applicationInputs, applicationInputsSha256: inputs.digest("hex"), scope: "Current scoped Railway protected values and URL credentials checked against changed/untracked isolated release files; not a complete history or independent security audit" };
  writeFileSync(process.argv[2] ?? "docs/releases/2026-10-04-rollout-secret-audit.json", JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify({ filesChecked, protectedValuesChecked: values.size, matchCount: matches.length }));
  if (matches.length) process.exitCode = 1;
} catch {
  console.error("Scoped secret audit unavailable; no values or raw exceptions logged");
  process.exitCode = 1;
}
