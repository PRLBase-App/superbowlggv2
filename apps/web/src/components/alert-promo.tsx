import Link from "@/components/link";
import { getI18n } from "@/i18n/server";
import { telegramBot } from "@/lib/alerts";

/** Team page: free Telegram alerts for this team (one team free, SBGG+ for more). */
export async function AlertPromo({ team, slug, className = "" }: { team: string; slug: string; className?: string }) {
  if (!telegramBot()) return null;
  const { t } = await getI18n();
  return (
    <aside className={`flex flex-col gap-3 rounded-2xl border border-sky-400/40 bg-gradient-to-br from-sky-400/10 to-transparent p-4 sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-brand-text">
          <span className="mr-1.5 rounded bg-sky-500 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">Telegram</span>
          {t("alerts.promoTitle", { team })}
        </p>
        <p className="mt-1 text-sm text-brand-muted">{t("alerts.promoBody")}</p>
      </div>
      <Link href={`/settings/alerts?team=${slug}`} prefetch={false} className="inline-flex shrink-0 items-center justify-center rounded-xl bg-sky-500 px-4 py-2 text-sm font-bold text-white hover:bg-sky-400">
        {t("alerts.promoCta")}
      </Link>
    </aside>
  );
}
