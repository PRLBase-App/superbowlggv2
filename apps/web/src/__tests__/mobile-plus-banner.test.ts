import React, { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LOCALES, type Locale } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));
vi.mock("@/components/link", async () => {
  const { createElement: h } = await import("react");
  return { default: ({ href, children, ...props }: ComponentProps<"a">) => h("a", { href, ...props }, children) };
});
vi.mock("@/lib/pick-store", () => ({ trackEvent: vi.fn() }));

import { I18nProvider } from "@/i18n/client";
import { MobilePlusBanner } from "@/components/mobile-plus-banner";
import { PlusProvider } from "@/components/plus-context";
import { isPlusBannerDismissed, PLUS_BANNER_DISMISS_COOKIE, PLUS_BANNER_DISMISS_COOKIE_SET } from "@/lib/plus/banner-dismissal";

// Vitest uses the classic JSX transform for these Next components.
(globalThis as typeof globalThis & { React: typeof React }).React = React;

function renderBanner({ signedIn = false, plus = false, open = true, initialDismissed = false, locale = "en" as Locale } = {}) {
  return renderToStaticMarkup(
    createElement(I18nProvider,
      { locale, messages: MESSAGES[locale] } as ComponentProps<typeof I18nProvider>,
      createElement(PlusProvider,
        { active: plus, open } as ComponentProps<typeof PlusProvider>,
        createElement(MobilePlusBanner, { signedIn, initialDismissed })),
    ),
  );
}

describe("mobile SBGG+ home banner", () => {
  it("distinguishes the paid upgrade from free registration", () => {
    const html = renderBanner();
    expect(html).toContain("sm:hidden");
    expect(html).toContain('href="/plus"');
    expect(html).toContain('href="/auth/sign-up?next=%2F"');
    expect(html).toContain("SBGG+ is a paid upgrade from $29.99/year. A free Superbowl.gg account is available and stays free.");
    expect(html).toContain("Join free");
    expect(html).toContain("Dismiss SBGG+ banner");
  });

  it("omits the signup link for signed-in users and hides the banner for members or closed sales", () => {
    const signedIn = renderBanner({ signedIn: true });
    expect(signedIn).toContain('href="/plus"');
    expect(signedIn).not.toContain("/auth/sign-up");
    expect(renderBanner({ plus: true })).toBe("");
    expect(renderBanner({ open: false })).toBe("");
  });

  it("honors dismissal in the initial server render and parses only the exact cookie", () => {
    expect(renderBanner({ initialDismissed: true })).toBe("");
    expect(isPlusBannerDismissed(`lang=en; ${PLUS_BANNER_DISMISS_COOKIE}=1`)).toBe(true);
    expect(isPlusBannerDismissed(`${PLUS_BANNER_DISMISS_COOKIE}=0`)).toBe(false);
    expect(isPlusBannerDismissed(`x${PLUS_BANNER_DISMISS_COOKIE}=1`)).toBe(false);
    expect(isPlusBannerDismissed(null)).toBe(false);
    expect(PLUS_BANNER_DISMISS_COOKIE_SET).toContain("path=/");
    expect(PLUS_BANNER_DISMISS_COOKIE_SET).toContain("max-age=31536000");
    expect(PLUS_BANNER_DISMISS_COOKIE_SET).toContain("samesite=lax");
  });

  it("shows only on the home page, preserves the locale and has complete translations", () => {
    navigation.pathname = "/nfl/scores";
    expect(renderBanner()).toBe("");
    navigation.pathname = "/";
    for (const locale of LOCALES) {
      const html = renderBanner({ locale });
      expect(html, locale).toContain('href="/auth/sign-up?next=%2F"');
      expect(html, locale).not.toContain("ui.promo.mobileBody");
      expect(html, locale).not.toContain("ui.promo.mobileTitle");
    }
    navigation.pathname = "/de";
    expect(renderBanner({ locale: "de" })).toContain('href="/auth/sign-up?next=%2Fde"');
    navigation.pathname = "/";
  });
});
