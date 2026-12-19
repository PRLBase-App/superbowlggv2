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
import { MobilePlusBanner, MobilePlusBannerView } from "@/components/mobile-plus-banner";
import { PlusProvider } from "@/components/plus-context";
import { isPlusBannerDismissed, PLUS_BANNER_DISMISS_COOKIE, PLUS_BANNER_DISMISS_COOKIE_SET } from "@/lib/plus/banner-dismissal";

// Vitest uses the classic JSX transform for these Next components.
(globalThis as typeof globalThis & { React: typeof React }).React = React;

function renderView({ signedIn = false, currentPath = "/", locale = "en" as Locale } = {}) {
  return renderToStaticMarkup(
    createElement(I18nProvider,
      { locale, messages: MESSAGES[locale] } as ComponentProps<typeof I18nProvider>,
      createElement(MobilePlusBannerView, { signedIn, currentPath, onDismiss: () => {} })),
  );
}

function renderWrapper({ signedIn = false, plus = false, open = true, locale = "en" as Locale } = {}) {
  return renderToStaticMarkup(
    createElement(I18nProvider,
      { locale, messages: MESSAGES[locale] } as ComponentProps<typeof I18nProvider>,
      createElement(PlusProvider,
        { active: plus, open } as ComponentProps<typeof PlusProvider>,
        createElement(MobilePlusBanner, { signedIn })),
    ),
  );
}

describe("mobile SBGG+ home banner", () => {
  it("distinguishes the paid upgrade from free registration", () => {
    const html = renderView();
    expect(html).toContain("sm:hidden");
    expect(html).toContain('href="/plus"');
    expect(html).toContain('href="/auth/sign-up?next=%2F"');
    expect(html).toContain("SBGG+ is a paid upgrade from $29.99/year. A free Superbowl.gg account is available and stays free.");
    expect(html).toContain("Join free");
    expect(html).toContain("Dismiss SBGG+ banner");
  });

  it("omits the signup link for signed-in users", () => {
    const html = renderView({ signedIn: true });
    expect(html).toContain('href="/plus"');
    expect(html).not.toContain("/auth/sign-up");
  });

  it("starts hidden during SSR and parses only the exact dismissal cookie", () => {
    expect(renderWrapper()).toBe("");
    expect(renderWrapper({ plus: true })).toBe("");
    expect(renderWrapper({ open: false })).toBe("");
    expect(isPlusBannerDismissed(`lang=en; ${PLUS_BANNER_DISMISS_COOKIE}=1`)).toBe(true);
    expect(isPlusBannerDismissed(`${PLUS_BANNER_DISMISS_COOKIE}=0`)).toBe(false);
    expect(isPlusBannerDismissed(`x${PLUS_BANNER_DISMISS_COOKIE}=1`)).toBe(false);
    expect(isPlusBannerDismissed(null)).toBe(false);
    expect(PLUS_BANNER_DISMISS_COOKIE_SET).toContain("path=/");
    expect(PLUS_BANNER_DISMISS_COOKIE_SET).toContain("max-age=31536000");
    expect(PLUS_BANNER_DISMISS_COOKIE_SET).toContain("samesite=lax");
  });

  it("preserves the locale and has complete translations", () => {
    for (const locale of LOCALES) {
      const html = renderView({ locale });
      expect(html, locale).toContain('href="/auth/sign-up?next=%2F"');
      expect(html, locale).not.toContain("ui.promo.mobileBody");
      expect(html, locale).not.toContain("ui.promo.mobileTitle");
    }
    expect(renderView({ locale: "de", currentPath: "/de" })).toContain('href="/auth/sign-up?next=%2Fde"');
  });
});
