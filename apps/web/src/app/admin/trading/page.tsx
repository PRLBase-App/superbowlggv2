import type { Metadata } from "next";
import Link from "@/components/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CandlestickChart,
  CheckCircle2,
  Coins,
  ExternalLink,
  FileSpreadsheet,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { AdminPageHeader, AdminStatCard, AdminTableWrap } from "@/components/admin-ui";
import { rolloutMode } from "@/lib/trading/policy";
import { observedPolyBuilder, type ObservedBuilder } from "@/lib/trading/polymarket-builder";
import { polymarketServerAvailability } from "@/lib/trading/readiness";

export const metadata: Metadata = {
  title: "Admin · Trading & Bets",
  description: "Live Polymarket and dFlow betting activity, wallets, quotes, orders and builder payout configuration",
};

export const dynamic = "force-dynamic";

function maskBuilderCode(code: string | undefined): string {
  if (!code || code.length < 14) return "Not configured";
  return `${code.slice(0, 8)}…${code.slice(-6)}`;
}

function usdFromMicros(micros: string | null | undefined): string {
  if (!micros) return "—";
  const parsed = Number(micros);
  if (!Number.isFinite(parsed)) return "—";
  return `$${(parsed / 1_000_000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function usdAmount(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function orderTone(status: string): "green" | "blue" | "gold" | "red" | "slate" {
  if (status === "SETTLED" || status === "FILLED" || status === "CONFIRMED" || status === "COMPLETED") return "green";
  if (status === "ACCEPTED" || status === "SUBMITTED" || status === "PROCESSING") return "blue";
  if (status === "SUBMITTING" || status === "QUOTED" || status === "AWAITING_SIGNATURE" || status === "PENDING") return "gold";
  if (status === "FAILED" || status === "REJECTED" || status === "UNKNOWN" || status === "INCIDENT") return "red";
  return "slate";
}

async function safeObservedBuilder(): Promise<{ builder: ObservedBuilder | null; error: string | null }> {
  try {
    return { builder: await observedPolyBuilder(), error: null };
  } catch (caught) {
    return { builder: null, error: caught instanceof Error ? caught.message : "Builder status unavailable" };
  }
}

export default async function AdminTradingPage() {
  const [
    verifiedWalletsCount,
    polyConnectionsCount,
    totalIntentsCount,
    totalOrdersCount,
    ordersByStatus,
    submittedVolumeAgg,
    recentOrders,
    recentIntents,
    recentOps,
    recentWallets,
    flags,
    serverAvailability,
    builderCheck,
  ] = await Promise.all([
    prisma.connectedWallet.count({ where: { revokedAt: null, verifiedAt: { not: null } } }),
    prisma.tradingConnection.count({ where: { provider: "POLYMARKET", revokedAt: null, eligibilityStatus: "CONNECTED" } }),
    prisma.tradeIntent.count(),
    prisma.externalOrder.count(),
    prisma.externalOrder.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.tradeIntent.aggregate({
      where: { orders: { some: { status: { in: ["ACCEPTED", "SETTLED", "FILLED", "SUBMITTING", "UNKNOWN"] } } } },
      _sum: { maxLoss: true },
    }),
    prisma.externalOrder.findMany({
      orderBy: { submittedAt: "desc" },
      take: 50,
      include: {
        intent: {
          include: {
            user: { select: { email: true, name: true } },
            game: { select: { id: true, awayTeam: { select: { abbreviation: true } }, homeTeam: { select: { abbreviation: true } } } },
            mapping: { select: { label: true } },
          },
        },
      },
    }),
    prisma.tradeIntent.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        user: { select: { email: true, name: true } },
        game: { select: { id: true, awayTeam: { select: { abbreviation: true } }, homeTeam: { select: { abbreviation: true } } } },
        mapping: { select: { label: true } },
        orders: { select: { id: true, status: true }, take: 1, orderBy: { submittedAt: "desc" } },
      },
    }),
    prisma.fundsOperation.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { user: { select: { email: true, name: true } } },
    }),
    prisma.connectedWallet.findMany({
      where: { revokedAt: null, verifiedAt: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: {
        user: { select: { email: true, name: true } },
        tradingConnections: { where: { revokedAt: null }, select: { provider: true, eligibilityStatus: true } },
      },
    }),
    prisma.featureFlag.findMany({
      where: { key: { in: ["markets.read", "wallet.connect", "trading.polymarket", "trading.polymarket.quotes", "trading.dflow", "trading.dflow.quotes"] } },
      orderBy: { key: "asc" },
    }),
    polymarketServerAvailability(),
    safeObservedBuilder(),
  ]);

  const statusCounts = new Map(ordersByStatus.map((row) => [row.status, row._count._all]));
  const incidentCount = (statusCounts.get("UNKNOWN") ?? 0) + (statusCounts.get("INCIDENT") ?? 0) + (statusCounts.get("SUBMITTING") ?? 0);
  const activeOrSettledCount = (statusCounts.get("ACCEPTED") ?? 0) + (statusCounts.get("SETTLED") ?? 0) + (statusCounts.get("FILLED") ?? 0);
  const totalVolumeUsd = submittedVolumeAgg._sum.maxLoss ?? 0;

  const builderCode = process.env.POLYMARKET_BUILDER_CODE;
  const makerBps = builderCheck.builder ? Math.round(builderCheck.builder.maker * 10_000) : null;
  const takerBps = builderCheck.builder ? Math.round(builderCheck.builder.taker * 10_000) : null;
  const zeroFeeWarning = builderCheck.builder !== null && makerBps === 0 && takerBps === 0;
  const polyRollout = rolloutMode("POLYMARKET");

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Real-Money Trading & Payouts"
        title="Trading & Bets"
        description="Track every real-money Polymarket and dFlow order, quote, connected wallet, approval and withdrawal on superbowl.gg."
        actions={
          <>
            <a
              href="https://polymarket.com/settings?tab=builder"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary inline-flex min-h-10 items-center gap-1.5 text-sm"
            >
              <span>Polymarket Builder Settings</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href="https://builders.polymarket.com"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary inline-flex min-h-10 items-center gap-1.5 text-sm"
            >
              <span>Builder Leaderboard</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <Link href="/admin/predictions" className="btn-secondary inline-flex min-h-10 items-center text-sm">
              Free Pick&apos;em →
            </Link>
          </>
        }
      />

      {/* Builder Revenue & Infrastructure Health Cards */}
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card space-y-3 !p-5" aria-label="Polymarket builder payout configuration">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-brand-text">
              <Coins className="h-4 w-4 text-brand-gold" aria-hidden="true" />
              Polymarket Builder Revenue &amp; Payouts
            </h2>
            <Badge tone={builderCheck.builder ? (zeroFeeWarning ? "gold" : "green") : "red"}>
              {builderCheck.builder ? (zeroFeeWarning ? "Enabled · 0 bps" : "Enabled · Earning") : "Unavailable"}
            </Badge>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-brand-border bg-brand-surface2/60 p-3 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-brand-muted">Builder Code</dt>
              <dd className="mt-0.5 font-mono font-semibold text-brand-text">{maskBuilderCode(builderCode)}</dd>
            </div>
            <div>
              <dt className="text-brand-muted">Maker / Taker Fee</dt>
              <dd className="scoreboard-num mt-0.5 font-bold text-brand-text">
                {makerBps !== null && takerBps !== null ? `${makerBps} / ${takerBps} bps` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-brand-muted">Rollout Mode</dt>
              <dd className="mt-0.5 font-semibold text-brand-text">{polyRollout}</dd>
            </div>
          </dl>

          {zeroFeeWarning ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-brand-gold/50 bg-brand-gold/10 p-3 text-xs text-brand-text" role="alert">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Builder fee is currently 0 / 0 bps — you earn $0 per trade right now.</p>
                <p className="text-brand-muted">
                  Open <a href="https://polymarket.com/settings?tab=builder" target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-primary underline">Polymarket Builder Settings</a> on the Polymarket account that owns this shared Prophed / PRLBase builder code and configure your taker fee (up to 100 bps = 1%) and maker fee (up to 50 bps = 0.5%).
                </p>
              </div>
            </div>
          ) : builderCheck.error ? (
            <p className="rounded-xl border border-brand-danger/40 bg-brand-danger/10 p-3 text-xs text-brand-danger">
              {builderCheck.error}
            </p>
          ) : (
            <p className="flex items-center gap-2 text-xs text-brand-success">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Builder attribution is active. Fees and weekly USDC rewards settle directly to the Polymarket Builder profile that owns this code.
            </p>
          )}

          <p className="text-xs text-brand-muted">
            <strong>Where payouts go:</strong> Superbowl.gg attaches the shared Prophed / PRLBase Polymarket Builder code to every signed order. Builder fees and weekly USDC volume rewards pay out to the payout wallet configured on that Polymarket Builder profile — never held on superbowl.gg.
          </p>
        </section>

        <section className="card space-y-3 !p-5" aria-label="Trading server availability and feature gates">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-brand-text">
              <ShieldAlert className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              Live Trading Gates &amp; Server Egress
            </h2>
            <Badge tone={serverAvailability.status === "ALLOWED" ? "green" : serverAvailability.status === "RESTRICTED" ? "red" : "gold"}>
              Egress: {serverAvailability.status}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-2">
            {flags.map((flag) => (
              <Link
                key={flag.id}
                href="/admin/settings"
                className="inline-flex items-center gap-2 rounded-xl border border-brand-border bg-brand-surface2 px-3 py-1.5 text-xs hover:border-brand-primary/50"
              >
                <span className={`h-2 w-2 rounded-full ${flag.enabled ? "bg-brand-success" : "bg-brand-muted/40"}`} aria-hidden="true" />
                <span className="font-mono font-medium text-brand-text">{flag.key}</span>
                <span className={flag.enabled ? "font-bold text-brand-success" : "font-bold text-brand-muted"}>
                  {flag.enabled ? "ON" : "OFF"}
                </span>
              </Link>
            ))}
          </div>

          {serverAvailability.status !== "ALLOWED" ? (
            <div className="rounded-xl border border-brand-danger/40 bg-brand-danger/10 p-3 text-xs text-brand-text">
              <p className="font-semibold text-brand-danger">
                Polymarket server check returned {serverAvailability.status}
              </p>
              <p className="mt-1 text-brand-muted">
                {serverAvailability.status === "UNKNOWN"
                  ? "This server timed out or could not reach polymarket.com/api/geoblock within 7 seconds. While UNKNOWN, the in-app trade panel hides order buttons as a fail-closed safety guard."
                  : "Polymarket currently blocks order submission from this server's outbound IP region. Route trading egress through a Polymarket-permitted region to enable in-app orders."}
              </p>
            </div>
          ) : (
            <p className="text-xs text-brand-muted">
              Server egress check passed at {new Date(serverAvailability.observedAt).toLocaleTimeString("en-US")} UTC. Individual user eligibility (verified non-restricted country, 21+, wallet signature) is still checked per order.
            </p>
          )}
        </section>
      </div>

      {/* Primary KPI Grid */}
      <section aria-label="Trading KPIs" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          label="Real-Money Orders"
          value={totalOrdersCount}
          sub={`${activeOrSettledCount} accepted/settled · ${incidentCount} needing review`}
          tone={incidentCount > 0 ? "danger" : "primary"}
          icon={<CandlestickChart className="h-5 w-5" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Order Volume (Max Cap)"
          value={usdAmount(totalVolumeUsd)}
          sub="Sum of quoted spend caps on submitted orders"
          tone="gold"
          icon={<Coins className="h-5 w-5" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Trade Quotes Created"
          value={totalIntentsCount}
          sub="Shows funnel drop-off before signing"
          icon={<FileSpreadsheet className="h-5 w-5" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Verified Wallets"
          value={verifiedWalletsCount}
          sub={`${polyConnectionsCount} linked Polymarket Deposit Wallet${polyConnectionsCount === 1 ? "" : "s"}`}
          tone="success"
          icon={<Wallet className="h-5 w-5" aria-hidden="true" />}
        />
      </section>

      {/* Real-Money Orders Table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-brand-text">Recent Real-Money Orders</h2>
            <p className="text-xs text-brand-muted">Submitted Polymarket and dFlow orders (distinct from free Pick&apos;em predictions).</p>
          </div>
          <Badge tone="slate">{recentOrders.length} shown</Badge>
        </div>
        <AdminTableWrap label="Recent real-money orders">
          {recentOrders.length ? (
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-brand-surface2">
                <tr>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">User</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Game &amp; Market</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Provider</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">Max Spend</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Order ID</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-brand-surface2/60">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-brand-text">{order.intent.user.name ?? "—"}</p>
                      <p className="text-xs text-brand-muted">{order.intent.user.email}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      <Link href={`/games/${order.intent.game.id}`} className="font-medium text-brand-primary hover:underline">
                        {order.intent.game.awayTeam.abbreviation} @ {order.intent.game.homeTeam.abbreviation}
                      </Link>
                      <p className="text-xs text-brand-muted">{order.intent.mapping.label}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone="blue">{order.intent.provider}</Badge>
                    </td>
                    <td className="scoreboard-num px-4 py-2.5 text-right font-semibold text-brand-text">
                      {usdAmount(order.intent.maxLoss)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={orderTone(order.status)}>{order.status}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-brand-muted">
                      {order.providerOrderId ? `${order.providerOrderId.slice(0, 10)}…` : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-brand-muted">
                      {order.submittedAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="p-6 text-center text-sm text-brand-muted">
              No real-money orders have been submitted yet. When a user signs and submits a Polymarket or dFlow bet on superbowl.gg, it will appear here immediately.
            </div>
          )}
        </AdminTableWrap>
      </section>

      {/* Trade Quotes & Funds Operations Side-by-Side */}
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-brand-text">Recent Trade Quotes (Intents)</h2>
          <AdminTableWrap label="Recent trade quotes">
            {recentIntents.length ? (
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-brand-surface2">
                  <tr>
                    <th scope="col" className="table-head px-4 py-2.5 text-left">User / Market</th>
                    <th scope="col" className="table-head px-4 py-2.5 text-right">Budget</th>
                    <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
                    <th scope="col" className="table-head px-4 py-2.5 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {recentIntents.map((intent) => (
                    <tr key={intent.id} className="hover:bg-brand-surface2/60">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-brand-text">{intent.mapping.label}</p>
                        <p className="text-xs text-brand-muted">
                          {intent.game.awayTeam.abbreviation} @ {intent.game.homeTeam.abbreviation} · {intent.user.email}
                        </p>
                      </td>
                      <td className="scoreboard-num px-4 py-2.5 text-right font-semibold">{usdAmount(intent.maxLoss)}</td>
                      <td className="px-4 py-2.5"><Badge tone={orderTone(intent.status)}>{intent.status}</Badge></td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-brand-muted">
                        {intent.createdAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-6 text-center text-sm text-brand-muted">No trade quotes requested yet.</div>
            )}
          </AdminTableWrap>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-brand-text">Wallet Approvals &amp; Withdrawals</h2>
          <AdminTableWrap label="Recent funds operations">
            {recentOps.length ? (
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-brand-surface2">
                  <tr>
                    <th scope="col" className="table-head px-4 py-2.5 text-left">Operation</th>
                    <th scope="col" className="table-head px-4 py-2.5 text-right">Amount</th>
                    <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
                    <th scope="col" className="table-head px-4 py-2.5 text-right">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {recentOps.map((op) => (
                    <tr key={op.id} className="hover:bg-brand-surface2/60">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-brand-text">{op.kind === "WITHDRAW" ? "Bridge Withdrawal" : "Enable Trading Approval"}</p>
                        <p className="text-xs text-brand-muted">{op.user.email}</p>
                      </td>
                      <td className="scoreboard-num px-4 py-2.5 text-right font-semibold">{usdFromMicros(op.amountMicros)}</td>
                      <td className="px-4 py-2.5">
                        <Badge tone={orderTone(op.bridgeStatus ?? op.status)}>{op.bridgeStatus ?? op.status}</Badge>
                        {op.transactionHash ? (
                          <a href={`https://polygonscan.com/tx/${op.transactionHash}`} target="_blank" rel="noopener noreferrer" className="ml-2 text-xs text-brand-primary underline">
                            tx
                          </a>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-brand-muted">
                        {op.createdAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-6 text-center text-sm text-brand-muted">No wallet approvals or withdrawals recorded yet.</div>
            )}
          </AdminTableWrap>
        </section>
      </div>

      {/* Connected Wallets */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-brand-text">Recently Verified Wallets</h2>
        <AdminTableWrap label="Recently verified wallets">
          {recentWallets.length ? (
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-brand-surface2">
                <tr>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">User</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Chain</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Address</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Polymarket</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">Linked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {recentWallets.map((w) => {
                  const polyConn = w.tradingConnections.find((conn) => conn.provider === "POLYMARKET");
                  return (
                    <tr key={w.id} className="hover:bg-brand-surface2/60">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-brand-text">{w.user.name ?? "—"}</p>
                        <p className="text-xs text-brand-muted">{w.user.email}</p>
                      </td>
                      <td className="px-4 py-2.5"><Badge tone="slate">{w.chain}</Badge></td>
                      <td className="px-4 py-2.5 font-mono text-xs text-brand-text">
                        {w.address.slice(0, 8)}…{w.address.slice(-6)}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={polyConn?.eligibilityStatus === "CONNECTED" ? "green" : "slate"}>
                          {polyConn?.eligibilityStatus ?? "NOT LINKED"}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-brand-muted">
                        {w.createdAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="p-6 text-center text-sm text-brand-muted">No verified user wallets connected yet.</div>
          )}
        </AdminTableWrap>
      </section>
    </div>
  );
}
