"use client";

import { Globe } from "lucide-react";
import { usePathname } from "next/navigation";
import { LOCALES, LOCALE_COOKIE, LOCALE_NAME, isLocale, isLocalizedPath, localizePath, splitLocalePath } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { trackEvent } from "@/lib/pick-store";

/** Footer language dropdown. Saves the choice and opens the same page in that language when it is translated. */
export function LanguageSwitcher() {
  const { locale, t } = useI18n();
  const pathname = usePathname() ?? "/";
  const { path } = splitLocalePath(pathname);
  const translated = isLocalizedPath(path);

  function change(next: string) {
    if (!isLocale(next) || next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next};path=/;max-age=31536000;samesite=lax`;
    trackEvent("lang_switch", { from: locale, to: next, page: path });
    const target = translated ? localizePath(path, next) : path;
    window.location.assign(`${target}${window.location.search}${window.location.hash}`);
  }

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-white/45" htmlFor="language-switcher">
        <Globe className="h-3.5 w-3.5" aria-hidden />{t("ui.lang.label")}
      </label>
      <select
        id="language-switcher"
        value={locale}
        onChange={(event) => change(event.target.value)}
        className="min-h-11 w-full max-w-[220px] rounded-xl border border-white/15 bg-white/8 px-3 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#4f7dff]"
      >
        {LOCALES.map((code) => <option key={code} value={code} className="text-brand-text">{LOCALE_NAME[code]}</option>)}
      </select>
      {!translated ? <p className="max-w-[260px] text-[11px] leading-4 text-white/45">{t("ui.lang.englishOnly")}</p> : null}
    </div>
  );
}
