export const PLUS_BANNER_DISMISS_COOKIE = "sbgg_plus_banner_dismissed";
export const PLUS_BANNER_DISMISS_COOKIE_SET = `${PLUS_BANNER_DISMISS_COOKIE}=1; path=/; max-age=31536000; samesite=lax`;

/** Read the dismissal before opting in client-side; the initial render always stays hidden. */
export function isPlusBannerDismissed(cookieHeader: string | null): boolean {
  return Boolean(cookieHeader?.split(";").some((cookie) => cookie.trim() === `${PLUS_BANNER_DISMISS_COOKIE}=1`));
}
