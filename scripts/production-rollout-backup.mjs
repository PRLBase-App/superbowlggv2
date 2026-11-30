// Scoped pre-deployment backup and isolated restore. Never restores or writes production.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, closeSync, mkdtempSync, openSync, readFileSync, writeFileSync } from "node:fs";

const cli = "/home/openclaw/.local/bin/railway";
const output = process.argv[2] ?? "docs/releases/2026-10-04-rollout-backup.json";
let container = null;
let fd = null;
let stage = "target configuration";
try {
  const service = "b1d914ae-c489-41ef-8ee4-7d046dd6bb14";
  const v = JSON.parse(execFileSync(cli, ["variable", "list", "-s", service, "-e", "fe2163bb-e8e6-4173-8393-9705212b086c", "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
  if (v.RAILWAY_PROJECT_ID !== "658128fc-597e-4366-850f-3673fd1744a2" || v.RAILWAY_SERVICE_ID !== service || v.RAILWAY_ENVIRONMENT_ID !== "fe2163bb-e8e6-4173-8393-9705212b086c") throw new Error("Wrong target");
  const keys = ["PGHOST", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE", "PGSSLMODE"];
  const env = { ...process.env, PGHOST: v.RAILWAY_TCP_PROXY_DOMAIN, PGPORT: v.RAILWAY_TCP_PROXY_PORT, PGUSER: v.PGUSER, PGPASSWORD: v.PGPASSWORD, PGDATABASE: v.PGDATABASE, PGSSLMODE: "require" };
  if (keys.some((key) => !env[key])) throw new Error("Missing DB configuration");
  const directory = mkdtempSync("/home/openclaw/.cache/sbgg-rollout-backup-20261004-");
  chmodSync(directory, 0o700);
  const path = directory + "/superbowl-pre-rollout.dump";
  fd = openSync(path, "wx", 0o600);
  const startedAt = new Date().toISOString();
  stage = "production dump";
  execFileSync("docker", ["run", "--rm", "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges", "--network=bridge", ...keys.flatMap((key) => ["-e", key]), "postgres:18-alpine", "pg_dump", "--format=custom", "--no-owner", "--no-acl"], { env, stdio: ["ignore", fd, "pipe"], timeout: 60_000 });
  closeSync(fd); fd = null;
  const completedAt = new Date().toISOString();
  const archive = readFileSync(path);
  stage = "archive validation";
  const list = execFileSync("docker", ["run", "--rm", "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges", "--network=none", "--user", `${process.getuid()}:${process.getgid()}`, "--mount", `type=bind,src=${path},dst=/backup.dump,readonly`, "postgres:18-alpine", "pg_restore", "--list", "/backup.dump"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 20_000 });
  stage = "isolated restore startup";
  container = execFileSync("docker", ["run", "-d", "--network=none", "--cap-drop=ALL", "--security-opt=no-new-privileges", "--user=70:70", "--tmpfs", "/var/lib/postgresql/data:rw,noexec,nosuid,uid=70,gid=70,size=384m", "-e", "PGDATA=/var/lib/postgresql/data/pgdata", "-e", "POSTGRES_DB=sbgg_restore", "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "postgres:18-alpine"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  if (!/^[a-f0-9]{64}$/.test(container)) throw new Error("Unexpected restore container ID");
  let ready = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    try { execFileSync("docker", ["exec", container, "pg_isready", "-U", "postgres", "-d", "sbgg_restore"], { stdio: ["ignore", "pipe", "pipe"] }); ready = true; break; }
    catch { await new Promise((resolve) => setTimeout(resolve, 400)); }
  }
  if (!ready) throw new Error("Restore destination unavailable");
  stage = "isolated restore";
  execFileSync("docker", ["exec", "-i", container, "pg_restore", "--no-owner", "--no-acl", "--exit-on-error", "-U", "postgres", "-d", "sbgg_restore"], { input: archive, stdio: ["pipe", "pipe", "pipe"], timeout: 60_000 });
  const sql = `BEGIN READ ONLY; SELECT json_build_object('players',(SELECT count(*) FROM "Player"),'games',(SELECT count(*) FROM "Game"),'articles',(SELECT count(*) FROM "Article"),'wallets',(SELECT count(*) FROM "ConnectedWallet"),'intents',(SELECT count(*) FROM "TradeIntent"),'orders',(SELECT count(*) FROM "ExternalOrder"),'migrations',(SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL),'flags',(SELECT json_agg(row_to_json(f)) FROM (SELECT key,enabled FROM "FeatureFlag" ORDER BY key) f)); ROLLBACK;`;
  stage = "restored baseline validation";
  const restored = JSON.parse(execFileSync("docker", ["exec", "-i", container, "psql", "-X", "-q", "-U", "postgres", "-d", "sbgg_restore", "--set=ON_ERROR_STOP=1", "-A", "-t"], { input: sql, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim());
  if (restored.intents || restored.orders || restored.flags.some((flag) => /^trading\./.test(flag.key) && flag.enabled)) throw new Error("Closed rollout baseline changed");
  const result = { startedAt, completedAt, path, mode: "0600", directoryMode: "0700", bytes: archive.length, sha256: createHash("sha256").update(archive).digest("hex"), archiveEntries: list.split("\n").filter((line) => /^\d+;/.test(line)).length, restoreVerified: true, restoreVerifiedAt: new Date().toISOString(), restored, destination: "Temporary no-network, no-published-port PostgreSQL 18 tmpfs container; never production" };
  execFileSync("docker", ["rm", "-f", container], { stdio: ["ignore", "pipe", "pipe"] }); container = null;
  result.temporaryRestoreRemoved = true;
  stage = "evidence record";
  writeFileSync(output, JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify({ backupRecorded: true, restoreVerified: true, temporaryRestoreRemoved: true, bytes: result.bytes, sha256: result.sha256 }));
} catch {
  console.error(`Scoped backup/restore check failed at ${stage}; no production restore or configuration mutation attempted`);
  process.exitCode = 1;
} finally {
  if (fd !== null) closeSync(fd);
  if (container && /^[a-f0-9]{64}$/.test(container)) {
    try { execFileSync("docker", ["rm", "-f", container], { stdio: ["ignore", "pipe", "pipe"] }); } catch { console.error("Task restore container cleanup requires inspection"); }
  }
}
