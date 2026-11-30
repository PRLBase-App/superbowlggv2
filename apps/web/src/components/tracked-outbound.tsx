"use client";

import type { ReactNode } from "react";
import { trackEvent } from "@/lib/pick-store";

/** Outbound partner/market link that records a GA4 `market_click` before leaving the site. */
export function TrackedOutbound({ href, provider, gameId, className, children }: { href: string; provider: string; gameId: string; className?: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer sponsored" className={className} onClick={() => trackEvent("market_click", { provider, game_id: gameId })}>
      {children}
    </a>
  );
}
