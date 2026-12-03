import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { AdminTableActions } from "@/components/admin-table-actions";
import { AdminOfferForm } from "@/components/admin-offer-form";
import { AdminPageHeader, AdminStatCard, AdminTableWrap } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · Rewards Store" };

export const revalidate = 15;

export default async function AdminMarketplacePage() {
  const [offers, categories] = await Promise.all([
    prisma.marketplaceOffer.findMany({ include: { category: true, _count: { select: { redemptions: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.marketplaceCategory.findMany(),
  ]);
  const activeCount = offers.filter((o) => o.status === "ACTIVE").length;
  const totalRedemptions = offers.reduce((sum, o) => sum + o._count.redemptions, 0);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Monetization & Retention"
        title="Rewards Store"
        description="Create coin-redeemable rewards, promo codes and partner perks for active Pick'em predictors."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Total Offers" value={offers.length} />
        <AdminStatCard label="Active Offers" value={activeCount} tone="success" />
        <AdminStatCard label="Total Redemptions" value={totalRedemptions} tone="gold" />
      </div>

      <AdminOfferForm categories={categories.map((c) => ({ id: c.id, name: c.name }))} />

      <AdminTableWrap label="Rewards store offers">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-brand-surface2">
            <tr>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Offer</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Category</th>
              <th scope="col" className="table-head px-4 py-2.5 text-right">Price</th>
              <th scope="col" className="table-head px-4 py-2.5 text-right">Redemptions</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {offers.map((o) => (
              <tr key={o.id} className="hover:bg-brand-surface2/60">
                <td className="px-4 py-2.5 font-semibold text-brand-text">{o.title}</td>
                <td className="px-4 py-2.5 text-brand-muted">{o.category?.name ?? "—"}</td>
                <td className="scoreboard-num px-4 py-2.5 text-right text-brand-gold">{o.coinPrice.toLocaleString("en-US")}</td>
                <td className="scoreboard-num px-4 py-2.5 text-right">{o._count.redemptions}</td>
                <td className="px-4 py-2.5"><Badge tone={o.status === "ACTIVE" ? "green" : o.status === "PAUSED" ? "gold" : "slate"}>{o.status}</Badge></td>
                <td className="px-4 py-2.5">
                  <AdminTableActions
                    actions={[
                      ...(o.status === "ACTIVE" ? [{ label: "Pause", action: "offer.toggle", payload: { offerId: o.id, status: "PAUSED" } }] : [{ label: "Activate", action: "offer.toggle", payload: { offerId: o.id, status: "ACTIVE" } }]),
                      { label: "Archive", action: "offer.toggle", payload: { offerId: o.id, status: "ARCHIVED" }, confirm: `Archive "${o.title}"?` },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableWrap>
    </div>
  );
}
