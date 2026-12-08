"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/lib/pick-store";

/**
 * Runs once after a confirmed SBGG+ purchase: reports plus_purchase (once per payment, even on reload) and refreshes
 * the server components so the header and ad gating pick up the new membership.
 */
export function PlusPurchaseTracker({ refId, plan, provider, value, currency }: { refId: string; plan: string; provider: string; value: number; currency: string }) {
  const router = useRouter();
  useEffect(() => {
    const key = `sbgg.plus.purchase.${refId}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      /* Private mode: report anyway. */
    }
    trackEvent("plus_purchase", { plan: plan.toLowerCase(), provider: provider.toLowerCase(), value, currency, transaction_id: refId });
    router.refresh();
  }, [refId, plan, provider, value, currency, router]);
  return null;
}
