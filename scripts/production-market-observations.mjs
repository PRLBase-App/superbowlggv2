// Scoped read-only snapshot for this gated release; no customer addresses or order payloads.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

try {
  const service = "b1d914ae-c489-41ef-8ee4-7d046dd6bb14";
  const v = JSON.parse(execFileSync("/home/openclaw/.local/bin/railway", ["variable", "list", "-s", service, "-e", "fe2163bb-e8e6-4173-8393-9705212b086c", "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
  if (v.RAILWAY_PROJECT_ID !== "658128fc-597e-4366-850f-3673fd1744a2" || v.RAILWAY_SERVICE_ID !== service) throw new Error("Wrong production target");
  const env = { ...process.env, PGHOST: v.RAILWAY_TCP_PROXY_DOMAIN, PGPORT: v.RAILWAY_TCP_PROXY_PORT, PGUSER: v.PGUSER, PGPASSWORD: v.PGPASSWORD, PGDATABASE: v.PGDATABASE, PGSSLMODE: "require" };
  if (["PGHOST", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE"].some((key) => !env[key])) throw new Error("DB setting missing");
  const sql = `BEGIN READ ONLY;
    SELECT json_build_object('observedAt',CURRENT_TIMESTAMP,
      'migrations',(SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL),
      'evidenceMigration',(SELECT finished_at FROM "_prisma_migrations" WHERE migration_name='20261004170000_external_market_evidence'),
      'players',(SELECT count(*) FROM "Player"),'games',(SELECT count(*) FROM "Game"),'articles',(SELECT count(*) FROM "Article"),
      'connectedWallets',(SELECT count(*) FROM "ConnectedWallet"),'tradingConnections',(SELECT count(*) FROM "TradingConnection"),
      'tradeIntents',(SELECT count(*) FROM "TradeIntent"),'externalOrders',(SELECT count(*) FROM "ExternalOrder"),'requestAudits',(SELECT count(*) FROM "TradingRequestAudit"),
      'marketMappings',(SELECT count(*) FROM "ExternalMarketMapping"),
      'verifiedMappings',(SELECT count(*) FROM "ExternalMarketMapping" WHERE status='VERIFIED'),
      'mappedGames',(SELECT count(DISTINCT "gameId") FROM "ExternalMarketMapping" WHERE status='VERIFIED'),
      'marketQuoteSnapshots',(SELECT count(*) FROM "MarketQuoteSnapshot"),
      'freshIndicativeMappings',(SELECT count(DISTINCT q."mappingId") FROM "MarketQuoteSnapshot" q JOIN "ExternalMarketMapping" m ON q."mappingId"=m.id WHERE m.status='VERIFIED' AND q."expiresAt">CURRENT_TIMESTAMP),
      'flags',(SELECT json_agg(row_to_json(f)) FROM (SELECT key,enabled FROM "FeatureFlag" ORDER BY key) f),
      'sampleMappings',(SELECT json_agg(row_to_json(r)) FROM (
        SELECT m.id,g.id AS "gameId",g.status AS "gameStatus",h.name AS "homeTeam",a.name AS "awayTeam",m.provider,m.label,m.url,m."providerEventId",m."providerMarketId",m.evidence,
          q.price AS "indicativePrice",q.source AS "priceSource",to_char(q."observedAt",'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "priceObservedAt",to_char(q."expiresAt",'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "priceExpiresAt"
        FROM "ExternalMarketMapping" m JOIN "Game" g ON m."gameId"=g.id JOIN "Team" h ON g."homeTeamId"=h.id JOIN "Team" a ON g."awayTeamId"=a.id
        LEFT JOIN LATERAL (SELECT price,source,"observedAt","expiresAt" FROM "MarketQuoteSnapshot" WHERE "mappingId"=m.id AND "expiresAt">CURRENT_TIMESTAMP ORDER BY "observedAt" DESC LIMIT 1) q ON true
        WHERE m.provider='POLYMARKET' AND m.status='VERIFIED' AND m.evidence->>'source'='polymarket-gamma-nfl-moneyline-v1'
          AND g.status IN ('SCHEDULED','LIVE')
        ORDER BY (q.price IS NOT NULL) DESC,g."scheduledAt" DESC,m.label LIMIT 12
      ) r));
    ROLLBACK;`;
  const raw = execFileSync("docker", ["run", "--rm", "-i", "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges", "--network=bridge", ...["PGHOST", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE", "PGSSLMODE"].flatMap((key) => ["-e", key]), "postgres:18-alpine", "psql", "-X", "-q", "--set=ON_ERROR_STOP=1", "-A", "-t"], { env, encoding: "utf8", input: sql, stdio: ["pipe", "pipe", "pipe"], timeout: 60_000 });
  const result = JSON.parse(raw.trim());
  writeFileSync(process.argv[2] ?? "docs/releases/2026-10-04-production-after.json", JSON.stringify({ ...result, scope: "Read-only gated-release snapshot and public auto-discovered game/market observations only; no account quote, signature, order, KYC approval or financial outcome" }, null, 2) + "\n");
  console.log(JSON.stringify({ observedAt: result.observedAt, migrations: result.migrations, verifiedMappings: result.verifiedMappings, mappedGames: result.mappedGames, freshIndicativeMappings: result.freshIndicativeMappings, externalOrders: result.externalOrders, sampleGameId: result.sampleMappings?.find((row) => row.indicativePrice != null)?.gameId }));
  if (result.tradeIntents || result.externalOrders || result.flags.some((flag) => /^trading\./.test(flag.key) && flag.enabled)) throw new Error("Gated-release assumptions changed; review required");
} catch {
  console.error("Read-only production snapshot failed or release gates changed; no DB mutation attempted");
  process.exitCode = 1;
}
