import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { SUPER_BOWLS } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { faqJsonLd } from "@/lib/answers";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export const metadata: Metadata = buildPageMetadata({
  title: ["Super Bowl History: Every Game, Score", " & MVP Since 1967"],
  description: "Complete Super Bowl history from Super Bowl I (1967) to Super Bowl LX (2026) and LXI (2027): every winner, final score, losing team, MVP & host stadium.",
  canonical: "/super-bowl/history",
});

const HISTORY_FAQ = [
  {
    question: "When was the first Super Bowl played?",
    answer: "Super Bowl I was played on January 15, 1967 at the Los Angeles Memorial Coliseum, where the Green Bay Packers defeated the Kansas City Chiefs 35–10.",
  },
  {
    question: "Who won the most recent Super Bowl?",
    answer: "Super Bowl LX (2026) is the most recently completed championship, with Super Bowl LXI scheduled for February 14, 2027 at SoFi Stadium in Inglewood, CA.",
  },
];

export const revalidate = 3600;

export default async function SuperBowlHistoryPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(HISTORY_FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Super Bowl", href: "/super-bowl" }, { label: "History" }]} />
      <SeoHubShell title="Super Bowl History" description="Every Super Bowl from I (1967) to the present: winners, scores, MVPs and venues.">
        <p className="mb-4 text-sm text-brand-muted">Browse the <Link href="/super-bowl/winners" className="font-semibold text-brand-primary hover:underline">complete winners list</Link>, explore <Link href="/super-bowl/records" className="font-semibold text-brand-primary hover:underline">championship records</Link>, or check the <Link href="/super-bowl/schedule" className="font-semibold text-brand-primary hover:underline">next Super Bowl schedule</Link>.</p>
        <div className="overflow-x-auto rounded-xl border border-brand-border">
          <table className="w-full min-w-[620px] text-sm">
            <thead className="bg-brand-surface">
              <tr>
                <th className="table-head px-4 py-2.5">SB</th>
                <th className="table-head px-4 py-2.5">Year</th>
                <th className="table-head px-4 py-2.5">Winner</th>
                <th className="table-head px-4 py-2.5">Score</th>
                <th className="table-head px-4 py-2.5">Loser</th>
                <th className="table-head hidden px-4 py-2.5 lg:table-cell">MVP</th>
                <th className="table-head hidden px-4 py-2.5 xl:table-cell">Venue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {[...SUPER_BOWLS].reverse().map((sb) => (
                <tr key={sb.number} className="hover:bg-brand-surface">
                  <td className="px-4 py-2 font-display font-bold text-brand-primary">{sb.number}</td>
                  <td className="px-4 py-2 text-brand-muted">{sb.year}</td>
                  <td className="px-4 py-2 font-semibold text-brand-text">{sb.winner}</td>
                  <td className="scoreboard-num px-4 py-2 text-brand-text">{sb.score}</td>
                  <td className="px-4 py-2 text-brand-muted">{sb.loser}</td>
                  <td className="hidden px-4 py-2 text-brand-muted lg:table-cell">{sb.mvp}</td>
                  <td className="hidden px-4 py-2 text-brand-muted xl:table-cell">{sb.venue}, {sb.city}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/history" />
      </SeoHubShell>
    </>
  );
}
