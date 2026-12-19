"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import Link from "@/components/link";
import { usePlus, usePlusSalesOpen } from "@/components/plus-context";
import { useI18n } from "@/i18n/client";
import { splitLocalePath } from "@/i18n/config";
import { isPlusBannerDismissed, PLUS_BANNER_DISMISS_COOKIE_SET } from "@/lib/plus/banner-dismissal";
import { PLUS_PRICE_CENTS } from "@/lib/plus/prices";
import { trackEvent } from "@/lib/pick-store";

/** Pure view, exported separately so copy and links can be tested without effects. */
export function MobilePlusBannerView({ signedIn, currentPath, onDismiss }: { signedIn: boolean; currentPath: string; onDismiss: () => void }) {
  const { t, tag } = useI18n();
  const annual = (PLUS_PRICE_CENTS.ANNUAL / 100).toLocaleString(tag, { style: "currency", currency: "USD" });
  return (
    <aside aria-label={`SBGG+ — ${t("ui.promo.mobileTitle")}`} className="border-b border-brand-gold/30 bg-gradient-to-r from-brand-gold/15 to-brand-surface px-3 py-3 shadow-sm sm:hidden">
      <div className="mx-auto flex max-w-md items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-brand-text">
            <span className="mr-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-slate-950">SBGG+</span>
            {t("ui.promo.mobileTitle")}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-brand-muted">{t("ui.promo.mobileBody", { annual })}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link
              href="/plus"
              onClick={() => trackEvent("plus_promo_click", { placement: "mobile_home_banner" })}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
            >
              {t("ui.promo.cta")}
            </Link>
            {!signedIn ? (
              <Link href={`/auth/sign-up?next=${encodeURIComponent(currentPath)}`} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-brand-border bg-brand-surface px-4 py-2 text-sm font-bold text-brand-text hover:bg-brand-surface2">
                {t("ui.header.joinFree")}
              </Link>
            ) : null}
          </div>
        </div>
        <button type="button" onClick={onDismiss} aria-label={t("ui.promo.dismiss")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-brand-muted hover:bg-brand-surface2 hover:text-brand-text">
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}

/**
 * Start hidden on every server/hydration render, then opt in after reading the cookie.
 * This prevents cached HTML from flashing the promo for returning visitors.
 */
export function MobilePlusBanner({ signedIn }: { signedIn: boolean }) {
  const currentPath = usePathname() ?? "/";
  const pathname = splitLocalePath(currentPath).path;
  const plus = usePlus();
  const open = usePlusSalesOpen();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setDismissed(isPlusBannerDismissed(document.cookie)), 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (dismissed || pathname !== "/" || plus || !open) return null;
  const dismiss = () => {
    setDismissed(true);
    document.cookie = PLUS_BANNER_DISMISS_COOKIE_SET;
  };
  return <MobilePlusBannerView signedIn={signedIn} currentPath={currentPath} onDismiss={dismiss} />;
}
