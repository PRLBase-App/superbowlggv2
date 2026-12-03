import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { AdminTableActions } from "@/components/admin-table-actions";
import { AdminPageHeader, AdminStatCard, AdminTableWrap } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · Predictions" };

export const revalidate = 15;

export default async function AdminPredictionsPage() {
  const [preds, pendingCount, settledCount, voidedCount] = await Promise.all([
    prisma.prediction.findMany({
      include: { user: { include: { profile: true } }, game: { include: { homeTeam: true, awayTeam: true } } },
      orderBy: { publishedAt: "desc" },
      take: 80,
    }),
    prisma.prediction.count({ where: { status: { in: ["PENDING", "LOCKED"] } } }),
    prisma.prediction.count({ where: { status: "SETTLED" } }),
    prisma.prediction.count({ where: { status: "VOIDED" } }),
  ]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Community Picks"
        title="Predictions"
        description="Inspect recent community picks, settlement statuses and void picks when provider data is invalid."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Pending / Locked" value={pendingCount} tone="primary" />
        <AdminStatCard label="Settled" value={settledCount} tone="success" />
        <AdminStatCard label="Voided" value={voidedCount} />
      </div>

      <AdminTableWrap label="Recent predictions">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-brand-surface2">
            <tr>
              <th scope="col" className="table-head px-4 py-2.5 text-left">User</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Pick</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
              <th scope="col" className="table-head px-4 py-2.5 text-right">Odds</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {preds.map((p) => (
              <tr key={p.id} className="hover:bg-brand-surface2/60">
                <td className="px-4 py-2.5 font-semibold text-brand-text">@{p.user.profile?.username ?? p.user.email}</td>
                <td className="px-4 py-2.5 text-brand-muted">
                  <span className="font-medium text-brand-text">{p.game.awayTeam.abbreviation} @ {p.game.homeTeam.abbreviation}</span> · {p.marketType}: {p.selection}
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={p.status === "SETTLED" ? (p.result === "WIN" ? "green" : p.result === "LOSS" ? "red" : "slate") : p.status === "VOIDED" ? "slate" : "blue"}>
                    {p.status}{p.result ? ` · ${p.result}` : ""}
                  </Badge>
                </td>
                <td className="scoreboard-num px-4 py-2.5 text-right">{p.oddsAtCreation ?? "Community"}</td>
                <td className="px-4 py-2.5">
                  {p.status !== "VOIDED" ? (
                    <AdminTableActions actions={[{ label: "Void", action: "prediction.void", payload: { predictionId: p.id } }]} />
                  ) : (
                    <span className="text-xs text-brand-muted">Voided</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableWrap>
    </div>
  );
}
