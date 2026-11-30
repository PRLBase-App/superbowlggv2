# Superbowl.gg controlled trading launch

October 5 location-setup follow-up: [deployment/access evidence](releases/2026-10-05-geo-edge.md). The protected read-only operator probe is live on Railway. Cloudflare rejected first Worker creation with HTTP 403; no trusted edge or trading activation is claimed. Current granular Cloudflare roles require Workers-product Admin for initial creation, then Editor for ongoing updates, plus zone-scoped Workers Routes Write to attach the route. The earlier Scripts Edit recommendation alone was incomplete. No token was added to source or app runtime variables.

Latest October 4 follow-up: [public-rollout record](releases/2026-10-04-rollout.md). The owner has now approved public **application rollout**; the earlier pilot-only permission below is historical. `TRADING_{POLYMARKET,DFLOW}_ROLLOUT=PUBLIC` lifts only the app's pilot-wallet restriction, not flags, geo/KYC, provider availability or individual signatures. An actual Railway Web check returned `blocked: true` from Polymarket, so financial activation remains closed. `/api/trading/status` distinguishes observed availability from rollout permission; no money test is claimed. See the latest record for actual deployment/configuration evidence.

Updated 2026-10-03 UTC. **Deployed to Railway; quote/order gates closed. Not authorized for public orders or an owner-wallet money test.** Authentication, backup/isolated restore, additive migration, public reads, endpoint guards and zero-order reconciliation were verified in the [release report](releases/2026-10-03.md). This is an implementation/runbook, not an independent security audit or provider approval.

October 4 continuation: [new release/evidence record](releases/2026-10-04.md). Shared Prophed credentials/code/fee-account were confirmed identical without a secret transfer; the configured Polymarket builder is currently enabled with observed 0/0 bps. Its current enabled/rate/code checks are repeated before quotes and submissions. A generic EVM fee address is not a substitute for the signed builder code/profile payout (P8, refreshed Oct 4), wallet ownership or eligibility. dFlow's existing initialized USDC fee account was read-verified, but the zero-platform-fee sync rail does not use it. No financial activation or payout-wallet ownership is claimed.

The Worker now performs exact provider-derived NFL moneyline identity discovery with nullable source evidence; existing operator review/rejection is preserved. Five-row bounded Gamma pages avoid the observed 37 MB payload, successful identity refresh is every ten minutes, and incomplete discovery never bulk-retires mappings. Managed evidence older than thirty minutes or mismatched to the owned matchup/kickoff is rejected by visible cards and quote/submit. Public midpoint snapshots are **indicative**, not executable authenticated quotes. The current CLOB response's literal `mid` field is read without a missing-value zero default; sub-cent display precision is retained. dFlow Proof return now requests a fresh server verification; the redirect alone never sets VERIFIED. October 4 final production has **38 verified mappings / 19 games / 38 fresh indicative mappings**, zero wallet/connection/intent/order rows and all four quote/order flags off; both final services succeeded and mobile/read/auth guards passed. Current source timestamps, limitations, deployment IDs and rollback notes are in the October 4 report.

## Implemented scope

The launch rail is non-custodial **BUY only**, $1–$25 per intent, at most 50 bps slippage, with quotes expiring after 30 seconds. These are application limits, not measured provider fees or promises of fills. Polymarket uses pUSD and FOK orders; dFlow uses USDC for tokenized Kalshi markets on Solana. Direct Kalshi account trading is not implemented. dFlow is limited to one synchronous v0 route, six-decimal outcome tokens, no app platform fee and a separately disclosed 0.005 SOL network/rent-loss cap. Unverified or unsupported routes are rejected.

Polymarket's official authentication/Deposit Wallet flow and client-signed order preparation inform the implementation (sources P1–P4 below). Server credentials authenticate API calls and builder attribution; the server signer explicitly rejects every wallet-signing or transaction request. L2 credentials are AES-256-GCM encrypted with per-user/wallet/provider associated data. User keys are neither requested nor stored. Funding and trading approvals must be completed at Polymarket. No in-app deposits, approvals, sells, cancellation or redemption path is shipped.

dFlow Proof uses the provider's exact signed-message flow (D1); a return redirect is **not** successful KYC. Settings may cache a recent verification observation, but every quote, prepare and submit checks the live boolean verification endpoint (D2). That boolean does not establish age, country, or all legal eligibility. The age acknowledgement and geography checks are additional, and country allowlists require operator/provider review.

## API and state contract

| Provider | Flow |
| --- | --- |
| Polymarket | `POST /api/trading/polymarket/connect` → owner authentication signature → `PATCH` connect → quote → owner order signature → submit → reconcile |
| dFlow | verified Solana wallet → Proof/KYC → quote → prepare → wallet signature → submit → reconcile |
| Owned orders | `GET /api/trading/orders`; `POST /api/trading/orders/:id/reconcile` |
| Worker | HMAC-authenticated `POST /api/internal/trading/reconcile`; status reads only |
| Operator location probe | Independently HMAC-authenticated `POST /api/trading/geo/verify`; verifies the location signature only, no database/provider call or eligibility decision |

Wallet and trading mutations require an authenticated verified site account, same-origin requests, JSON body, an `Idempotency-Key` and durable throttling. Wallet proof challenges are single-use. Quote → prepare → submit must use the **same** idempotency key. A key is bound to one immutable financial intent; changing inputs requires a new quote, never a replacement for an unresolved order.

Submission atomically moves an unexpired `QUOTED` intent to `SUBMITTING` and records its deterministic provider identifier before sending. A per-user database lock prevents concurrent reservations and another unresolved order on the same wallet/provider. `ACCEPTED` means receipt by the provider/RPC, **not settlement**. Transport ambiguity becomes `UNKNOWN`. The worker and user status checks only observe; neither can post, retry or replace an order. Finalized chain evidence is required before `SETTLED`. `INCIDENT`, unknown or pending orders block replacements and need operator review. Revoking a wallet/provider connection does not cancel previously submitted orders and may require manual reconciliation at the provider after credentials are removed.

Polymarket checks mapped event/outcome, real fresh order book, explicit market and builder fees, account mode, balance, approvals, bounded signed price and observed all-in cost at quote and submit. Fees are not included in the protocol order signature and may change at matching (P5); the displayed fee bound is based on observed provider parameters, not a cryptographic guarantee against provider changes. Finalized receipt collateral debits above the recorded budget are marked `INCIDENT`.

dFlow checks exact signed message, owner/fee payer, mapped mint, mainnet RPC, active lookup tables, allowed programs/instructions, token authority, simulation deltas, recipient, budget, minimum output, blockhash lifetime and network cap. It repeats validation before broadcasting the same signed bytes. **Router allowlisting and simulation are not a complete program/IDL security audit.** A provider-reviewed router list and independent production review remain mandatory. Async routes and v1 transactions intentionally fail closed (D3/D4); no asynchronous order is guessed or proxied from PRLBase.

## Required configuration (names only; values must be isolated in Railway)

| Configuration | Requirement |
| --- | --- |
| `APP_URL`, `NEXT_PUBLIC_APP_URL` | `https://superbowl.gg`; don't derive production CSRF trust from request Host |
| `NEXT_PUBLIC_REOWN_PROJECT_ID` | Owner supplied `87a30ff2ca57a4a5c7ec610f14f5235b`; verify dedicated project and origin allowlist before enabling |
| `TRADING_CREDENTIALS_KEY` | Independent base64-encoded 32-byte AES key; no default |
| `TRADING_GEO_HMAC_KEY` | Separate base64-encoded 32-byte edge HMAC key; no default |
| `TRADING_POLYMARKET_COUNTRIES`, `TRADING_DFLOW_COUNTRIES` | Explicit reviewed uppercase country CSV; empty/unknown blocks |
| `POLYGON_RPC_URL` | Reviewed HTTPS Polygon RPC |
| `POLYMARKET_BUILDER_API_KEY`, `POLYMARKET_BUILDER_SECRET`, `POLYMARKET_BUILDER_PASSPHRASE`, `POLYMARKET_BUILDER_CODE` | Current Superbowl-specific server builder credentials/code; never public variables |
| `DFLOW_METADATA_API_BASE`, `DFLOW_TRADE_API_BASE`, `DFLOW_API_KEY` | Approved provider roots/key; no dev/demo fallback in production |
| `SOLANA_RPC_URL`, `DFLOW_ROUTER_PROGRAM_IDS` | Reviewed HTTPS mainnet RPC and exact program allowlist; no guessed default |
| `TRADING_RECONCILIATION_SECRET` | Separate 32+ character HMAC secret shared by Web/Worker |
| `TRADING_ALERT_BOT_TOKEN`, `TRADING_ALERT_CHAT_ID` | Optional dedicated operator alerts; no order payloads/secrets in messages |
| `TRADING_{POLYMARKET,DFLOW}_OWNER_TEST_REFERENCE`, `TRADING_{POLYMARKET,DFLOW}_APPROVED_WALLETS` | Recorded approved pilot evidence and exact allowed owner wallet(s); empty blocks all orders even if flags are enabled |

PRLBase was inspected read-only for Proof and operational patterns. Its legacy SDK, caller-controlled submit route and hard-coded fees were not copied. Builder/dFlow/Solana configuration was already present in Superbowl Railway when access was restored; this continuation **did not transfer or rotate Prophed secrets**, or establish builder/provider account approval. New isolated encryption/geo/reconciliation secrets were configured without logging values. The validated Polygon RPC was added to Web. Do not paste secrets into source, logs or browser payloads. This implementation does not use the legacy `KALSHI_FEE_ACCOUNT`.

## Trusted location evidence

Unsigned country/IP headers are never sufficient. A trusted edge must overwrite caller claims and supply `x-trading-geo` (base64url JSON of IP/country/region/timestamp) and `x-trading-geo-signature` (hex HMAC-SHA256). The signed message is:

```text
METHOD\nPATH\nIDEMPOTENCY_KEY\nENCODED_GEO
```

Maximum accepted timestamp skew is 30 seconds. Unknown countries and missing region evidence for restricted subregions fail closed. Polymarket's current new-position restrictions include Germany and the US (P6); approved-country configuration cannot override the conservative deny policy. Its live geoblock call from the server checks **server egress only**, not the user's location. Country policy must be reviewed before activation and when provider rules change.

`infra/trading-geo-worker.ts` is the prepared, **still undeployed** Cloudflare adapter using trusted `request.cf` metadata and the same HMAC protocol. It pins HTTPS superbowl.gg and uses a same-zone Route subrequest to preserve Railway's custom-domain TLS/Host routing; the CNAME target is not itself a public application hostname. The route is limited to `/api/trading/*`, with no DNS/email changes. Protocol tests and actual negative probe tests pass; positive live edge verification is pending the rejected Cloudflare creation permission. Configuration, sources, deployment IDs and rollback evidence are in the [October 5 follow-up](releases/2026-10-05-geo-edge.md). Do not enable quotes before the positive edge/forged/direct-origin tests pass, and do not bypass provider restrictions.

## Deployment and activation sequence

1. Authenticate and confirm the exact project/environment/service before every upload. Authentication was verified October 3; do not deploy the dirty original checkout.
2. Record current Web/Worker deployment IDs and flag states. Take a production PostgreSQL backup and verify a restore into an isolated destination; no destructive restore against the live service. Railway's backup guide distinguishes backup creation from a proven restore drill (R1). This release's logical backup/isolated PostgreSQL 18 restore was verified; protected recovery location/hash are in the report, not a substitute for a future pre-release backup.
3. Apply the additive migration/seed through the existing Worker pre-deploy command. New request-audit rows and `lastCheckedAt` preserve prior order history. This release applied its migration at `2026-10-03T22:27:34Z`; the new calendar's first publication used the actual seed time rather than a draft timestamp. Do not backdate newly published copy.
4. Deploy **Worker → Web** from the isolated release tree. This release is successful on both services; health, source-aware final-game API, SEO/mobile and auth/reconciliation checks passed. Both quote and order flags are **false**; existing read/live/wallet/editorial flags were preserved. Neither ordinary seed reruns nor code rollbacks may silently re-enable dFlow's formerly open order flag.
5. Configure/verify the dedicated Reown project, isolated credentials, genuine reviewed NFL mappings, trusted geo edge, allowed jurisdictions, RPC/programs, reconciliation secret and alerts. Neither environment names nor installed SDKs prove that these prerequisites have succeeded.
6. Enable read/wallet and separate quote flags only after genuine read/Proof/quote smokes pass. Do not treat the public NFL READ fixture or a development spot quote as a signed live order smoke.
7. Ask the owner for an **explicit** permitted-region, wallet and maximum-amount micro-trade approval. Record controlled pilot authorization, use only the approved wallet and re-disable the order flag after the pilot. Verify quote, signature, exact submit, finality, actual cost and reconciliation before any further activation. No live test is authorized or completed by this release.

Order flags `trading.polymarket` / `trading.dflow` and their approved-wallet gates are separate from `trading.polymarket.quotes` / `trading.dflow.quotes`. The seed does not overwrite existing flag values, so **inspect production states** rather than assuming reseeding disables previously enabled flags. DraftKings stays disabled pending verified website-use approval and trustworthy age/geo controls; the owner's supplied referral URL is not evidence of a completed partner agreement.

## Monitoring, impact and rollback

Observed production baseline: **zero wallets, credential connections, trade intents, external orders and market mappings** in the verified pre-release snapshot. The final DB read still has zero wallets/intents/orders/mappings and request audits; quotes/orders remain closed. Eleven production auth-guard/zero-order reconciliation smokes passed, and Worker observed healthy reconciliation. This is **not** an authenticated quote/sign/submit or live Proof/geo E2E. Fee revenue, actual fills, conversions and user outcomes remain unavailable. Acceptance targets (not achieved financial metrics): zero duplicated provider submissions, zero accepted tampered signatures/transactions, unknown submissions never automatically retried, correct fresh Proof/geo gates, and finalized reconciliations within the monitored operating window. Track pending/unknown age, failed reads, incidents, actual debit versus recorded budget and operator alerts once real data exists. The worker reads up to five pending orders after each due-job cycle; long upstream jobs can delay that cycle. Optional Telegram alerts are throttled to hourly per installation; a dedicated alert destination has not been configured by this release.

On incident, disable both order flags immediately; optionally disable quote/read flags as needed. Keep order/intent/audit history and the new read-only reconciler available until outstanding orders are resolved. Do not retry UNKNOWN transactions or delete audit records. Unlink/revoke does not cancel an on-chain/provider order. Roll back Web/Worker images only after considering pending reconciliation; retain the additive schema. Restore a verified backup only for a demonstrated data-loss issue with explicit review of the affected scope; ordinary code rollback does not require DB destruction. Plan an audited retention policy for request-audit rows separately; no automated audit deletion is implemented.

## Primary source ledger

All sources accessed **2026-10-03 UTC**; documentation is not a production account approval. No copied fee or program ID from a different app is treated as current configuration.

| ID | Source URL | Used evidence |
| --- | --- | --- |
| P1 | https://docs.polymarket.com/getting-started/typescript | Current unified SDK entry point |
| P2 | https://docs.polymarket.com/trading/wallets-auth | Owner/API authentication and Deposit Wallet model |
| P3 | https://docs.polymarket.com/trading/place-orders | Client signatures and order preparation |
| P4 | https://docs.polymarket.com/trading/manage-orders | Authenticated order/trade reads; current response shapes |
| P5 | https://docs.polymarket.com/trading/fees | Per-market match-time fees; not a blanket fixed stake fee |
| P6 | https://docs.polymarket.com/api-reference/geoblock | Provider current restriction list and IP-based check |
| P7 | https://docs.polymarket.com/resources/contracts | Polygon contracts including the pUSD collateral proxy |
| P8 | https://docs.polymarket.com/programs/builders/fees | Builder fee/attribution parameters |
| D1 | https://pond.dflow.net/proof/partner-integration | Exact Proof message, signature and return flow; primary Markdown inspected where browser rendering failed |
| D2 | https://pond.dflow.net/resources/proof-api/verify-address | Strict verification boolean endpoint |
| D3 | https://pond.dflow.net/resources/trading-api/order/order | Quote/transaction version, route and destination contract |
| D4 | https://pond.dflow.net/spot/trading/v1-migration-guide | v1 differs; launch explicitly requests v0 |
| D5 | https://pond.dflow.net/spot/recipes/platform-fees | Platform fee configuration, not a guessed PRLBase fee |
| D6 | https://pond.dflow.net/resources/trading-api/order/order-status | Provider execution-status semantics; async unsupported here |
| E1 | https://developers.cloudflare.com/workers/runtime-apis/request/ | Trusted edge `request.cf` metadata; example not deployed |
| R1 | https://docs.railway.com/guides/postgres-backups-restores | Backup/isolated restore verification guidance |
| S1 | https://github.com/solana-labs/solana/blob/master/sdk/src/genesis_config.rs | Mainnet genesis identity used by the validator |

Recorded real unauthenticated NFL READ responses, with exact source URLs/access timestamps, are in `apps/web/src/__tests__/fixtures/trading/polymarket-2026-10-03.json`. Synthetic signatures/accounts/RPC results are confined to test files. No production mock, random wallet, demo order, invented fee, volume, traffic or conversion result is returned by the application.
