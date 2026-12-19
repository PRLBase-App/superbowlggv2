export const PLUS_BANNER_DISMISS_COOKIE = "sbgg_plus_banner_dismissed";
export const PLUS_BANNER_DISMISS_COOKIE_SET = `${PLUS_BANNER_DISMISS_COOKIE}=1; path=/; max-age=31536000; samesite=lax`;

/** Read the dismissal during SSR so returning visitors never receive the banner HTML again. */
export function isPlusBannerDismissed(cookieHeader: string | null): boolean {
  return Boolean(cookieHeader?.split(";").some((cookie) => cookie.trim() === `${PLUS_BANNER_DISMISS_COOKIE}=1`));
}
