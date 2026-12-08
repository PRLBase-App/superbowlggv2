"use client";

import Link from "@/components/link";
import { usePlus, usePlusSalesOpen } from "@/components/plus-context";
import { useI18n } from "@/i18n/client";
import { PLUS_PRICE_CENTS } from "@/lib/plus/prices";
import { trackEvent } from "@/lib/pick-store";

type Variant = "team" | "standings" | "scores" | "game";

const COPY = {
  team: { title: "ui.promo.teamTitle", body: "ui.promo.teamBody" },
  standings: { title: "ui.promo.standingsTitle", body: "ui.promo.standingsBody" },
  scores: { title: "ui.promo.scoresTitle", body: "ui.promo.scoresBody" },
  game: { title: "ui.promo.gameTitle", body: "ui.promo.gameBody" },
} as const;

/** Contextual SBGG+ teaser on traffic pages. Hidden for members. */
export function PlusPromo({ variant, team, className = "" }: { variant: Variant; team?: string; className?: string }) {
  const plus = usePlus();
  const open = usePlusSalesOpen();
  const { t, tag } = useI18n();
  if (plus || !open) return null;
  const usd = (cents: number) => (cents / 100).toLocaleString(tag, { style: "currency", currency: "USD" });
  const copy = COPY[variant];
  return (
    <aside className={`flex flex-col gap-3 rounded-2xl border border-brand-gold/40 bg-gradient-to-br from-brand-gold/10 to-transparent p-4 sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-brand-text">
          <span className="mr-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-slate-950">SBGG+</span>
          {t(copy.title, { team: team ?? "" })}
        </p>
        <p className="mt-1 text-sm text-brand-muted">{t(copy.body)}</p>
        <p className="mt-1 text-xs text-brand-muted">{t("ui.promo.price", { annual: usd(PLUS_PRICE_CENTS.ANNUAL), lifetime: usd(PLUS_PRICE_CENTS.LIFETIME) })}</p>
      </div>
      <Link
        href="/plus"
        onClick={() => trackEvent("plus_promo_click", { placement: variant })}
        className="inline-flex shrink-0 items-center justify-center rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
      >
        {t("ui.promo.cta")}
      </Link>
    </aside>
  );
}
