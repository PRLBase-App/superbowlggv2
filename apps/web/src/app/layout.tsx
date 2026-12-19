import type { Metadata, Viewport } from "next";
import { Inter, Oswald } from "next/font/google";
import { headers } from "next/headers";
import { AnalyticsLoader } from "@/components/analytics-loader";
import "./globals.css";
import { SiteHeader } from "@/components/header";
import { MobilePlusBanner } from "@/components/mobile-plus-banner";
import { SiteFooter } from "@/components/footer";
import { PendingPicksPublisher } from "@/components/pending-picks-publisher";
import { THEME_BOOT_SCRIPT } from "@/components/theme-toggle";
import { SPOILER_BOOT_SCRIPT } from "@/components/spoiler";
import { SpoilerGuard } from "@/components/spoiler-guard";
import { getSessionUser } from "@/lib/session";
import { getPlusStatus } from "@/lib/plus/membership";
import { plusSalesOpen } from "@/lib/plus/availability";
import { PlusProvider } from "@/components/plus-context";
import { isPlusBannerDismissed } from "@/lib/plus/banner-dismissal";
import { brand, env } from "@sbgg/core";
import { HREFLANG, LOCALE_COOKIE, isLocalizedPath } from "@/i18n/config";
import { I18nProvider } from "@/i18n/client";
import { getLocale } from "@/i18n/server";
import { clientMessages } from "@/i18n/translate";

/**
 * First visit only (no language cookie yet, never for bots): remember the browser language and, on an English page
 * that exists in that language, switch once to the translated URL. Every language has its own URL, so edge caches
 * stay correct and search engines always see the URL they requested.
 */
function languageBootScript(pageLocale: string, localized: boolean): string {
  return `(function(){try{if(/(?:^|; )${LOCALE_COOKIE.replace(".", "\\.")}=/.test(document.cookie))return;var n=navigator,u=n.userAgent||"";if(n.webdriver||/bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i.test(u))return;var l=n.languages&&n.languages.length?n.languages:[n.language||"en"],p="en";for(var i=0;i<l.length;i++){var c=String(l[i]).slice(0,2).toLowerCase();if(c==="en")break;if(["es","pt","fr","de"].indexOf(c)>=0){p=c;break}}document.cookie="${LOCALE_COOKIE}="+p+";path=/;max-age=31536000;samesite=lax";if(${JSON.stringify(pageLocale)}==="en"&&${localized ? "true" : "false"}&&p!=="en")location.replace("/"+p+location.pathname+location.search+location.hash)}catch(e){}})();`;
}

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const oswald = Oswald({ subsets: ["latin"], variable: "--font-display" });

const HUB_CANONICAL_PATHS = new Set([
  "/", "/games", "/predict", "/predictions", "/marketplace", "/achievements", "/how-it-works", "/blog",
  "/leaderboard/all-time", "/leaderboard/weekly", "/leaderboard/monthly", "/leaderboard/season",
  "/nfl", "/nfl/schedule", "/nfl/scores", "/nfl/standings", "/nfl/predictions", "/nfl/odds", "/nfl/stats",
  "/nfl/news", "/nfl/tv-schedule", "/nfl/teams", "/nfl/players", "/nfl/injuries", "/nfl/playoffs", "/nfl/power-rankings",
  "/super-bowl", "/super-bowl/predictions", "/super-bowl/odds", "/super-bowl/schedule",
  "/super-bowl/history", "/super-bowl/winners", "/super-bowl/mvp", "/super-bowl/records",
  "/super-bowl/locations", "/super-bowl/stadiums", "/widgets", "/affiliate-disclosure", "/responsible-gaming",
  "/privacy", "/terms", "/authors/superbowl-gg-editorial",
]);

export const metadata: Metadata = {
  metadataBase: new URL(`https://${brand.domain}`),
  applicationName: "Superbowl.gg",
  title: {
    default: "NFL Predictions, News, Stats & Super Bowl Odds",
    template: "%s",
  },
  description:
    "American football prediction platform. NFL picks, predictions, odds, standings, player stats, community leaderboards and Super Bowl analysis.",
  keywords: ["NFL predictions", "NFL picks", "Super Bowl", "NFL odds", "NFL schedule", "NFL scores", "American football predictions"],
  openGraph: {
    type: "website",
    siteName: "Superbowl.gg",
    title: "NFL Predictions, News, Stats & Super Bowl Odds",
    description: "Predict football. Build your record. Beat the crowd.",
  },
  twitter: {
    card: "summary_large_image",
    title: "NFL Predictions, News, Stats & Super Bowl Odds",
    description: "Predict football. Build your record. Beat the crowd.",
  },
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#131520",
  width: "device-width",
  initialScale: 1,
};

// Session-aware pages are runtime-rendered. Declaring this explicitly prevents
// Next's production build from probing PostgreSQL while assembling the image.
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-sbgg-pathname") ?? "";
  const locale = await getLocale();
  const isEmbed = pathname === "/embed" || pathname.startsWith("/embed/");
  if (isEmbed) {
    return (
      <html lang="en" className={`${inter.variable} ${oswald.variable}`} suppressHydrationWarning>
        <body className="min-h-screen bg-transparent text-brand-text antialiased">{children}</body>
      </html>
    );
  }
  const user = await getSessionUser();
  const plus = (await getPlusStatus(user?.id)).active;
  const plusOpen = plusSalesOpen();
  const plusBannerDismissed = isPlusBannerDismissed(requestHeaders.get("cookie"));
  const spoilerFree = plus && Boolean(user?.spoilerFree);
  const googleAnalyticsId = env().GOOGLE_ANALYTICS_ID;
  // Translated pages get their canonical and hreflang from page metadata.
  const canonical = locale === "en" && HUB_CANONICAL_PATHS.has(pathname) ? `https://${brand.domain}${pathname}` : null;
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `https://${brand.domain}/#organization`,
        name: "Superbowl.gg",
        url: `https://${brand.domain}`,
        logo: `https://${brand.domain}/logo.svg`,
        sameAs: [brand.socialLinks.x, brand.socialLinks.telegram],
      },
      {
        "@type": "WebSite",
        "@id": `https://${brand.domain}/#website`,
        name: "Superbowl.gg",
        alternateName: "Superbowl GG",
        url: `https://${brand.domain}`,
        publisher: { "@id": `https://${brand.domain}/#organization` },
        potentialAction: { "@type": "SearchAction", target: `https://${brand.domain}/search?q={search_term_string}`, "query-input": "required name=search_term_string" },
      },
    ],
  };
  return (
    <html lang={HREFLANG[locale]} className={`${inter.variable} ${oswald.variable}`} data-theme={user?.themePreference ?? "LIGHT"} {...(user ? { "data-theme-user": "1" } : {})} {...(spoilerFree ? { "data-spoiler-free": "" } : {})} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: languageBootScript(locale, isLocalizedPath(pathname)) }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SPOILER_BOOT_SCRIPT }} />
        {canonical ? <link rel="canonical" href={canonical} /> : null}
      </head>
      <body className="min-h-screen bg-brand-bg text-brand-text">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />
        <I18nProvider locale={locale} messages={clientMessages(locale)}>
          <PlusProvider active={plus} open={plusOpen}>
          <SiteHeader user={user} plus={plus} plusOpen={plusOpen} />
          <MobilePlusBanner signedIn={Boolean(user)} initialDismissed={plusBannerDismissed} />
          <main className="mx-auto min-h-[60vh] max-w-[1440px] px-4 py-6 pb-24 sm:px-6 md:pb-6">{children}</main>
          <SiteFooter />
          <PendingPicksPublisher authenticated={Boolean(user)} />
          <SpoilerGuard />
          </PlusProvider>
        </I18nProvider>
      </body>
      {googleAnalyticsId ? <AnalyticsLoader gaId={googleAnalyticsId} /> : null}
    </html>
  );
}
