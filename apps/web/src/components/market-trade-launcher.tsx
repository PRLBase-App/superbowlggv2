"use client";

import { lazy, Suspense, useState } from "react";
const TradePanel = lazy(() => import("./market-trade-panel").then((module) => ({ default: module.MarketTradePanel })));

export function MarketTradeLauncher({ mappingId, provider, gameId }: { mappingId: string; provider: "POLYMARKET" | "DFLOW"; gameId: string }) {
  const [opened, setOpened] = useState(false);
  return opened
    ? <Suspense fallback={<p role="status" className="mt-3 text-sm">Loading secure wallet tools…</p>}><TradePanel mappingId={mappingId} provider={provider} gameId={gameId} /></Suspense>
    : <button type="button" className="btn-secondary mt-3 min-h-11" onClick={() => setOpened(true)}>Check eligibility and quote</button>;
}
