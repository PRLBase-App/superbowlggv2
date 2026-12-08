import type { Metadata } from "next";
import Link from "@/components/link";
import {
  Activity,
  BookOpenText,
  CandlestickChart,
  FilePlus2,
  Gift,
  Handshake,
  Megaphone,
  SearchCheck,
  Settings,
  Trophy,
  Users,
  WandSparkles,
} from "lucide-react";
import { prisma } from "@sbgg/db";
import { getAdminStats } from "@/lib/data";
import { Badge } from "@/components/ui";
import { AdminPageHeader, AdminStatCard, AdminTableWrap } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · Dashboard", description: "Superbowl.gg operator cockpit" };

export const revalidate = 30;

const CORE_FLAG_KEYS = [
  "affiliate",
  "trading.polymarket",
  "trading.polymarket.quotes",
  "markets.read",
  "live.score",
  "editorial.autoPublish",
];

export default async function AdminDashboardPage() {
  const [stats, flags, recentClicks, recentSyncs, recentAudits, activeOffersCount, publishedArticles, realOrdersCount, verifiedWalletsCount] = await Promise.all([
    getAdminStats(),
    prisma.featureFlag.findMany({ where: { key: { in: CORE_FLAG_KEYS } }, orderBy: { key: "asc" } }),
    prisma.affiliateClick.findMany({ include: { offer: true, partner: true }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.integrationSyncLog.findMany({ orderBy: { startedAt: "desc" }, take: 24 }),
    prisma.adminAuditLog.findMany({ include: { admin: true }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.affiliateOffer.count({ where: { status: "ACTIVE", partner: { active: true, approvedAt: { not: null } } } }),
    prisma.article.count({ where: { status: "PUBLISHED" } }),
    prisma.externalOrder.count(),
    prisma.connectedWallet.count({ where: { revokedAt: null, verifiedAt: { not: null } } }),
  ]);

  const latestSyncByType = [...new Map(recentSyncs.map((log) => [log.jobType, log])).values()].slice(0, 6);
  const failedSyncs = latestSyncByType.filter((log) => log.status === "FAILED").length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operator Cockpit"
        title="Dashboard"
        description="Live database metrics, monetization status, worker health and quick controls for superbowl.gg."
        actions={
          <>
            <Link href="/admin/trading" className="btn-primary min-h-10 inline-flex items-center gap-1.5 text-sm">
              <CandlestickChart className="h-4 w-4" aria-hidden="true" />
              Trading &amp; Bets
            </Link>
            <Link href="/admin/affiliate" className="btn-secondary min-h-10 inline-flex items-center gap-1.5 text-sm">
              <Handshake className="h-4 w-4" aria-hidden="true" />
              US Affiliates
            </Link>
            <Link href="/admin/articles/new" className="btn-secondary min-h-10 inline-flex items-center gap-1.5 text-sm">
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              New article
            </Link>
            <Link href="/admin/games" className="btn-secondary min-h-10 inline-flex items-center gap-1.5 text-sm">
              <Trophy className="h-4 w-4" aria-hidden="true" />
              Sync NFL
            </Link>
            <Link href="/admin/settings" className="btn-secondary min-h-10 inline-flex items-center gap-1.5 text-sm">
              <Settings className="h-4 w-4" aria-hidden="true" />
              Flags
            </Link>
          </>
        }
      />

      {/* Core Feature Flags & System Status Bar */}
      <section className="card !p-4" aria-label="Core feature flags status">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-brand-text">Live Feature Gates</h2>
          </div>
          <Link href="/admin/settings" className="text-xs font-semibold text-brand-primary hover:underline">
            Manage all flags →
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {flags.map((flag) => (
            <Link
              key={flag.id}
              href="/admin/settings"
              className="inline-flex items-center gap-2 rounded-xl border border-brand-border bg-brand-surface2 px-3 py-1.5 text-xs hover:border-brand-primary/50"
            >
              <span
                className={`h-2 w-2 rounded-full ${flag.enabled ? "bg-brand-success" : "bg-brand-muted/40"}`}
                aria-hidden="true"
              />
              <span className="font-mono font-medium text-brand-text">{flag.key}</span>
              <span className={`font-bold ${flag.enabled ? "text-brand-success" : "text-brand-muted"}`}>
                {flag.enabled ? "ON" : "OFF"}
              </span>
            </Link>
          ))}
          <Link
            href="/admin/games"
            className="inline-flex items-center gap-2 rounded-xl border border-brand-border bg-brand-surface2 px-3 py-1.5 text-xs hover:border-brand-primary/50"
          >
            <span className={`h-2 w-2 rounded-full ${failedSyncs > 0 ? "bg-brand-danger" : "bg-brand-success"}`} aria-hidden="true" />
            <span className="font-medium text-brand-text">Worker syncs</span>
            <span className={failedSyncs > 0 ? "font-bold text-brand-danger" : "font-bold text-brand-success"}>
              {failedSyncs > 0 ? `${failedSyncs} failed` : "Healthy"}
            </span>
          </Link>
        </div>
      </section>

      {/* Primary KPI Grid */}
      <section aria-label="Key metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          label="Registered Users"
          value={stats.users}
          sub={`DAU ${stats.dau} · WAU ${stats.wau} · MAU ${stats.mau}`}
          href="/admin/users"
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Affiliate Clicks"
          value={stats.clicks}
          sub={`${activeOffersCount} active offer${activeOffersCount === 1 ? "" : "s"} · ${stats.conversions} conv.`}
          href="/admin/affiliate"
          tone="primary"
          icon={<Handshake className="h-5 w-5" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Predictions"
          value={stats.predictions}
          sub={`${stats.games} active/upcoming NFL games`}
          href="/admin/predictions"
          tone="success"
          icon={<WandSparkles className="h-5 w-5" aria-hidden="true" />}
        />
        <AdminStatCard
          label="SEO & Content"
          value={publishedArticles}
          sub={`${stats.seoKeywords.toLocaleString("en-US")} tracked SEO keywords`}
          href="/admin/articles"
          tone="gold"
          icon={<BookOpenText className="h-5 w-5" aria-hidden="true" />}
        />
      </section>

      {/* Secondary KPI Strip */}
      <section aria-label="Secondary metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          label="Real-Money Bets"
          value={realOrdersCount}
          sub={`${verifiedWalletsCount} verified wallet${verifiedWalletsCount === 1 ? "" : "s"}`}
          href="/admin/trading"
          tone="primary"
          icon={<CandlestickChart className="h-4 w-4" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Rewards Redemptions"
          value={stats.redemptions}
          href="/admin/marketplace"
          icon={<Gift className="h-4 w-4" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Ad Impressions"
          value={stats.impressions}
          href="/admin/ads"
          icon={<Megaphone className="h-4 w-4" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Tracked SEO Keywords"
          value={stats.seoKeywords}
          href="/admin/seo"
          icon={<SearchCheck className="h-4 w-4" aria-hidden="true" />}
        />
      </section>

      {/* Operational Feeds */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Recent Users */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-brand-text">Recent users</h2>
            <Link href="/admin/users" className="text-xs font-semibold text-brand-primary hover:underline">View all →</Link>
          </div>
          <AdminTableWrap label="Recent users">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-brand-surface2">
                <tr>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">User</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Role</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">Picks</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {stats.recentUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-brand-surface2/60">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-brand-text">{u.name ?? "—"}</p>
                      <p className="text-xs text-brand-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={u.role === "SUPER_ADMIN" ? "gold" : u.role === "ADMIN" ? "blue" : "slate"}>{u.role}</Badge>
                    </td>
                    <td className="scoreboard-num px-4 py-2.5 text-right">{u._count.predictions}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-brand-muted">
                      {new Date(u.createdAt).toLocaleDateString("en-US")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminTableWrap>
        </section>

        {/* Recent Affiliate Clicks */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-brand-text">Recent affiliate clicks</h2>
            <Link href="/admin/affiliate" className="text-xs font-semibold text-brand-primary hover:underline">Manage partners →</Link>
          </div>
          <AdminTableWrap label="Recent affiliate clicks">
            {recentClicks.length ? (
              <table className="w-full min-w-[440px] text-sm">
                <thead className="bg-brand-surface2">
                  <tr>
                    <th scope="col" className="table-head px-4 py-2.5 text-left">Partner / Offer</th>
                    <th scope="col" className="table-head px-4 py-2.5 text-left">Geo</th>
                    <th scope="col" className="table-head px-4 py-2.5 text-left">Placement</th>
                    <th scope="col" className="table-head px-4 py-2.5 text-right">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {recentClicks.map((click) => (
                    <tr key={click.id} className="hover:bg-brand-surface2/60">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-brand-text">{click.partner?.name ?? "—"}</p>
                        <p className="text-xs text-brand-muted">{click.offer?.slug ?? "—"}</p>
                      </td>
                      <td className="px-4 py-2.5 text-xs font-semibold text-brand-text">{click.country ?? "—"}</td>
                      <td className="px-4 py-2.5 text-xs text-brand-muted">{click.placementKey ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-brand-muted">
                        {click.createdAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-6 text-center text-sm text-brand-muted">
                No affiliate clicks recorded yet.{" "}
                <Link href="/admin/affiliate" className="font-semibold text-brand-primary hover:underline">
                  Activate your first US partner →
                </Link>
              </div>
            )}
          </AdminTableWrap>
        </section>
      </div>

      {/* Bottom row: Worker Sync Health & Recent Audit Log */}
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card space-y-3 !p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-brand-text">Latest worker syncs</h2>
            <Link href="/admin/games" className="text-xs font-semibold text-brand-primary hover:underline">Trigger sync →</Link>
          </div>
          {latestSyncByType.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {latestSyncByType.map((log) => (
                <div key={log.id} className="rounded-xl border border-brand-border bg-brand-surface2 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-brand-text">{log.jobType.replaceAll("_", " ")}</span>
                    <Badge tone={log.status === "SUCCESS" ? "green" : log.status === "FAILED" ? "red" : "gold"}>{log.status}</Badge>
                  </div>
                  <p className="mt-1 text-brand-muted">
                    {log.itemsProcessed} items · {log.startedAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-brand-muted">No worker sync runs logged yet.</p>
          )}
        </section>

        <section className="card space-y-3 !p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-brand-text">Recent admin actions</h2>
            <Link href="/admin/audit-log" className="text-xs font-semibold text-brand-primary hover:underline">Full audit log →</Link>
          </div>
          {recentAudits.length ? (
            <ul className="divide-y divide-brand-border text-xs">
              {recentAudits.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <Badge tone="blue">{entry.action}</Badge>
                    <p className="mt-1 truncate text-brand-muted">{entry.admin.email}</p>
                  </div>
                  <span className="shrink-0 text-brand-muted">
                    {entry.createdAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-brand-muted">No admin actions recorded yet.</p>
          )}
        </section>
      </div>

      <p className="text-xs text-brand-muted">All figures come directly from the live production PostgreSQL database.</p>
    </div>
  );
}
