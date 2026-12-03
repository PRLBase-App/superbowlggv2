"use client";

import dynamic from "next/dynamic";

type WalletRow = { id: string; chain: string; address: string; verifiedAt: string | Date | null };

// Wallet SDKs are large; load them only on this page and only in the browser.
const FundsWizard = dynamic(() => import("./funds-wizard").then((module) => module.FundsWizard), {
  ssr: false,
  loading: () => <p role="status" className="card text-sm text-brand-muted">Loading secure wallet tools…</p>,
});

export function FundsLauncher(props: {
  isAuthenticated: boolean;
  googleEnabled?: boolean;
  initialWallets: WalletRow[];
  initialPolymarketStatuses: Record<string, string>;
  returnTo?: string | null;
}) {
  return <FundsWizard {...props} />;
}
