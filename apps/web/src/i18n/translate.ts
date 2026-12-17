import { LOCALE_TAG, LOCALE_TIME_ZONE, localizePath, type Locale } from "./config";
import { MESSAGES, type MessageKey, type Messages } from "./messages";

import { format, type Vars } from "./format";

export { format, type Vars };

export function translator(locale: Locale) {
  const dict: Messages = MESSAGES[locale];
  return (key: MessageKey, vars?: Vars) => format(dict[key] ?? MESSAGES.en[key], vars);
}

export type I18n = ReturnType<typeof makeI18n>;

export function makeI18n(locale: Locale) {
  const tag = LOCALE_TAG[locale];
  const timeZone = LOCALE_TIME_ZONE[locale];
  return {
    locale,
    tag,
    timeZone,
    t: translator(locale),
    href: (path: string) => localizePath(path, locale),
    number: (value: number, options?: Intl.NumberFormatOptions) => value.toLocaleString(tag, options),
    /** Date/time in the edition's time zone (US Eastern for en/es, local time for pt/fr/de), in the reader's language. */
    date: (value: Date, options: Intl.DateTimeFormatOptions) => value.toLocaleString(tag, { timeZone, ...options }),
    ordinal: (value: number) => ordinalFor(locale, value),
    /** Short week badge: W5, PS2, PO1 (localized). */
    weekBadge: (seasonType: string | null | undefined, week: number | null | undefined) => {
      const t = translator(locale);
      const n = week ?? "";
      return seasonType === "PRE" ? t("common.preseasonShort", { week: n }) : seasonType === "POST" ? t("common.playoffShort", { week: n }) : t("common.weekShort", { week: n });
    },
    status: (status: string) => {
      const t = translator(locale);
      const key = ({ SCHEDULED: "common.scheduled", LIVE: "common.live", FINAL: "common.final", POSTPONED: "common.postponed", CANCELLED: "common.cancelled", SUSPENDED: "common.suspended" } as const)[status as "LIVE"];
      return key ? t(key) : status;
    },
    /** Kickoff like "Sun, Dec 14, 1:00 PM EST" / "So., 14. Dez., 19:00 MEZ" in the edition's time zone. */
    kickoff: (value: Date | string) => (typeof value === "string" ? new Date(value) : value).toLocaleString(tag, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" }),
  };
}

/** Messages the client needs (header, footer switcher, predictor): every key under "ui.". */
export function clientMessages(locale: Locale): Partial<Record<MessageKey, string>> {
  const dict = MESSAGES[locale];
  const out: Partial<Record<MessageKey, string>> = {};
  for (const key of Object.keys(MESSAGES.en) as MessageKey[]) if (key.startsWith("ui.")) out[key] = dict[key] ?? MESSAGES.en[key];
  return out;
}

/** Localized ordinal: 3rd, 3.º, 3º, 3e, 3. */
export function ordinalFor(locale: Locale, value: number): string {
  switch (locale) {
    case "es": return `${value}.º`;
    case "pt": return `${value}º`;
    case "fr": return value === 1 ? "1er" : `${value}e`;
    case "de": return `${value}.`;
    default: {
      const mod100 = value % 100;
      if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
      return `${value}${["th", "st", "nd", "rd"][value % 10] ?? "th"}`;
    }
  }
}
