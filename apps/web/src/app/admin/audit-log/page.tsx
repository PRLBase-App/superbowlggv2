import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { AdminPageHeader, AdminTableWrap } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · Audit Log" };

export const revalidate = 15;

export default async function AdminAuditLogPage() {
  const logs = await prisma.adminAuditLog.findMany({ include: { admin: true }, orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Security & Governance"
        title="Audit Log"
        description="Immutable ledger of the latest 100 administrative actions, role changes, flag toggles and partner approvals."
      />
      <AdminTableWrap label="Admin audit log">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="bg-brand-surface2">
            <tr>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Admin</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Action</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Details</th>
              <th scope="col" className="table-head px-4 py-2.5 text-right">When</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {logs.map((l) => (
              <tr key={l.id} className="hover:bg-brand-surface2/60">
                <td className="px-4 py-2.5 font-medium text-brand-text">{l.admin.email}</td>
                <td className="px-4 py-2.5"><Badge tone="blue">{l.action}</Badge></td>
                <td className="max-w-md truncate px-4 py-2.5 font-mono text-xs text-brand-muted" title={JSON.stringify(l.details)}>{JSON.stringify(l.details)}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-brand-muted">{l.createdAt.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableWrap>
    </div>
  );
}
