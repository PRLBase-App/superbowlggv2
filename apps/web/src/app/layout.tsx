import type { Metadata, Viewport } from "next";
import { Inter, Oswald } from "next/font/google";
import { headers } from "next/headers";
import { AnalyticsLoader } from "@/components/analytics-loader";
import "./globals.css";
import { SiteHeader } from "@/components/header";
import { SiteFooter } from "@/components/footer";
import { PendingPicksPublisher } from "@/components/pending-picks-publisher";
import { THEME_BOOT_SCRIPT } from "@/components/theme-toggle";
import { getSessionUser } from "@/lib/session";
import { brand, env } from "@sbgg/core";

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
  const isEmbed = pathname === "/embed" || pathname.startsWith("/embed/");
  if (isEmbed) {
    return (
      <html lang="en" className={`${inter.variable} ${oswald.variable}`} suppressHydrationWarning>
        <body className="min-h-screen bg-transparent text-brand-text antialiased">{children}</body>
      </html>
    );
  }
  const user = await getSessionUser();
  const googleAnalyticsId = env().GOOGLE_ANALYTICS_ID;
  const canonical = HUB_CANONICAL_PATHS.has(pathname) ? `https://${brand.domain}${pathname}` : null;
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
    <html lang="en" className={`${inter.variable} ${oswald.variable}`} data-theme={user?.themePreference ?? "LIGHT"} {...(user ? { "data-theme-user": "1" } : {})} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        {canonical ? <link rel="canonical" href={canonical} /> : null}
      </head>
      <body className="min-h-screen bg-brand-bg text-brand-text">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />
        <SiteHeader user={user} />
        <main className="mx-auto min-h-[60vh] max-w-[1440px] px-4 py-6 pb-24 sm:px-6 md:pb-6">{children}</main>
        <SiteFooter />
        <PendingPicksPublisher authenticated={Boolean(user)} />
      </body>
      {googleAnalyticsId ? <AnalyticsLoader gaId={googleAnalyticsId} /> : null}
    </html>
  );
}
