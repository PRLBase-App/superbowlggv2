import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { requireAdmin } from "@/lib/session";
import { AdminShell } from "@/components/admin-shell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  const [activeOffersCount, enabledFlagsCount, ordersCount] = await Promise.all([
    prisma.affiliateOffer.count({ where: { status: "ACTIVE", partner: { active: true, approvedAt: { not: null } } } }),
    prisma.featureFlag.count({ where: { enabled: true } }),
    prisma.externalOrder.count(),
  ]);

  return (
    <AdminShell
      operatorEmail={session.user.email}
      operatorRole={session.user.role}
      activeOffersCount={activeOffersCount}
      enabledFlagsCount={enabledFlagsCount}
      ordersCount={ordersCount}
    >
      {children}
    </AdminShell>
  );
}
