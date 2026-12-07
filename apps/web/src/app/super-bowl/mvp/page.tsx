import type { Metadata } from "next";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { SUPER_BOWLS } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { faqJsonLd } from "@/lib/answers";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export const metadata: Metadata = buildPageMetadata({
  title: ["Super Bowl MVPs: Complete Winners List", " (1967–2026)"],
  description: "Every Super Bowl MVP winner from Bart Starr (Super Bowl I) through Super Bowl LX, plus all-time multi-time MVP leaders Tom Brady, Joe Montana & Patrick Mahomes.",
  canonical: "/super-bowl/mvp",
});

export const revalidate = 3600;

export default async function SuperBowlMvpPage() {
  const mvpCounts = new Map<string, number>();
  for (const sb of SUPER_BOWLS) {
    if (sb.mvp === "TBD") continue;
    for (const name of sb.mvp.split(" / ")) mvpCounts.set(name, (mvpCounts.get(name) ?? 0) + 1);
  }
  const top = [...mvpCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
  const faq = [
    {
      question: "Who has won the most Super Bowl MVP awards?",
      answer: `${top[0]?.[0] ?? "Tom Brady"} holds the all-time record with ${top[0]?.[1] ?? 5} Super Bowl MVP awards.`,
    },
    {
      question: "Has a defensive player or losing-team player ever won Super Bowl MVP?",
      answer: "Yes. Chuck Howley (Super Bowl V, Dallas Cowboys) is the only player from a losing team to win Super Bowl MVP, and several defensive stars including Harvey Martin, Randy White, Richard Dent, Ray Lewis, Malcolm Smith and Von Miller have won the award.",
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Super Bowl", href: "/super-bowl" }, { label: "MVP" }]} />
      <SeoHubShell title="Super Bowl MVPs" description="Every Super Bowl MVP, with the all-time leaders.">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="font-display mb-3 text-xl font-semibold">MVP by game</h2>
            <div className="space-y-1.5">
              {[...SUPER_BOWLS].reverse().map((sb) => (
                <div key={sb.number} className="flex items-center justify-between rounded-lg border border-brand-border bg-brand-surface px-3 py-2 text-sm">
                  <span className="text-brand-muted">SB {sb.number} · {sb.year}</span>
                  <span className="font-semibold text-brand-text">{sb.mvp}</span>
                </div>
              ))}
            </div>
          </div>
          <aside>
            <h2 className="font-display mb-3 text-xl font-semibold">Most MVPs</h2>
            <div className="space-y-1.5">
              {top.map(([name, count]) => (
                <div key={name} className="flex items-center justify-between rounded-lg border border-brand-border bg-brand-surface px-3 py-2 text-sm">
                  <span className="font-medium text-brand-text">{name}</span>
                  <span className="badge bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/30">{count}</span>
                </div>
              ))}
            </div>
          </aside>
        </div>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/mvp" />
      </SeoHubShell>
    </>
  );
}
