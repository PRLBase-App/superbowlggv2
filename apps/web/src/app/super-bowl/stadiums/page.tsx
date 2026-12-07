import type { Metadata } from "next";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card } from "@/components/ui";
import { SUPER_BOWLS } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { faqJsonLd } from "@/lib/answers";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export const metadata: Metadata = buildPageMetadata({
  title: ["Super Bowl Stadiums: Every Host Venue", " (1967–2027)"],
  description: "Every stadium that has hosted the Super Bowl from 1967 to SoFi Stadium in 2027, ranked by appearances with city and last Super Bowl hosted.",
  canonical: "/super-bowl/stadiums",
});

export const revalidate = 3600;

export default async function SuperBowlStadiumsPage() {
  const stadiums = new Map<string, { count: number; city: string; last: number }>();
  for (const sb of SUPER_BOWLS) {
    const cur = stadiums.get(sb.venue) ?? { count: 0, city: sb.city, last: sb.number };
    cur.count++;
    cur.last = sb.number;
    stadiums.set(sb.venue, cur);
  }
  const rows = [...stadiums.entries()].sort((a, b) => b[1].count - a[1].count);
  const faq = [
    {
      question: "Which stadium has hosted the most Super Bowls?",
      answer: `${rows[0]?.[0] ?? "Louisiana Superdome / Caesars Superdome"} leads with ${rows[0]?.[1].count ?? 8} Super Bowls hosted.`,
    },
    {
      question: "Which stadium will host Super Bowl LXI in 2027?",
      answer: "SoFi Stadium in Inglewood, California will host Super Bowl LXI on February 14, 2027.",
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Super Bowl", href: "/super-bowl" }, { label: "Stadiums" }]} />
      <SeoHubShell title="Super Bowl Stadiums" description="The venues that have hosted the Super Bowl, most recent first.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(([venue, info]) => (
            <Card key={venue}>
              <p className="font-semibold text-brand-text">{venue}</p>
              <p className="mt-1 text-xs text-brand-muted">{info.city} · hosted {info.count}× · last SB {info.last}</p>
            </Card>
          ))}
        </div>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/stadiums" />
      </SeoHubShell>
    </>
  );
}
