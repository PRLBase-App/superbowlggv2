import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { AdminPageHeader, AdminStatCard, AdminTableWrap } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · SEO" };

export const revalidate = 60;

export default async function AdminSeoPage() {
  const [keywords, opportunities, pages, runs] = await Promise.all([
    prisma.seoKeyword.findMany({
      include: { snapshots: { where: { isCurrent: true }, orderBy: { capturedAt: "desc" }, take: 1 } },
      orderBy: [{ status: "asc" }, { searchVolume: "desc" }],
      take: 200,
    }),
    prisma.seoOpportunity.findMany({ include: { keyword: true }, orderBy: { score: "desc" }, take: 100 }),
    prisma.seoPage.count(),
    prisma.seoResearchRun.findMany({ orderBy: { startedAt: "desc" }, take: 10 }),
  ]);

  const p0 = keywords.filter((k) => k.priority === "P0");
  const p1 = keywords.filter((k) => k.priority === "P1");
  const ranking = keywords.filter((k) => k.status === "RANKING");
  const avgScore = opportunities.length ? opportunities.reduce((a, o) => a + o.score, 0) / opportunities.length : 0;

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Organic Growth"
        title="SEO Research & Rankings"
        description="Tracked organic rankings, prioritized keyword opportunities and research run logs."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <AdminStatCard label="Keywords in Research DB" value={keywords.length} />
        <AdminStatCard label="Localized Rankings" value={ranking.length} tone="success" />
        <AdminStatCard label="P0 / P1 Priority" value={`${p0.length} / ${p1.length}`} tone="primary" />
        <AdminStatCard label="Tracked Pages" value={pages} />
        <AdminStatCard label="Open Opportunities" value={opportunities.length} tone="gold" />
        <AdminStatCard label="Avg Opportunity Score" value={avgScore.toFixed(1)} />
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-brand-text">Current organic rankings ({ranking.length})</h2>
        {ranking.length === 0 ? (
          <p className="text-sm text-brand-muted">No measured organic rankings have been imported yet.</p>
        ) : (
          <AdminTableWrap label="Current organic rankings">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-brand-surface2">
                <tr>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">DB</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Keyword</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Intent</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">Pos</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">Vol</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">KD</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">Traffic</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Ranking URL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {ranking.map((keyword) => {
                  const snapshot = keyword.snapshots[0];
                  return (
                    <tr key={keyword.id} className="hover:bg-brand-surface2/60">
                      <td className="px-4 py-2.5 uppercase text-brand-muted">{keyword.database}</td>
                      <td className="px-4 py-2.5 font-semibold text-brand-text">{keyword.keyword}</td>
                      <td className="px-4 py-2.5 text-brand-muted">{keyword.semrushIntents.join(", ") || "—"}</td>
                      <td className="scoreboard-num px-4 py-2.5 text-right">{keyword.currentPosition ?? "—"}</td>
                      <td className="scoreboard-num px-4 py-2.5 text-right">{keyword.searchVolume ?? "—"}</td>
                      <td className="scoreboard-num px-4 py-2.5 text-right">{keyword.difficulty ?? "—"}</td>
                      <td className="scoreboard-num px-4 py-2.5 text-right">{snapshot ? `${snapshot.traffic ?? "—"} (${snapshot.trafficShare ?? "—"})` : "—"}</td>
                      <td className="max-w-64 truncate px-4 py-2.5 font-mono text-xs text-brand-muted">{keyword.currentUrl ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </AdminTableWrap>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-brand-text">Top opportunities ({opportunities.length})</h2>
        <AdminTableWrap label="Top SEO keyword opportunities">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-brand-surface2">
              <tr>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Keyword</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Cluster</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Intent</th>
                <th scope="col" className="table-head px-4 py-2.5 text-right">Vol</th>
                <th scope="col" className="table-head px-4 py-2.5 text-right">Diff</th>
                <th scope="col" className="table-head px-4 py-2.5 text-right">Score</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Bucket</th>
                <th scope="col" className="table-head px-4 py-2.5 text-left">Target URL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {opportunities.slice(0, 40).map((o) => (
                <tr key={o.id} className="hover:bg-brand-surface2/60">
                  <td className="px-4 py-2.5 font-semibold text-brand-text">{o.keyword.keyword}</td>
                  <td className="px-4 py-2.5 text-brand-muted">{o.keyword.cluster}</td>
                  <td className="px-4 py-2.5 text-brand-muted">{o.keyword.intent}</td>
                  <td className="scoreboard-num px-4 py-2.5 text-right">{o.keyword.searchVolume ?? "—"}</td>
                  <td className="scoreboard-num px-4 py-2.5 text-right">{o.keyword.difficulty ?? "—"}</td>
                  <td className="scoreboard-num px-4 py-2.5 text-right font-bold text-brand-primary">{o.score}</td>
                  <td className="px-4 py-2.5"><Badge tone={o.keyword.priority === "P1" ? "green" : o.keyword.priority === "P2" ? "blue" : "slate"}>{o.keyword.priority}</Badge></td>
                  <td className="px-4 py-2.5 font-mono text-xs text-brand-muted">{o.targetUrl}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableWrap>
      </section>

      <section className="card space-y-3 !p-5">
        <h2 className="font-display text-lg font-semibold text-brand-text">Research runs</h2>
        {runs.length === 0 ? (
          <p className="text-sm text-brand-muted">No research runs yet — run <code className="rounded bg-brand-surface2 px-1.5 py-0.5">pnpm seo:research</code>.</p>
        ) : (
          <div className="divide-y divide-brand-border">
            {runs.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0">
                <span className="font-semibold text-brand-text">{r.runType}</span>
                <span className="text-xs text-brand-muted">{r.status} · {r.keywordsFound} keywords · {r.unitsUsed} units · {r.startedAt.toLocaleString("en-US")}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
