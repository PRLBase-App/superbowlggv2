"use client";

import Link from "@/components/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, X } from "lucide-react";
import { clearPendingPicks, publishQuickPick, readPendingPicks, trackEvent } from "@/lib/pick-store";

const RETRYABLE = new Set(["NETWORK_ERROR", "PUBLISH_FAILED"]);

/** After sign-in, publishes picks a guest saved on this device, then tells them how many were locked in. */
export function PendingPicksPublisher({ authenticated }: { authenticated: boolean }) {
  const router = useRouter();
  const started = useRef(false);
  const [published, setPublished] = useState(0);

  useEffect(() => {
    if (!authenticated || started.current) return;
    const pending = readPendingPicks();
    if (!pending.length) return;
    started.current = true;
    void (async () => {
      const done: string[] = [];
      let ok = 0;
      for (const pick of pending) {
        // The stored request id makes a repeated attempt idempotent on the server.
        const result = await publishQuickPick({ gameId: pick.gameId, outcomeId: pick.outcomeId, requestId: pick.requestId });
        if (result.ok) { ok += 1; done.push(pick.gameId); }
        else if (!RETRYABLE.has(result.code)) done.push(pick.gameId);
      }
      clearPendingPicks(done);
      if (ok) {
        setPublished(ok);
        trackEvent("prediction_published", { mode: "guest_carryover", count: ok });
        router.refresh();
      }
    })();
  }, [authenticated, router]);

  if (!published) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-20 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-brand-success/30 bg-brand-surface px-4 py-3 shadow-2xl md:bottom-6">
      <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-success" />
      <p className="flex-1 text-sm text-brand-text"><strong>{published} pick{published === 1 ? "" : "s"}</strong> locked in. <Link href="/predict" className="font-semibold text-brand-primary underline">Finish the slate</Link></p>
      <button type="button" onClick={() => setPublished(0)} className="flex h-9 w-9 items-center justify-center rounded-lg text-brand-muted hover:bg-brand-surface2" aria-label="Dismiss"><X className="h-4 w-4" /></button>
    </div>
  );
}
