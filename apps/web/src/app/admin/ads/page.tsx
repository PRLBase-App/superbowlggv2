import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { AdminPageHeader, AdminStatCard, AdminTableWrap } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · Ads" };

export const revalidate = 15;

export default async function AdminAdsPage() {
  const [campaigns, impressions, clicks] = await Promise.all([
    prisma.adCampaign.findMany({ include: { creatives: true }, orderBy: { createdAt: "desc" } }),
    prisma.adImpression.count(),
    prisma.adClick.count(),
  ]);
  const ctr = impressions > 0 ? `${((clicks / impressions) * 100).toFixed(2)}%` : "—";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Monetization"
        title="Advertising"
        description="Direct sponsorship campaigns and ad placements across HOME, GAME_PAGE, PREDICTION_FEED, LEADERBOARD and MARKETPLACE."
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Campaigns" value={campaigns.length} />
        <AdminStatCard label="Impressions" value={impressions} tone="primary" />
        <AdminStatCard label="Clicks (CTR)" value={clicks} sub={`CTR: ${ctr}`} tone="success" />
      </div>
      <AdminTableWrap label="Advertising campaigns">
        <table className="w-full min-w-[500px] text-sm">
          <thead className="bg-brand-surface2">
            <tr>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Campaign</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Advertiser</th>
              <th scope="col" className="table-head px-4 py-2.5 text-right">Creatives</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {campaigns.length ? campaigns.map((c) => (
              <tr key={c.id} className="hover:bg-brand-surface2/60">
                <td className="px-4 py-2.5 font-semibold text-brand-text">{c.name}</td>
                <td className="px-4 py-2.5 text-brand-muted">{c.advertiser}</td>
                <td className="scoreboard-num px-4 py-2.5 text-right text-brand-muted">{c.creatives.length}</td>
                <td className="px-4 py-2.5"><Badge tone={c.status === "ACTIVE" ? "green" : "slate"}>{c.status}</Badge></td>
              </tr>
            )) : (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-brand-muted">No direct ad campaigns configured yet.</td></tr>
            )}
          </tbody>
        </table>
      </AdminTableWrap>
    </div>
  );
}
