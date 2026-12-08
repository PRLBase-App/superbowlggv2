import type { Metadata } from "next";
import Link from "@/components/link";
import { RefreshCw } from "lucide-react";
import { prisma } from "@sbgg/db";
import { Badge, TeamBadge } from "@/components/ui";
import { AdminTableActions } from "@/components/admin-table-actions";
import { AdminPageHeader, AdminStatCard, AdminTableWrap } from "@/components/admin-ui";
import { gameStatusLabel } from "@sbgg/core";
import { gameWeekLabel } from "@/lib/season";

export const metadata: Metadata = { title: "Admin · Games" };

export const revalidate = 15;

export default async function AdminGamesPage() {
  const [games, syncLogs, liveCount, scheduledCount, finalCount] = await Promise.all([
    prisma.game.findMany({ include: { homeTeam: true, awayTeam: true }, orderBy: { scheduledAt: "desc" }, take: 80 }),
    prisma.integrationSyncLog.findMany({ orderBy: { startedAt: "desc" }, take: 40 }),
    prisma.game.count({ where: { status: "LIVE" } }),
    prisma.game.count({ where: { status: "SCHEDULED" } }),
    prisma.game.count({ where: { status: "FINAL" } }),
  ]);
  const latestSync = [...new Map(syncLogs.map((log) => [log.jobType, log])).values()];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Sports Data & Worker"
        title="Games & Sync"
        description="Trigger provider synchronization jobs, monitor worker health and override game statuses."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Live Now" value={liveCount} tone={liveCount > 0 ? "danger" : "default"} />
        <AdminStatCard label="Scheduled" value={scheduledCount} tone="primary" />
        <AdminStatCard label="Finalized" value={finalCount} tone="success" />
      </div>

      <section className="card space-y-4 !p-5">
        <div className="flex items-center gap-2">
          <RefreshCw className="h-4 w-4 text-brand-primary" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-brand-text">Provider synchronization</h2>
        </div>
        <p className="text-sm text-brand-muted">Queue an idempotent background worker job. The production worker claims pending requests and logs the live provider outcome.</p>
        <AdminTableActions actions={[
          { label: "Sync schedule", action: "sync.request", payload: { jobType: "SYNC_SCHEDULE" } },
          { label: "Sync teams", action: "sync.request", payload: { jobType: "SYNC_TEAMS" } },
          { label: "Sync players", action: "sync.request", payload: { jobType: "SYNC_PLAYERS" } },
          { label: "Sync standings", action: "sync.request", payload: { jobType: "SYNC_STANDINGS" } },
          { label: "Sync injuries", action: "sync.request", payload: { jobType: "SYNC_INJURIES" } },
          { label: "Sync live games", action: "sync.request", payload: { jobType: "SYNC_LIVE_GAMES" } },
          { label: "Sync odds", action: "sync.request", payload: { jobType: "SYNC_ODDS" } },
          { label: "Run settlement", action: "sync.request", payload: { jobType: "SETTLE_PREDICTIONS" } },
        ]} />
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {latestSync.map((log) => (
            <div key={log.id} className="rounded-xl border border-brand-border bg-brand-surface2 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-brand-text">{log.jobType.replaceAll("_", " ")}</span>
                <Badge tone={log.status === "SUCCESS" ? "green" : log.status === "FAILED" ? "red" : "gold"}>{log.status}</Badge>
              </div>
              <p className="mt-1 text-brand-muted">{log.itemsProcessed} items · {log.startedAt.toLocaleString("en-US")}</p>
              {log.error ? <p className="mt-1 line-clamp-2 text-brand-danger">{log.error}</p> : null}
            </div>
          ))}
        </div>
      </section>

      <AdminTableWrap label="NFL games">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-brand-surface2">
            <tr>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Matchup</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Week</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
              <th scope="col" className="table-head px-4 py-2.5 text-right">Score</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {games.map((g) => (
              <tr key={g.id} className="hover:bg-brand-surface2/60">
                <td className="px-4 py-2.5">
                  <Link href={`/games/${g.id}`} className="flex items-center gap-2 hover:text-brand-primary">
                    <TeamBadge abbr={g.awayTeam.abbreviation} color={g.awayTeam.primaryColor} logoUrl={g.awayTeam.logoUrl} size="sm" />
                    <span className="text-brand-muted">@</span>
                    <TeamBadge abbr={g.homeTeam.abbreviation} color={g.homeTeam.primaryColor} logoUrl={g.homeTeam.logoUrl} size="sm" />
                  </Link>
                </td>
                <td className="px-4 py-2.5 text-brand-muted">{gameWeekLabel(g.seasonType, g.week)}</td>
                <td className="px-4 py-2.5"><Badge tone={g.status === "LIVE" ? "red" : g.status === "FINAL" ? "slate" : "blue"}>{gameStatusLabel(g.status)}</Badge></td>
                <td className="scoreboard-num px-4 py-2.5 text-right">{g.awayScore}–{g.homeScore}</td>
                <td className="px-4 py-2.5">
                  <AdminTableActions
                    actions={[
                      ...(g.status !== "FINAL" ? [{ label: "Mark final", action: "game.setStatus", payload: { gameId: g.id, status: "FINAL" } }] : [{ label: "Reopen", action: "game.setStatus", payload: { gameId: g.id, status: "SCHEDULED" } }]),
                      { label: "Cancel", action: "game.setStatus", payload: { gameId: g.id, status: "CANCELLED" }, confirm: `Mark ${g.awayTeam.abbreviation} @ ${g.homeTeam.abbreviation} as CANCELLED?` },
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
