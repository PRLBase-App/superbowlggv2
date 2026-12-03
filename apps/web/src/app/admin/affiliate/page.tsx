import type { Metadata } from "next";
import { CheckCircle2, ExternalLink, Handshake, MousePointerClick, ShieldCheck } from "lucide-react";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { AdminTableActions } from "@/components/admin-table-actions";
import { AdminAffiliateManager } from "@/components/admin-affiliate-manager";
import { AdminPageHeader, AdminStatCard, AdminTableWrap } from "@/components/admin-ui";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Admin · Affiliate" };

export const revalidate = 15;

function safeHost(raw: string): string {
  try {
    return new URL(raw).hostname;
  } catch {
    return "invalid-url";
  }
}

export default async function AdminAffiliatePage() {
  const [clicks, conversions, offers, partners, affiliateFlag, sessionUser, totalClicksCount, confirmedConversionsCount] = await Promise.all([
    prisma.affiliateClick.findMany({ include: { offer: true, partner: true }, orderBy: { createdAt: "desc" }, take: 60 }),
    prisma.affiliateConversion.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    prisma.affiliateOffer.findMany({ include: { partner: true }, orderBy: { createdAt: "desc" } }),
    prisma.affiliatePartner.findMany({ include: { _count: { select: { offers: true, clicks: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.featureFlag.findUnique({ where: { key: "affiliate" }, select: { enabled: true } }),
    getSessionUser(),
    prisma.affiliateClick.count(),
    prisma.affiliateConversion.count({ where: { status: "CONFIRMED" } }),
  ]);

  const isSuperAdmin = sessionUser?.role === "SUPER_ADMIN";
  const approvedPartners = partners.filter((p) => Boolean(p.approvedAt)).length;
  const activeOffers = offers.filter((o) => o.status === "ACTIVE" && o.partner.active && o.partner.approvedAt).length;

  const clicksByCountry = new Map<string, number>();
  for (const click of clicks) {
    const key = click.country || "Unknown";
    clicksByCountry.set(key, (clicksByCountry.get(key) ?? 0) + 1);
  }
  const topCountries = [...clicksByCountry.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Monetization"
        title="Affiliate & US Partners"
        description="Fail-closed US & global partner management. Approved active offers appear automatically on NFL game pages, /nfl/odds, /super-bowl/odds and team pages for geo-eligible visitors."
        actions={
          <div className="flex items-center gap-2.5">
            <Badge tone={affiliateFlag?.enabled ? "green" : "slate"}>
              Affiliate flag: {affiliateFlag?.enabled ? "ENABLED" : "DISABLED"}
            </Badge>
            {isSuperAdmin ? (
              <AdminTableActions
                actions={[{ label: affiliateFlag?.enabled ? "Disable flag" : "Enable flag", action: "featureFlag.set", payload: { key: "affiliate", enabled: !affiliateFlag?.enabled } }]}
              />
            ) : null}
          </div>
        }
      />

      <section aria-label="Affiliate summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          label="Approved Partners"
          value={approvedPartners}
          sub={`${partners.length} total configured`}
          icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Active Offers"
          value={activeOffers}
          sub={`${offers.length} total offers`}
          tone="success"
          icon={<Handshake className="h-5 w-5" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Total Clicks"
          value={totalClicksCount}
          sub={topCountries.length ? `Top: ${topCountries.slice(0, 2).map(([c, n]) => `${c} (${n})`).join(", ")}` : "No clicks yet"}
          tone="primary"
          icon={<MousePointerClick className="h-5 w-5" aria-hidden="true" />}
        />
        <AdminStatCard
          label="Confirmed Conversions"
          value={confirmedConversionsCount}
          sub={`${conversions.length} recent records`}
          tone="gold"
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        />
      </section>

      <AdminAffiliateManager
        isSuperAdmin={isSuperAdmin}
        existingOffers={offers.map((o) => ({
          id: o.id,
          slug: o.slug,
          title: o.title,
          description: o.description,
          destinationUrl: o.destinationUrl,
          promoCode: o.promoCode,
          category: o.category,
          minimumAge: o.minimumAge,
          geoRestrictions: o.geoRestrictions,
          status: o.status,
          partner: {
            name: o.partner.name,
            slug: o.partner.slug,
            website: o.partner.website,
            clickIdParam: o.partner.clickIdParam,
          },
        }))}
      />

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-brand-text">Partner contracts ({partners.length})</h2>
        <AdminTableWrap label="Affiliate partner contracts">
          <table className="w-full min-w-[540px] text-sm">
            <thead className="bg-brand-surface2">
              <tr>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Partner</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Offers / Clicks</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Contract</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {partners.length ? partners.map((partner) => (
                <tr key={partner.id} className="hover:bg-brand-surface2/60">
                  <td className="px-4 py-2.5">
                    <span className="font-semibold text-brand-text">{partner.name}</span>
                    <p className="text-xs text-brand-muted">{partner.website ?? "No website recorded"}</p>
                  </td>
                  <td className="scoreboard-num px-4 py-2.5 text-brand-muted">{partner._count.offers} / {partner._count.clicks}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={partner.approvedAt ? "green" : "red"}>
                      {partner.approvedAt ? `Approved ${partner.approvedAt.toLocaleDateString("en-US")}` : "Not approved"}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <AdminTableActions
                      actions={[{
                        label: partner.approvedAt ? "Revoke" : "Approve contract",
                        action: "affiliate.partnerApproval",
                        payload: { partnerId: partner.id, approved: !partner.approvedAt },
                        confirm: partner.approvedAt ? `Revoke ${partner.name} and pause all active offers?` : undefined,
                      }]}
                    />
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-brand-muted">No partners configured yet. Select a US preset above to get started.</td></tr>
              )}
            </tbody>
          </table>
        </AdminTableWrap>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-brand-text">Offers ({offers.length})</h2>
        <AdminTableWrap label="Affiliate offers">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="bg-brand-surface2">
              <tr>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Offer</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Partner &amp; Route</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Compliance</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {offers.length ? offers.map((o) => (
                <tr key={o.id} className="hover:bg-brand-surface2/60">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-brand-text">{o.title}</p>
                    <p className="text-xs text-brand-muted">
                      {safeHost(o.destinationUrl)}{o.promoCode ? ` · Code: ${o.promoCode}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-brand-text">{o.partner?.name ?? "—"}</p>
                    <a
                      href={`/go/${o.slug}?p=admin_test`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs text-brand-primary hover:underline"
                    >
                      /go/{o.slug} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-brand-muted">
                    {o.category} · {o.minimumAge ? `${o.minimumAge}+` : "no age rule"}
                    <br />
                    {o.geoRestrictions ? "Geo rules active" : "No geo rules"}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={o.status === "ACTIVE" ? "green" : o.status === "PAUSED" ? "gold" : "slate"}>{o.status}</Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <AdminTableActions
                      actions={[
                        ...(o.status === "ACTIVE"
                          ? [{ label: "Pause", action: "affiliate.offerStatus", payload: { offerId: o.id, status: "PAUSED" } }]
                          : [{ label: "Activate", action: "affiliate.offerStatus", payload: { offerId: o.id, status: "ACTIVE" } }]),
                        { label: "Archive", action: "affiliate.offerStatus", payload: { offerId: o.id, status: "ARCHIVED" }, confirm: `Archive /go/${o.slug}?` },
                      ]}
                    />
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-brand-muted">No offers yet. Use a preset above to create your first offer.</td></tr>
              )}
            </tbody>
          </table>
        </AdminTableWrap>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-brand-text">Recent clicks ({clicks.length})</h2>
          <AdminTableWrap label="Recent affiliate clicks">
            <table className="w-full min-w-[440px] text-sm">
              <thead className="bg-brand-surface2">
                <tr>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Offer</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Geo / Device</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Placement</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {clicks.length ? clicks.map((c) => (
                  <tr key={c.id} className="hover:bg-brand-surface2/60">
                    <td className="px-4 py-2 text-brand-text">{c.offer?.title ?? c.partner?.name ?? "—"}</td>
                    <td className="px-4 py-2 text-xs text-brand-muted">{c.country ?? "—"} · {c.device ?? "—"}</td>
                    <td className="px-4 py-2 text-xs text-brand-muted">{c.placementKey ?? c.utmCampaign ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right text-xs text-brand-muted">{c.createdAt.toLocaleString("en-US")}</td>
                  </tr>
                )) : (
                  <tr><td colSpan={4} className="px-4 py-6 text-center text-brand-muted">No clicks recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </AdminTableWrap>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-brand-text">Conversions ({conversions.length})</h2>
          <AdminTableWrap label="Affiliate conversions">
            <table className="w-full min-w-[400px] text-sm">
              <thead className="bg-brand-surface2">
                <tr>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Source</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">Amount</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {conversions.length ? conversions.map((c) => (
                  <tr key={c.id} className="hover:bg-brand-surface2/60">
                    <td className="px-4 py-2"><Badge tone={c.status === "CONFIRMED" ? "green" : c.status === "REJECTED" ? "red" : "gold"}>{c.status}</Badge></td>
                    <td className="px-4 py-2 text-brand-muted">{c.source}</td>
                    <td className="scoreboard-num px-4 py-2 text-right">{c.amount != null ? `${c.currency ?? "USD"} ${c.amount}` : "—"}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right text-xs text-brand-muted">{c.createdAt.toLocaleString("en-US")}</td>
                  </tr>
                )) : (
                  <tr><td colSpan={4} className="px-4 py-6 text-center text-brand-muted">No conversions ingested yet.</td></tr>
                )}
              </tbody>
            </table>
          </AdminTableWrap>
        </section>
      </div>
    </div>
  );
}
