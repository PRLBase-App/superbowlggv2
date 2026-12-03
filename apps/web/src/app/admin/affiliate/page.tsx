import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { AdminTableActions } from "@/components/admin-table-actions";
import { AdminAffiliateManager } from "@/components/admin-affiliate-manager";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Admin · Affiliate" };

export const revalidate = 15;

export default async function AdminAffiliatePage() {
  const [clicks, conversions, offers, partners, affiliateFlag, sessionUser] = await Promise.all([
    prisma.affiliateClick.findMany({ include: { offer: true, partner: true }, orderBy: { createdAt: "desc" }, take: 60 }),
    prisma.affiliateConversion.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    prisma.affiliateOffer.findMany({ include: { partner: true }, orderBy: { createdAt: "desc" } }),
    prisma.affiliatePartner.findMany({ include: { _count: { select: { offers: true, clicks: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.featureFlag.findUnique({ where: { key: "affiliate" }, select: { enabled: true } }),
    getSessionUser(),
  ]);
  const isSuperAdmin = sessionUser?.role === "SUPER_ADMIN";

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-text">Affiliate &amp; US Partner Monetization</h1>
          <p className="mt-1 text-sm leading-6 text-brand-muted">Fail-closed workflow: a partner contract must be explicitly approved before any offer can appear or redirect. Revoking approval pauses active offers.</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge tone={affiliateFlag?.enabled ? "green" : "slate"}>
            Affiliate flag: {affiliateFlag?.enabled ? "ENABLED" : "DISABLED"}
          </Badge>
          {isSuperAdmin ? (
            <AdminTableActions
              actions={[{ label: affiliateFlag?.enabled ? "Disable flag" : "Enable flag", action: "featureFlag.set", payload: { key: "affiliate", enabled: !affiliateFlag?.enabled } }]}
            />
          ) : null}
        </div>
      </div>

      <AdminAffiliateManager isSuperAdmin={isSuperAdmin} />
      <section>
        <h2 className="font-display mb-3 text-lg font-semibold">Partner approvals</h2>
        <div className="overflow-x-auto rounded-xl border border-brand-border"><table className="w-full text-sm"><thead className="bg-brand-surface"><tr><th className="table-head px-4 py-2.5">Partner</th><th className="table-head px-4 py-2.5">Offers / clicks</th><th className="table-head px-4 py-2.5">Contract</th><th className="table-head px-4 py-2.5">Action</th></tr></thead><tbody className="divide-y divide-brand-border">{partners.map(partner => <tr key={partner.id}><td className="px-4 py-2.5"><span className="font-medium text-brand-text">{partner.name}</span><p className="text-xs text-brand-muted">{partner.website ?? "No website recorded"}</p></td><td className="px-4 py-2.5 text-brand-muted">{partner._count.offers} / {partner._count.clicks}</td><td className="px-4 py-2.5"><Badge tone={partner.approvedAt ? "green" : "red"}>{partner.approvedAt ? `Approved ${partner.approvedAt.toLocaleDateString()}` : "Not approved"}</Badge></td><td className="px-4 py-2.5"><AdminTableActions actions={[{ label: partner.approvedAt ? "Revoke" : "Approve contract", action: "affiliate.partnerApproval", payload: { partnerId: partner.id, approved: !partner.approvedAt } }]} /></td></tr>)}</tbody></table></div>
      </section>
      <section>
        <h2 className="font-display mb-3 text-lg font-semibold">Offers</h2>
        <div className="overflow-x-auto rounded-xl border border-brand-border">
          <table className="w-full text-sm">
            <thead className="bg-brand-surface"><tr><th className="table-head px-4 py-2.5">Offer</th><th className="table-head px-4 py-2.5">Partner</th><th className="table-head px-4 py-2.5">Compliance</th><th className="table-head px-4 py-2.5">Status</th><th className="table-head px-4 py-2.5">Action</th></tr></thead>
            <tbody className="divide-y divide-brand-border">
              {offers.map((o) => (
                <tr key={o.id} className="hover:bg-brand-surface">
                  <td className="px-4 py-2.5 font-medium text-brand-text">{o.title}</td>
                  <td className="px-4 py-2.5 text-brand-muted">{o.partner?.name ?? "—"}</td>
                  <td className="px-4 py-2.5 text-brand-muted">{o.category} · {o.minimumAge ? `${o.minimumAge}+` : "no age rule"}<br />{o.geoRestrictions ? "geo rules set" : "no geo rules"}</td>
                  <td className="px-4 py-2.5"><Badge tone={o.status === "ACTIVE" ? "green" : "slate"}>{o.status}</Badge></td>
                  <td className="px-4 py-2.5"><AdminTableActions actions={[...(o.status === "ACTIVE" ? [{ label: "Pause", action: "affiliate.offerStatus", payload: { offerId: o.id, status: "PAUSED" } }] : [{ label: "Activate", action: "affiliate.offerStatus", payload: { offerId: o.id, status: "ACTIVE" } }]), { label: "Archive", action: "affiliate.offerStatus", payload: { offerId: o.id, status: "ARCHIVED" } }]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2 className="font-display mb-3 text-lg font-semibold">Recent clicks ({clicks.length})</h2>
        <div className="overflow-x-auto rounded-xl border border-brand-border">
          <table className="w-full text-sm">
            <thead className="bg-brand-surface"><tr><th className="table-head px-4 py-2.5">Offer</th><th className="table-head px-4 py-2.5">Country</th><th className="table-head px-4 py-2.5">Device</th><th className="table-head px-4 py-2.5">UTM</th><th className="table-head px-4 py-2.5 text-right">When</th></tr></thead>
            <tbody className="divide-y divide-brand-border">
              {clicks.map((c) => (
                <tr key={c.id} className="hover:bg-brand-surface">
                  <td className="px-4 py-2.5 text-brand-muted">{c.offer?.title ?? c.partner?.name ?? "—"}</td>
                  <td className="px-4 py-2.5 text-brand-muted">{c.country ?? "—"}</td>
                  <td className="px-4 py-2.5 text-brand-muted">{c.device ?? "—"}</td>
                  <td className="px-4 py-2.5 text-brand-muted">{c.utmCampaign ?? "—"}</td>
                  <td className="px-4 py-2.5 text-right text-brand-muted">{c.createdAt.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2 className="font-display mb-3 text-lg font-semibold">Conversions ({conversions.length})</h2>
        <div className="overflow-x-auto rounded-xl border border-brand-border">
          <table className="w-full text-sm">
            <thead className="bg-brand-surface"><tr><th className="table-head px-4 py-2.5">Status</th><th className="table-head px-4 py-2.5">Source</th><th className="table-head px-4 py-2.5 text-right">Amount</th><th className="table-head px-4 py-2.5 text-right">When</th></tr></thead>
            <tbody className="divide-y divide-brand-border">
              {conversions.map((c) => (
                <tr key={c.id} className="hover:bg-brand-surface">
                  <td className="px-4 py-2.5"><Badge tone={c.status === "CONFIRMED" ? "green" : c.status === "REJECTED" ? "red" : "gold"}>{c.status}</Badge></td>
                  <td className="px-4 py-2.5 text-brand-muted">{c.source}</td>
                  <td className="scoreboard-num px-4 py-2.5 text-right">{c.amount != null ? `${c.currency ?? "USD"} ${c.amount}` : "—"}</td>
                  <td className="px-4 py-2.5 text-right text-brand-muted">{c.createdAt.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
