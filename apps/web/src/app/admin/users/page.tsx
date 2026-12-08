import type { Metadata } from "next";
import Link from "@/components/link";
import { ShieldAlert, UserCheck, Users } from "lucide-react";
import { prisma } from "@sbgg/db";
import { Badge } from "@/components/ui";
import { AdminTableActions } from "@/components/admin-table-actions";
import { AdminPageHeader, AdminStatCard, AdminTableWrap } from "@/components/admin-ui";

export const metadata: Metadata = { title: "Admin · Users" };

export const revalidate = 15;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const pageSize = 25;
  const where = q ? { OR: [{ email: { contains: q, mode: "insensitive" as const } }, { name: { contains: q, mode: "insensitive" as const } }, { profile: { username: { contains: q, mode: "insensitive" as const } } }] } : {};

  const [users, total, activeCount, suspendedCount, adminCount] = await Promise.all([
    prisma.user.findMany({
      where,
      include: { profile: true, _count: { select: { predictions: true } }, wallet: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { status: { not: "ACTIVE" } } }),
    prisma.user.count({ where: { role: { in: ["ADMIN", "SUPER_ADMIN"] } } }),
  ]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Community"
        title="Users"
        description="Search accounts, review roles and coin balances, and manage user status."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Active Users" value={activeCount} tone="success" icon={<UserCheck className="h-5 w-5" aria-hidden="true" />} />
        <AdminStatCard label="Admins & Super Admins" value={adminCount} tone="primary" icon={<Users className="h-5 w-5" aria-hidden="true" />} />
        <AdminStatCard label="Suspended / Banned" value={suspendedCount} tone={suspendedCount > 0 ? "danger" : "default"} icon={<ShieldAlert className="h-5 w-5" aria-hidden="true" />} />
      </div>

      <search>
        <form className="flex flex-wrap items-center gap-2" action="/admin/users" method="get">
          <label htmlFor="admin-user-search" className="sr-only">Search users by email, name or username</label>
          <input
            id="admin-user-search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search email, name, @username…"
            className="min-h-11 w-full max-w-sm rounded-xl border border-brand-border bg-brand-surface px-3.5 text-base text-brand-text"
          />
          <button className="btn-primary min-h-11 text-sm" type="submit">Search</button>
          {q ? <Link href="/admin/users" className="btn-secondary min-h-11 inline-flex items-center text-sm">Clear</Link> : null}
        </form>
      </search>

      <AdminTableWrap label="Users table">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-brand-surface2">
            <tr>
              <th scope="col" className="table-head px-4 py-2.5 text-left">User</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Role</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Status</th>
              <th scope="col" className="table-head px-4 py-2.5 text-right">Picks</th>
              <th scope="col" className="table-head px-4 py-2.5 text-right">Coins</th>
              <th scope="col" className="table-head px-4 py-2.5 text-left">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-brand-surface2/60">
                <td className="px-4 py-2.5">
                  <p className="font-semibold text-brand-text">{u.name ?? "—"} <span className="font-normal text-brand-muted">@{u.profile?.username ?? "—"}</span></p>
                  <p className="text-xs text-brand-muted">{u.email}</p>
                </td>
                <td className="px-4 py-2.5"><Badge tone={u.role === "SUPER_ADMIN" ? "gold" : u.role === "ADMIN" ? "blue" : "slate"}>{u.role}</Badge></td>
                <td className="px-4 py-2.5"><Badge tone={u.status === "ACTIVE" ? "green" : "red"}>{u.status}</Badge></td>
                <td className="scoreboard-num px-4 py-2.5 text-right">{u._count.predictions}</td>
                <td className="scoreboard-num px-4 py-2.5 text-right text-brand-gold">{(u.wallet?.balance ?? 0).toLocaleString("en-US")}</td>
                <td className="px-4 py-2.5">
                  <AdminTableActions
                    actions={[
                      ...(u.status === "ACTIVE"
                        ? [{ label: "Suspend", action: "user.setStatus", payload: { userId: u.id, status: "SUSPENDED" }, confirm: `Suspend ${u.email}?` }]
                        : [{ label: "Unsuspend", action: "user.setStatus", payload: { userId: u.id, status: "ACTIVE" } }]),
                      ...(u.role === "USER"
                        ? [{ label: "Make admin", action: "user.setRole", payload: { userId: u.id, role: "ADMIN" }, confirm: `Grant ADMIN role to ${u.email}?` }]
                        : u.role === "ADMIN"
                          ? [{ label: "Make user", action: "user.setRole", payload: { userId: u.id, role: "USER" } }]
                          : []),
                      { label: "+100 coins", action: "user.adjustWallet", payload: { userId: u.id, amount: 100, reason: "Manual adjustment" } },
                      { label: "−100 coins", action: "user.adjustWallet", payload: { userId: u.id, amount: -100, reason: "Manual adjustment" } },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableWrap>

      <div className="flex items-center justify-between gap-3 text-sm text-brand-muted">
        <span>{total.toLocaleString("en-US")} matching user{total === 1 ? "" : "s"} · Page {page}</span>
        <div className="flex items-center gap-2">
          {page > 1 ? <Link className="btn-secondary min-h-9 inline-flex items-center px-3 text-xs" href={`/admin/users?q=${encodeURIComponent(q)}&page=${page - 1}`}>← Previous</Link> : null}
          {page * pageSize < total ? <Link className="btn-secondary min-h-9 inline-flex items-center px-3 text-xs" href={`/admin/users?q=${encodeURIComponent(q)}&page=${page + 1}`}>Next →</Link> : null}
        </div>
      </div>
    </div>
  );
}
