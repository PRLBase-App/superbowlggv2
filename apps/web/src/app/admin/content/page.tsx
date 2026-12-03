import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { AdminPageHeader, AdminTableWrap } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · Content" };

export const revalidate = 15;

export default async function AdminContentPage() {
  const pages = await prisma.contentPage.findMany({ orderBy: { updatedAt: "desc" } });
  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Editorial"
        title="Content Pages"
        description="Static CMS pages and publication statuses."
      />
      <AdminTableWrap label="Content pages">
        <table className="w-full min-w-[500px] text-sm">
          <thead className="bg-brand-surface2">
            <tr>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Slug</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Title</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
              <th scope="col" className="table-head px-4 py-2.5 text-right">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {pages.length ? pages.map((p) => (
              <tr key={p.id} className="hover:bg-brand-surface2/60">
                <td className="px-4 py-2.5 font-mono text-xs font-medium text-brand-text">{p.slug}</td>
                <td className="px-4 py-2.5 text-brand-muted">{p.title}</td>
                <td className="px-4 py-2.5"><Badge tone={p.published ? "green" : "slate"}>{p.published ? "Published" : "Draft"}</Badge></td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right text-xs text-brand-muted">{p.updatedAt.toLocaleDateString("en-US")}</td>
              </tr>
            )) : (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-brand-muted">No CMS content pages stored.</td></tr>
            )}
          </tbody>
        </table>
      </AdminTableWrap>
    </div>
  );
}
