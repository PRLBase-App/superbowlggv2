"use client";

import { lazy, Suspense, useState } from "react";

const WalletLinker = lazy(() => import("./wallet-linker").then((module) => ({ default: module.WalletLinker })));
type WalletRow = { id: string; chain: string; address: string; verifiedAt: string | Date | null };

export function WalletLinkerLauncher({ initialWallets, initialDflowStatuses, initialPolymarketStatuses = {} }: { initialWallets: WalletRow[]; initialDflowStatuses: Record<string, string>; initialPolymarketStatuses?: Record<string, string> }) {
  const [opened, setOpened] = useState(false);
  if (opened) return <Suspense fallback={<p className="text-sm text-brand-muted">Loading wallet connections…</p>}><WalletLinker initialWallets={initialWallets} initialDflowStatuses={initialDflowStatuses} initialPolymarketStatuses={initialPolymarketStatuses} /></Suspense>;
  return <section className="card"><h2 className="font-display text-xl font-semibold">Connected wallets</h2><p className="mt-1 text-sm text-brand-muted">{initialWallets.length} verified wallet{initialWallets.length === 1 ? "" : "s"}. Wallet linking never enables trading by itself.</p><button type="button" className="btn-secondary mt-3 min-h-11" onClick={() => setOpened(true)}>Manage wallet connections</button></section>;
}
