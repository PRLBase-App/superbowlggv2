import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { SUPER_BOWLS, superBowlChampionships } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { faqJsonLd } from "@/lib/answers";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export const metadata: Metadata = buildPageMetadata({
  title: ["Super Bowl Winners by Year & Team", ": Every Champion (1967–2026)"],
  description: "Every Super Bowl winner from 1967 to 2026 with final scores, plus the all-time NFL franchise championship leaderboard led by the Patriots and Steelers.",
  canonical: "/super-bowl/winners",
});

export const revalidate = 3600;

export default async function SuperBowlWinnersPage() {
  const champs = superBowlChampionships();
  const topCount = champs[0]?.count ?? 6;
  const leaders = champs.filter((c) => c.count === topCount).map((c) => c.team);
  const faq = [
    {
      question: "Which NFL team has won the most Super Bowls?",
      answer: `${leaders.join(" and ")} lead the NFL with ${topCount} Super Bowl championships each.`,
    },
    {
      question: "How many NFL teams have won a Super Bowl?",
      answer: `${champs.length} NFL franchises have won at least one Super Bowl championship since Super Bowl I in 1967.`,
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Super Bowl", href: "/super-bowl" }, { label: "Winners" }]} />
      <SeoHubShell title="Super Bowl Winners" description="Every Super Bowl champion from 1967 to today.">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="font-display mb-3 text-xl font-semibold">Champions by year</h2>
            <div className="space-y-1.5">
              {[...SUPER_BOWLS].reverse().map((sb) => (
                <div key={sb.number} className="flex items-center justify-between rounded-lg border border-brand-border bg-brand-surface px-3 py-2 text-sm">
                  <span className="text-brand-muted">SB {sb.number} · {sb.year}</span>
                  <span className="font-semibold text-brand-text">{sb.winner} <span className="scoreboard-num text-brand-muted">{sb.score}</span></span>
                </div>
              ))}
            </div>
          </div>
          <aside>
            <h2 className="font-display mb-3 text-xl font-semibold">Championships by team</h2>
            <div className="space-y-1.5">
              {champs.map((c) => (
                <div key={c.team} className="flex items-center justify-between rounded-lg border border-brand-border bg-brand-surface px-3 py-2 text-sm">
                  <span className="font-medium text-brand-text">{c.team}</span>
                  <span className="badge bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/30">{c.count}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm text-brand-muted">
              See the <Link href="/super-bowl/history" className="text-brand-primary hover:underline">full history</Link> or{" "}
              <Link href="/super-bowl/mvp" className="text-brand-primary hover:underline">MVP list</Link>.
            </p>
          </aside>
        </div>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/winners" />
      </SeoHubShell>
    </>
  );
}
