import type { Metadata } from "next";
import Link from "@/components/link";
import { FilePlus2 } from "lucide-react";
import { prisma } from "@sbgg/db";
import { Badge, EmptyState } from "@/components/ui";
import { AdminPageHeader, AdminStatCard, AdminTableWrap } from "@/components/admin-ui";
import { articleWordCount } from "@/lib/articles";

export const metadata: Metadata = { title: "Admin · Articles" };
export const dynamic = "force-dynamic";

export default async function AdminArticlesPage() {
  const [articles, counts] = await Promise.all([
    prisma.article.findMany({ include: { author: true }, orderBy: { updatedAt: "desc" } }),
    prisma.article.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const count = (status: "DRAFT" | "PUBLISHED" | "ARCHIVED") => counts.find((item) => item.status === status)?._count._all ?? 0;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Editorial & SEO"
        title="Editorial Articles"
        description="Write, review and publish source-backed NFL previews, recaps and guides."
        actions={
          <Link href="/admin/articles/new" className="btn-primary min-h-10 inline-flex items-center gap-1.5 text-sm">
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            New article
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Published" value={count("PUBLISHED")} tone="success" />
        <AdminStatCard label="Drafts" value={count("DRAFT")} tone="primary" />
        <AdminStatCard label="Archived" value={count("ARCHIVED")} />
      </div>

      {articles.length ? (
        <AdminTableWrap label="Editorial articles">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-brand-surface2">
              <tr>
                <th scope="col" className="table-head px-4 py-3 text-left">Article</th>
                <th scope="col" className="table-head px-4 py-3 text-left">Category</th>
                <th scope="col" className="table-head px-4 py-3 text-left">Byline</th>
                <th scope="col" className="table-head px-4 py-3 text-left">Status</th>
                <th scope="col" className="table-head px-4 py-3 text-right">Updated</th>
                <th scope="col" className="table-head px-4 py-3 text-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {articles.map((article) => (
                <tr key={article.id} className="hover:bg-brand-surface2/60">
                  <td className="max-w-lg px-4 py-3">
                    <Link href={`/admin/articles/${article.id}`} className="font-semibold text-brand-text hover:text-brand-primary">
                      {article.title}
                    </Link>
                    <p className="mt-1 text-xs text-brand-muted">/blog/{article.slug} · {articleWordCount(article.body)} words</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-brand-muted">{article.category}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-brand-muted">{article.author.name}</td>
                  <td className="px-4 py-3">
                    <Badge tone={article.status === "PUBLISHED" ? "green" : article.status === "DRAFT" ? "blue" : "slate"}>{article.status}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-brand-muted">{article.updatedAt.toLocaleDateString("en-US")}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/admin/articles/${article.id}`} className="btn-secondary min-h-9 inline-flex items-center px-3 py-1.5 text-xs">Edit</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableWrap>
      ) : (
        <EmptyState title="No articles yet" body="Create the first source-backed editorial article." />
      )}
    </div>
  );
}
