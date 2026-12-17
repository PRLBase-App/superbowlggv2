"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALE_TAG, LOCALE_TIME_ZONE, isLocale, isLocalizedPath, localizePath, splitLocalePath, type Locale } from "./config";
import type { MessageKey } from "./messages";
import { format, type Vars } from "./format";

type ClientMessages = Partial<Record<MessageKey, string>>;
const I18nContext = createContext<{ locale: Locale; messages: ClientMessages }>({ locale: DEFAULT_LOCALE, messages: {} });

export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: ClientMessages; children: ReactNode }) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const { locale, messages } = useContext(I18nContext);
  return useMemo(() => ({
    locale,
    tag: LOCALE_TAG[locale],
    timeZone: LOCALE_TIME_ZONE[locale],
    t: (key: MessageKey, vars?: Vars) => format(messages[key] ?? key, vars),
    href: (path: string) => localizePath(path, locale),
  }), [locale, messages]);
}

function readPreferredLocale(): Locale | null {
  const match = new RegExp(`(?:^|; )${LOCALE_COOKIE.replace(".", "\\.")}=([a-z]{2})`).exec(document.cookie);
  return match && isLocale(match[1]) ? match[1] : null;
}
const noSubscribe = () => () => {};

/**
 * Locale for outgoing links. On a translated page, links keep that page's language. On English-only pages
 * (blog, legal, …) links follow the visitor's saved choice, so a Spanish reader returns to Spanish pages.
 */
export function useLinkLocale(): { linkLocale: Locale; pageLocale: Locale } {
  const pathname = usePathname() ?? "/";
  const preferred = useSyncExternalStore(noSubscribe, readPreferredLocale, () => null);
  const current = splitLocalePath(pathname);
  const pageLocale = current.prefixed ? current.locale : DEFAULT_LOCALE;
  if (pageLocale !== DEFAULT_LOCALE || isLocalizedPath(current.path)) return { linkLocale: pageLocale, pageLocale };
  return { linkLocale: preferred ?? DEFAULT_LOCALE, pageLocale };
}
