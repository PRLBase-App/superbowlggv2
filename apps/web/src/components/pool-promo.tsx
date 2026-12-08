import Link from "@/components/link";
import { getI18n } from "@/i18n/server";

/** Playoff bracket pool teaser on standings, playoff and game pages (free to start). */
export async function PoolPromo({ className = "" }: { className?: string }) {
  const { t } = await getI18n();
  return (
    <aside className={`flex flex-col gap-3 rounded-2xl border border-emerald-400/40 bg-gradient-to-br from-emerald-400/10 to-transparent p-4 sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-brand-text">
          <span className="mr-1.5 rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">{t("pools.eyebrow")}</span>
          {t("pools.promoTitle")}
        </p>
        <p className="mt-1 text-sm text-brand-muted">{t("pools.promoBody")}</p>
      </div>
      <Link href="/pools" className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-400">
        {t("pools.promoCta")}
      </Link>
    </aside>
  );
}
