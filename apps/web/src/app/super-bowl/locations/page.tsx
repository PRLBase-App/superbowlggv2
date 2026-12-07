import type { Metadata } from "next";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card } from "@/components/ui";
import { SUPER_BOWLS } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { faqJsonLd } from "@/lib/answers";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export const metadata: Metadata = buildPageMetadata({
  title: ["Super Bowl Locations & Host Cities", ": Complete List (1967–2027)"],
  description: "Every Super Bowl host city from 1967 to Super Bowl LXI (Inglewood, CA in 2027) — see which cities have hosted the Big Game most often.",
  canonical: "/super-bowl/locations",
});

export const revalidate = 3600;

export default async function SuperBowlLocationsPage() {
  const cities = new Map<string, number>();
  for (const sb of SUPER_BOWLS) cities.set(sb.city, (cities.get(sb.city) ?? 0) + 1);
  const rows = [...cities.entries()].sort((a, b) => b[1] - a[1]);
  const faq = [
    {
      question: "Which cities have hosted the most Super Bowls?",
      answer: `${rows.slice(0, 3).map(([city, count]) => `${city} (${count}×)`).join(", ")} lead all Super Bowl host cities.`,
    },
    {
      question: "Where is Super Bowl LXI (2027) located?",
      answer: "Super Bowl LXI will be held on February 14, 2027 in Inglewood, California (Los Angeles metro area) at SoFi Stadium.",
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Super Bowl", href: "/super-bowl" }, { label: "Locations" }]} />
      <SeoHubShell title="Super Bowl Locations" description="Host cities for every Super Bowl.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(([city, count]) => (
            <Card key={city} className="flex items-center justify-between">
              <span className="font-medium text-brand-text">{city}</span>
              <span className="badge bg-brand-primary/15 text-brand-primary ring-1 ring-brand-primary/30">{count}×</span>
            </Card>
          ))}
        </div>
        <p className="text-sm text-brand-muted">Stadium details on the <a className="text-brand-primary hover:underline" href="/super-bowl/stadiums">stadiums page</a>.</p>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/locations" />
      </SeoHubShell>
    </>
  );
}
