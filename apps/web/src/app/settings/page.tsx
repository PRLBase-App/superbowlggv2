import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { getTeams } from "@/lib/data";
import { prisma } from "@sbgg/db";
import { SectionTitle } from "@/components/ui";
import { ProfileForm } from "@/components/profile-form";
import { ThemeSelector } from "@/components/theme-selector";
import { WalletLinkerLauncher } from "@/components/wallet-linker-launcher";
import { MembershipPanel } from "@/components/membership-panel";
import Link from "@/components/link";
import { loadPlusStatus } from "@/lib/plus/membership";
import { SpoilerSetting } from "@/components/spoiler-guard";
import { plusSalesOpen } from "@/lib/plus/availability";

export const metadata: Metadata = { title: "Settings", description: "Manage your Superbowl.gg profile and account." };

export default async function SettingsPage() {
  const session = await requireSession();
  const [profile, teams, favorites, prefs, walletFlag, wallets, dflowConnections, plus, billing] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: session.user.id } }),
    getTeams(),
    prisma.userFavoriteTeam.findMany({ where: { userId: session.user.id } }),
    prisma.notificationPreference.findUnique({ where: { userId: session.user.id } }),
    prisma.featureFlag.findUnique({ where: { key: "wallet.connect" }, select: { enabled: true } }),
    prisma.connectedWallet.findMany({ where: { userId: session.user.id, revokedAt: null }, select: { id: true, chain: true, address: true, verifiedAt: true }, orderBy: { verifiedAt: "desc" } }),
    prisma.tradingConnection.findMany({ where: { userId: session.user.id, revokedAt: null }, select: { walletId: true, provider: true, eligibilityStatus: true } }),
    loadPlusStatus(session.user.id),
    prisma.user.findUnique({ where: { id: session.user.id }, select: { stripeCustomerId: true } }),
  ]);
  const alerts = await prisma.alertProfile.findUnique({ where: { userId: session.user.id }, select: { chatId: true, pausedAt: true, _count: { select: { teams: true } } } });
  const alertSummary = !alerts?.chatId
    ? "Kickoff and final score for your team on Telegram, free. Every team and every alert type with SBGG+."
    : alerts.pausedAt
      ? "Connected, but paused."
      : `On for ${alerts._count.teams} team${alerts._count.teams === 1 ? "" : "s"}.`;
  const membership = plus.membership;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SectionTitle sub="Membership, public profile, account security and notification preferences">
        <span className="text-brand-text">Settings</span>
      </SectionTitle>
      <MembershipPanel
        membership={{
          active: plus.active,
          plan: membership?.plan ?? null,
          provider: membership?.provider ?? null,
          status: membership?.status ?? null,
          periodEnd: membership?.currentPeriodEnd ? membership.currentPeriodEnd.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : null,
          renewing: Boolean(membership && membership.plan === "ANNUAL" && (membership.status === "ACTIVE" || membership.status === "PAST_DUE") && !membership.cancelAtPeriodEnd),
          hasCardBilling: Boolean(billing?.stripeCustomerId && membership?.provider === "STRIPE"),
        }}
      />
      <section className="card flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold text-brand-text">Telegram alerts</h2>
          <p className="text-sm text-brand-muted">{alertSummary}</p>
        </div>
        <Link href="/settings/alerts" className="btn-primary">{alerts?.chatId ? "Manage alerts" : "Set up alerts"}</Link>
      </section>
      <SpoilerSetting initial={session.user.spoilerFree} plus={plus.active} salesOpen={plusSalesOpen()} />
      <ThemeSelector initialTheme={session.user.themePreference} />
      {walletFlag?.enabled && process.env.NEXT_PUBLIC_REOWN_PROJECT_ID ? <WalletLinkerLauncher initialWallets={wallets} initialDflowStatuses={Object.fromEntries(dflowConnections.filter((row) => row.provider === "DFLOW").map((row) => [row.walletId, row.eligibilityStatus]))} initialPolymarketStatuses={Object.fromEntries(dflowConnections.filter((row) => row.provider === "POLYMARKET").map((row) => [row.walletId, row.eligibilityStatus]))} /> : null}
      <ProfileForm
        profile={profile ? { bio: profile.bio ?? "", displayName: profile.displayName ?? "", username: profile.username } : null}
        teams={teams.map((t) => ({ id: t.id, abbr: t.abbreviation, name: t.name }))}
        favoriteTeamId={favorites[0]?.teamId ?? ""}
        email={session.user.email}
        prefs={prefs ?? undefined}
      />
    </div>
  );
}
