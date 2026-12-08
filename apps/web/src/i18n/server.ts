import { headers } from "next/headers";
import { cache } from "react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./config";
import { makeI18n } from "./translate";

/** Locale of the current request, set by middleware from the URL prefix (never from client headers). */
export const getLocale = cache(async (): Promise<Locale> => {
  const value = (await headers()).get("x-sbgg-locale");
  return isLocale(value) ? value : DEFAULT_LOCALE;
});

export async function getI18n() {
  return makeI18n(await getLocale());
}
