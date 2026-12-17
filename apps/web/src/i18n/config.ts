/** Locales, URL scheme and which routes exist in every language. Safe to import from middleware, server and client. */
export const LOCALES = ["en", "es", "pt", "fr", "de"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "sbgg.lang";

/** BCP 47 tags for Intl formatting. Spanish targets US Hispanics and Latin America, Portuguese targets Brazil. */
export const LOCALE_TAG: Record<Locale, string> = { en: "en-US", es: "es-US", pt: "pt-BR", fr: "fr-FR", de: "de-DE" };

/**
 * Time zone for kickoffs and dates per edition. English and Spanish (US Hispanic + Mexico audience) keep US Eastern,
 * the NFL's reference zone; Brazil, France and Germany read their own local time.
 */
export const LOCALE_TIME_ZONE: Record<Locale, string> = { en: "America/New_York", es: "America/New_York", pt: "America/Sao_Paulo", fr: "Europe/Paris", de: "Europe/Berlin" };
/** hreflang / <html lang> values: language-wide so Portugal, Spain, Canada, Austria and Switzerland match too. */
export const HREFLANG: Record<Locale, string> = { en: "en", es: "es", pt: "pt", fr: "fr", de: "de" };
export const LOCALE_NAME: Record<Locale, string> = { en: "English", es: "Español", pt: "Português", fr: "Français", de: "Deutsch" };
export const OG_LOCALE: Record<Locale, string> = { en: "en_US", es: "es_US", pt: "pt_BR", fr: "fr_FR", de: "de_DE" };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Routes that are translated. Only these get /es, /pt, /fr and /de versions; every other path under a locale prefix
 * redirects to English, so untranslated pages never appear twice.
 */
const LOCALIZED_ROUTES: RegExp[] = [
  /^\/$/,
  /^\/nfl$/,
  /^\/nfl\/teams$/,
  /^\/nfl\/teams\/[a-z0-9-]+\/schedule$/,
  /^\/nfl\/teams\/[a-z0-9-]+\/roster$/,
  /^\/nfl\/week\/\d{1,2}$/,
  /^\/super-bowl$/,
  /^\/super-bowl\/(winners|history|odds|schedule|squares)$/,
  /^\/nfl\/(news|injuries|players|power-rankings|stats|odds)$/,
  /^\/games$/,
  /^\/games\/[a-z0-9]+$/,
  /^\/nfl\/players\/[a-z0-9-]+$/,
  /^\/nfl\/standings$/,
  /^\/nfl\/scores$/,
  /^\/nfl\/schedule$/,
  /^\/nfl\/tv-schedule$/,
  /^\/nfl\/playoffs$/,
  /^\/nfl\/playoffs\/eliminated$/,
  /^\/nfl\/playoffs\/scenarios\/[a-z0-9-]+$/,
  /^\/nfl\/playoff-predictor$/,
  /^\/nfl\/draft-order$/,
  /^\/nfl\/teams\/[a-z0-9-]+$/,
  /^\/plus$/,
  /^\/plus\/success$/,
  /^\/pools$/,
  /^\/pools\/[a-z2-9]{8}$/,
  /^\/pools\/[a-z2-9]{8}\/bracket$/,
  /^\/pools\/[a-z2-9]{8}\/print$/,
];

export function isLocalizedPath(path: string): boolean {
  const clean = path.split(/[?#]/, 1)[0]!.replace(/\/+$/, "") || "/";
  return LOCALIZED_ROUTES.some((pattern) => pattern.test(clean));
}

/** Splits `/es/nfl/standings` into `{ locale: "es", path: "/nfl/standings", prefixed: true }`. */
export function splitLocalePath(pathname: string): { locale: Locale; path: string; prefixed: boolean } {
  const match = /^\/(en|es|pt|fr|de)(?=\/|$)/.exec(pathname);
  if (!match) return { locale: DEFAULT_LOCALE, path: pathname || "/", prefixed: false };
  return { locale: match[1] as Locale, path: pathname.slice(match[0].length) || "/", prefixed: true };
}

/** Adds the locale prefix to an internal href when that route is translated; leaves everything else untouched. */
export function localizePath(href: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE || !href.startsWith("/") || href.startsWith("//")) return href;
  if (splitLocalePath(href).prefixed) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  if (!isLocalizedPath(path)) return href;
  return `/${locale}${path === "/" ? "" : path}${cut === -1 ? "" : href.slice(cut)}`;
}

/** hreflang map for a translated path, including x-default (English). */
export function languageAlternates(path: string, origin = ""): Record<string, string> {
  const map: Record<string, string> = {};
  for (const locale of LOCALES) map[HREFLANG[locale]] = `${origin}${localizePath(path, locale)}`;
  map["x-default"] = `${origin}${path}`;
  return map;
}
