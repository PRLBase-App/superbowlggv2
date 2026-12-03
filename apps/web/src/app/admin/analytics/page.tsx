import type { Metadata } from "next";
import { Activity, Clock3 } from "lucide-react";
import { prisma } from "@sbgg/db";
import { AdminPageHeader, AdminStatCard } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · Analytics" };

export const revalidate = 60;

function cutoff24h(): Date {
  return new Date(Date.now() - 86_400_000);
}

export default async function AdminAnalyticsPage() {
  const last24hCutoff = cutoff24h();
  const [total, byEvent, byPage, last24h] = await Promise.all([
    prisma.analyticsEvent.count(),
    prisma.analyticsEvent.groupBy({ by: ["event"], _count: true, orderBy: { _count: { event: "desc" } }, take: 15 }),
    prisma.analyticsEvent.groupBy({ by: ["page"], _count: true, orderBy: { _count: { page: "desc" } }, take: 15 }),
    prisma.analyticsEvent.count({ where: { createdAt: { gte: last24hCutoff } } }),
  ]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Telemetry"
        title="Analytics"
        description="First-party product events and top pages recorded in PostgreSQL."
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <AdminStatCard label="All Events" value={total} icon={<Activity className="h-5 w-5" aria-hidden="true" />} />
        <AdminStatCard label="Last 24 Hours" value={last24h} tone="primary" icon={<Clock3 className="h-5 w-5" aria-hidden="true" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-3 !p-5">
          <h2 className="font-display text-lg font-semibold text-brand-text">Top events</h2>
          <div className="divide-y divide-brand-border">
            {byEvent.length ? byEvent.map((e) => (
              <div key={e.event} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="font-mono text-xs font-medium text-brand-text">{e.event}</span>
                <span className="scoreboard-num font-semibold text-brand-primary">{e._count.toLocaleString("en-US")}</span>
              </div>
            )) : <p className="text-sm text-brand-muted">No events recorded yet.</p>}
          </div>
        </section>

        <section className="card space-y-3 !p-5">
          <h2 className="font-display text-lg font-semibold text-brand-text">Top pages</h2>
          <div className="divide-y divide-brand-border">
            {byPage.length ? byPage.map((p) => (
              <div key={p.page} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="truncate font-mono text-xs text-brand-text">{p.page}</span>
                <span className="scoreboard-num shrink-0 font-semibold text-brand-muted">{p._count.toLocaleString("en-US")}</span>
              </div>
            )) : <p className="text-sm text-brand-muted">No page views recorded yet.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
