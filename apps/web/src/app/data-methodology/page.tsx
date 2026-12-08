import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";

export const metadata: Metadata = {
  title: "NFL Data Sources, Methodology & Corrections",
  description: "How Superbowl.gg sources NFL records and statistics, separates seasons, handles missing data and corrects errors.",
  alternates: { canonical: "/data-methodology" },
};

export default function DataMethodology() {
  const schema = { "@context": "https://schema.org", "@type": "TechArticle", headline: "Superbowl.gg NFL data sources and methodology", description: "How Superbowl.gg scopes NFL seasons, handles missing statistics, calculates standings and applies corrections.", url: "https://superbowl.gg/data-methodology", author: { "@type": "Organization", name: "Superbowl.gg" }, publisher: { "@type": "Organization", name: "Superbowl.gg", url: "https://superbowl.gg" }, citation: ["https://github.com/nflverse/nflverse-data", "https://www.nfl.com/standings/tie-breaking-procedures"] };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} /><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Data methodology" }]} /><SeoHubShell title="Data sources and methodology" description="Understand where our NFL data comes from and what each statistic can tell you.">
    <article className="card space-y-6 text-sm leading-7 text-brand-muted">
      <section><h2 className="text-xl font-semibold text-brand-text">Sources and update times</h2><p>Our primary NFL dataset is <a className="underline" href="https://github.com/nflverse/nflverse-data">nflverse</a>. The sports adapter also uses ESPN scoreboard data when available. News headlines link to the original publisher. Provider coverage varies by season and statistic. A sync timestamp records when we retrieved data; it does not prove the source published new data at that time.</p></section>
      <section><h2 className="text-xl font-semibold text-brand-text">Season and game selection</h2><p>NFL seasons are named for the year in which they start. January and February postseason games belong to the preceding season. Regular-season records exclude preseason and playoff games. Player totals use every available completed game in the selected season and phase, including records beyond the first page of a game log. A game-log team describes that game, not necessarily the player&apos;s current employer.</p></section>
      <section><h2 className="text-xl font-semibold text-brand-text">Missing values and coverage</h2><p>A measured zero is shown as 0. A dash means a value is unavailable, unsupported or incomplete. No statistics does not mean no appearances; a missing injury feed does not mean a healthy roster. An aggregate with missing observations is not presented as a complete total. Provider outages can delay updates.</p></section>
      <section><h2 className="text-xl font-semibold text-brand-text">Standings and playoff projections</h2><p>Wins, losses and ties come from completed regular-season games. A tie counts as half a win when calculating winning percentage. Record-table sorting is distinct from official seeding. Playoff projections reserve four places for division winners and label unresolved tiebreakers instead of assigning arbitrary seeds. <a className="underline" href="https://www.nfl.com/standings/tie-breaking-procedures">NFL tiebreaking procedures</a>.</p></section>
      <section><h2 className="text-xl font-semibold text-brand-text">Editorial responsibility and corrections</h2><p>Superbowl.gg is responsible for its calculations and presentation. Original articles identify their author and supporting sources. If you find an error, email <a className="underline" href="mailto:support@superbowl.gg">support@superbowl.gg</a> with the page, season and the source showing the discrepancy. Verified corrections are applied to the shared dataset or calculation so related pages remain consistent.</p></section>
      <section><h2 className="text-xl font-semibold text-brand-text">Commercial independence</h2><p>Paid relationships are disclosed beside offers. Affiliate availability does not change team records, player statistics or the explanation of a result. <Link className="underline" href="/affiliate-disclosure">Affiliate disclosure</Link>.</p></section>
    </article>
  </SeoHubShell></>;
}
