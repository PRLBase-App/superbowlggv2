import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { WidgetConfigurator, type WidgetGameOption } from "@/components/widget-configurator";
import { WidgetLicensePanel } from "@/components/widget-license-panel";
import Link from "@/components/link";
import { getSession } from "@/lib/session";
import { getPlusStatus } from "@/lib/plus/membership";
import { plusSalesOpen } from "@/lib/plus/availability";
import { getOwnWidgetLicense } from "@/lib/widget-license";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { faqJsonLd } from "@/lib/answers";
import type { EmbedWidgetType } from "@/lib/embed";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata } from "@/lib/seo-titles";

export const metadata: Metadata = buildPageMetadata({
  title: ["Free NFL Live Score & Odds Widgets", " for Websites (Embed)"],
  description: "Embed free live NFL scoreboards, single-game live trackers, AFC & NFC standings, playoff odds and Super Bowl LXI widgets on any website — auto-updating iframe.",
  canonical: "/widgets",
});

export const dynamic = "force-dynamic";

const FAQ = [
  {
    question: "Are Superbowl.gg NFL live score and odds widgets free to embed?",
    answer: "Yes. Every embeddable widget — including the live NFL scoreboard, single-game live tracker, standings, playoff odds and Super Bowl LXI favorites — is 100% free for blogs, fan sites, newsletters and intranets with no API key required.",
  },
  {
    question: "Do the embedded NFL live scores update automatically during games?",
    answer: "Yes. The Live NFL Scores widget polls every 15 seconds and the Single Live Game tracker polls every 20 seconds for updated scores, quarter, game clock, latest play updates and live prediction-market probabilities.",
  },
  {
    question: "Can I remove the Superbowl.gg branding or use my own colors?",
    answer: "Yes, with the SBGG+ widget license. Add up to 3 domains (subdomains included) and an optional accent color, then copy the licensed code: on those sites the widgets show no Superbowl.gg logo, footer link or \"Powered by\" line. The free widgets stay free with branding.",
  },
  {
    question: "Do the widgets support dark mode and mobile screens?",
    answer: "Yes. Switch between Light and Dark themes using the configurator or ?theme=dark in the iframe URL. Every widget uses responsive layouts that fit sidebars, blog posts and mobile viewports.",
  },
];

const VALID_WIDGETS = new Set<EmbedWidgetType>(["live-scores", "game", "standings", "playoff-odds", "super-bowl-odds"]);

export default async function WidgetsPage({
  searchParams,
}: {
  searchParams: Promise<{ widget?: string; gameId?: string }>;
}) {
  const sp = await searchParams;
  const year = currentNflSeasonYear();
  const initialWidget: EmbedWidgetType =
    sp.widget && VALID_WIDGETS.has(sp.widget as EmbedWidgetType)
      ? (sp.widget as EmbedWidgetType)
      : "live-scores";

  const session = await getSession();
  const plus = session ? (await getPlusStatus(session.user.id)).active : false;
  const license = session && plus ? await getOwnWidgetLicense(session.user.id) : null;

  const games = await prisma.game.findMany({
    where: { season: { year }, seasonType: { not: "PRE" } },
    include: { homeTeam: { select: { shortName: true, abbreviation: true } }, awayTeam: { select: { shortName: true, abbreviation: true } } },
    orderBy: [{ status: "asc" }, { scheduledAt: "asc" }],
    take: 40,
  });

  // Sort LIVE first, then SCHEDULED, then FINAL (most recent first).
  const priority: Record<string, number> = { LIVE: 0, SCHEDULED: 1, FINAL: 2 };
  const sortedGames: WidgetGameOption[] = [...games]
    .sort((a, b) => (priority[a.status] ?? 3) - (priority[b.status] ?? 3))
    .slice(0, 24)
    .map((g) => ({
      id: g.id,
      status: g.status,
      label: `${g.awayTeam.shortName} @ ${g.homeTeam.shortName} (${g.status === "LIVE" ? `${g.awayScore}-${g.homeScore} LIVE` : g.status === "FINAL" ? `${g.awayScore}-${g.homeScore} Final` : g.scheduledAt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })})`,
    }));

  const appSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Superbowl.gg Embeddable NFL Live Widgets",
    url: "https://superbowl.gg/widgets",
    applicationCategory: "SportsApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    description: "Free HTML iframe widgets for live NFL scores, single-game live trackers, AFC & NFC standings, playoff odds and Super Bowl LXI futures.",
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Embeddable Widgets" }]} />
      <SeoHubShell
        title="Free Embeddable NFL Live Widgets"
        description="Drop real-time NFL scoreboards, single-game live trackers, standings, playoff probabilities and Super Bowl LXI odds onto any website in one copy-paste."
        links={[
          { href: "/nfl/scores", label: "Live NFL scores" },
          { href: "/nfl/standings", label: "NFL standings" },
          { href: "/nfl/playoffs", label: "Playoff picture" },
          { href: "/super-bowl/squares", label: "Super Bowl Squares" },
        ]}
      >
        <WidgetConfigurator
          games={sortedGames}
          initialWidget={initialWidget}
          initialGameId={sp.gameId}
          license={license?.domains.length ? { key: license.key, version: `${license.accent ?? ""}${license.domains.join(",")}`.replace(/[^a-z0-9]/gi, "").slice(0, 40) || "1" } : null}
        />

        {plus ? (
          <WidgetLicensePanel initial={license ? { domains: license.domains, accent: license.accent } : null} />
        ) : plusSalesOpen() ? (
          <p className="card text-sm text-brand-muted">
            <span className="font-semibold text-brand-text">Running a team site or newsletter?</span> The SBGG+ widget license removes the superbowl.gg branding and puts the widgets in your colors on up to 3 domains.{" "}
            <Link href="/plus" className="font-semibold text-brand-primary underline">See SBGG+</Link>
          </p>
        ) : null}

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">Embeddable NFL Widget FAQ</h2>
          {FAQ.map((item) => (
            <details key={item.question} className="card">
              <summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary>
              <p className="mt-2 text-sm text-brand-muted">{item.answer}</p>
            </details>
          ))}
        </section>

        <RelatedNflHubs context="scores" excludeHref="/widgets" />
      </SeoHubShell>
    </>
  );
}
