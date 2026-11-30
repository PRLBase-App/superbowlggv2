# Railway deployment

The repository is designed for one Railway project named `Superbowl.gg` with three services:

1. PostgreSQL
2. `Web`: this repository and Dockerfile; the shared image starts `pnpm --filter @sbgg/web start`
3. `Worker`: the same repository/image; the shared image starts `pnpm --filter @sbgg/worker start loop` and checks durable due timestamps every five minutes

`railway.toml` selects the Dockerfile and runs this pre-deploy command:

```bash
pnpm --filter @sbgg/db production:prepare
```

The seed is idempotent and contains no public sample data. Do not run a destructive reset in Railway.

## Release checklist

1. Provision PostgreSQL and reference its `DATABASE_URL` in both app services.
2. Set `NODE_ENV=production`, public HTTPS URLs and two generated auth secrets.
3. Set `SPORTS_DATA_PROVIDER=nflverse`; configure The Odds API and Resend when those live features should operate. Add API-Sports only when that optional provider is selected.
4. Configure the GA4 measurement ID and social-login credentials. Register `https://superbowl.gg/api/auth/callback/google` in Google Cloud and assign `superbowl.gg` to the Telegram bot with BotFather `/setdomain`.
5. Add the SEMrush token only after the subscription has MCP API units.
6. For the live/editorial additive release, first take and verify a PostgreSQL backup. Deploy Worker (its pre-deploy step applies the additive migration and idempotent seed), then deploy Web. Confirm `/api/health` and the public live endpoint after both deployments.
7. Inspect migration, seed and integration logs.
8. Generate a Railway domain; connect `superbowl.gg` only after the deployment is healthy and update DNS.
9. Re-run the SEO predeploy comparison after DNS cutover.

Railway injects `RAILWAY_SERVICE_NAME`; the Docker command uses it to select the Web or Worker process without dashboard-only start-command overrides. The worker remains alive, logs job failures, and retries only when the durable success timestamp remains due. nflverse needs no credential. Missing credentials for optional providers skip their automatic jobs and reject manual sync requests explicitly; they never insert replacement data.

Local Docker validation requires a running Docker daemon. The equivalent production Next build can be run without a reachable database because all database-backed sitemap/leaderboard routes are dynamic.

## Live, markets, wallet and editorial gates

The seed creates `live.score`, `markets.read`, `wallet.connect`, `trading.polymarket.quotes`, `trading.dflow.quotes`, `trading.polymarket`, `trading.dflow`, `affiliate.draftkings` and `editorial.autoPublish` as disabled. Enable them independently only after their prerequisites and read/quote smoke tests pass. The public live API and game pages can serve existing scores while `live.score` is off; the worker opens the Polymarket sports socket only when the flag is on. Score freshness is based on the provider timestamp, not the HTTP response time. nflverse play-by-play arrives later than the live score.

`markets.read` requires manually verified game-to-market mappings and fresh provider quotes; market cards are informational, not guaranteed fills. A dedicated Reown project ID with a `superbowl.gg` origin allowlist is required before `wallet.connect`; do not reuse another site's project ID. dFlow Proof/KYC and provider eligibility are separate from wallet ownership. The implementation now includes client-signature, submission and read-only reconciliation paths; this does **not** establish production readiness or authorize a money test. Read [the trading launch runbook](trading-launch.md) and [the dated release report](releases/2026-10-03.md). All order gates remain fail-closed. `affiliate.draftkings` requires an approved referral code plus age, region and disclosure controls.

Builder credentials, the dFlow key, Solana RPC and fee-account configuration live only in server-side Railway variables for this project. They must never be copied into `NEXT_PUBLIC_*`, source files or a browser payload. Their presence does not authorize order execution; leave both trading flags off until the complete flow and owner-wallet smoke test are approved.

The dFlow quote route creates an unsigned indicative intent. Its separate prepare route validates synchronous v0 transaction bytes, expected USDC/outcome accounts, reviewed router programs, simulation and bounded costs; the wallet signs before the server broadcasts those exact bytes. Async execution, v1 encoding, arbitrary programs and app platform fees are unsupported and rejected. The legacy `KALSHI_FEE_ACCOUNT` is not used by this zero-platform-fee rail. Leave `trading.dflow` off until genuine NFL/Proof/quote smokes, program review and an explicitly approved owner-wallet test succeed. The Reown ID is public and is inlined at Docker build time through an explicit `ARG`, but `wallet.connect` stays off until the dedicated project's origin allowlist is verified.

Polymarket uses the official unified SDK, owner-controlled Deposit Wallets, encrypted L2 credentials and client-signed bounded FOK buy orders. Funding and trading approvals are completed at the provider; this release does not implement app-based funding, approval, sells or cancellations. Quote preparation is separately gated. Unknown submissions are retained and never retried or replaced automatically. See the launch runbook for authenticated edge location evidence, explicit allowed countries and approved-wallet activation.

The supplied DraftKings `/r/Prophed/US-DK` URL is a Refer-a-Friend link, not proof of a publisher/affiliate agreement. Do not publish it as a sitewide commercial placement or enable `affiliate.draftkings` without partner approval for website use, an approved offer, and trustworthy jurisdiction gating.

Hermes creates preview and recap jobs in the database. The external writer is the systemd timer in `deploy/systemd/`; it uses AGY only, never the local model or Codex, and requires the same `HERMES_PROJECT_SUPERBOWL_HMAC` in the local Hermes environment and the Web service. Start the timer only after the signed job API passes a smoke test. Leave `editorial.autoPublish` off until several submissions and fact-binding checks have been reviewed. The legacy weekly Superbowl seed is excluded from the shared Hermes Tue/Fri script; the other projects remain unchanged.

The project-level AI spend cap is €10/month for paid providers. The owner has selected AGY for this article workflow; do not fall back to a paid writer. Review an AGY pilot with `HERMES_EDITORIAL_MAX_JOBS=1` before enabling recurring publication. The runner prioritizes pending recaps over previews; `HERMES_EDITORIAL_JOB_ID` can target a single returned job for a pilot.

The comparison article `polymarket-vs-kalshi-vs-draftkings-nfl` is idempotently published by the seed. Review its dated provider statements whenever fees or geographic rules change. Never include `.env` files or the unrelated `social/queue/` files in a release.

## Alibaba production deploy (since 2026-11-30)

Production runs on the Alibaba Simple Application Server in Singapore (shared with other projects) as the
Compose project `clone-superbowl-gg` (`web`, `worker`, `postgres`). SSH from operator machines is restricted;
deploys run through Alibaba Cloud Assistant.

1. Push to `main` on GitHub (public repository).
2. On the server: clone `main`, `docker build --build-arg NEXT_PUBLIC_REOWN_PROJECT_ID=… --build-arg NEXT_PUBLIC_APP_URL=https://superbowl.gg -t sbgg/app:<sha>-pub .`
   (NEXT_PUBLIC_* values are inlined at build time; without the build args wallet connect is disabled.)
3. Back up `compose.private.json`, point `web`/`worker` at the new image, run
   `pnpm --filter @sbgg/db production:prepare` in a one-off `web` container, then `docker compose up -d --no-deps web worker`.
4. Purge the nginx microcache (`/var/cache/nginx/sbgg`) and the Cloudflare zone cache, because new builds change chunk names.

Edge and routing:
- nginx microcaches anonymous GET pages for 60 s (`X-Sbgg-Cache`); a Cloudflare Cache Rule does the same at the edge.
  Both bypass session cookies, `/api`, `/auth`, `/admin`, `/wallet`, `/settings`, RSC requests and `?ref=` links.
- Cloudflare Worker `sbgg-trading-geo` on `superbowl.gg/api/trading/*` adds the HMAC-signed visitor location.
- Polymarket geoblocks the Singapore IP; `TRADING_EGRESS_PROXY_URL` routes only `*.polymarket.com` through a
  locked-down proxy in Hong Kong (firewalled to the Singapore IP, Polymarket domains only).
- Inside the containers `superbowl.gg` resolves to the Docker host (`/etc/hosts`), so server-side self-requests
  bypass Cloudflare and the geo Worker.
- `INDEXNOW_KEY` is served at `/indexnow-key.txt`; the worker pings IndexNow for changed pages.
