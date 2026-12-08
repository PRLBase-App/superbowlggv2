import type { Metadata } from "next";
import Link from "@/components/link";
import { env } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { SectionTitle } from "@/components/ui";
import { FundsLauncher } from "@/components/funds-launcher";
import { safeReturnTo } from "@/lib/return-url";

export const metadata: Metadata = {
  title: "Deposit & Withdraw",
  description: "Create your wallet, fund your Polymarket account and withdraw on Superbowl.gg.",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function FundsPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const returnTo = from && from.startsWith("/games/") ? safeReturnTo(from, "/nfl/scores") : null;
  const [session, walletFlag] = await Promise.all([
    getSession(),
    prisma.featureFlag.findUnique({ where: { key: "wallet.connect" }, select: { enabled: true } }),
  ]);

  const [wallets, connections] = session
    ? await Promise.all([
        prisma.connectedWallet.findMany({
          where: { userId: session.user.id, revokedAt: null },
          select: { id: true, chain: true, address: true, verifiedAt: true },
          orderBy: { verifiedAt: "desc" },
        }),
        prisma.tradingConnection.findMany({
          where: { userId: session.user.id, provider: "POLYMARKET", revokedAt: null },
          select: { walletId: true, eligibilityStatus: true },
        }),
      ])
    : [[], []];

  const configuration = env();
  const googleEnabled = Boolean(configuration.AUTH_GOOGLE_ID && configuration.AUTH_GOOGLE_SECRET);
  const enabled = Boolean(walletFlag?.enabled && process.env.NEXT_PUBLIC_REOWN_PROJECT_ID);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionTitle sub="One-step wallet sign-in, Polymarket activation, deposits and withdrawals">
          <span className="text-brand-text">Funds &amp; Trading Setup</span>
        </SectionTitle>
        {returnTo ? (
          <Link href={`${returnTo}#markets`} className="text-sm font-semibold text-brand-primary hover:underline">
            ← Back to game
          </Link>
        ) : null}
      </div>
      {enabled ? (
        <FundsLauncher
          isAuthenticated={Boolean(session)}
          googleEnabled={googleEnabled}
          returnTo={returnTo}
          initialWallets={wallets}
          initialPolymarketStatuses={Object.fromEntries(connections.map((row) => [row.walletId, row.eligibilityStatus]))}
        />
      ) : (
        <div className="card space-y-2 text-sm">
          <p className="font-semibold text-brand-text">In-app trading wallets are not available right now.</p>
          <p className="text-brand-muted">You can still play every game for free.</p>
          <Link href="/predict" className="btn-primary inline-flex min-h-11 items-center">Make a free pick</Link>
        </div>
      )}
    </div>
  );
}
