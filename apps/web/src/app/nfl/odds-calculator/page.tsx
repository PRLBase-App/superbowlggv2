import type { Metadata } from "next";
import Link from "@/components/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { NflOddsCalculator } from "@/components/odds-calculator";
import { faqJsonLd } from "@/lib/answers";
import { formatAmerican, fromCents } from "@/lib/odds-math";
import { buildPageMetadata } from "@/lib/seo-titles";

export const metadata: Metadata = buildPageMetadata({
  title: ["NFL Odds Calculator: Implied Probability", ", Vig & Converter"],
  description: "Convert American NFL odds (-110, +150), Decimal, Fractional & Polymarket cent prices instantly. Calculate payouts and remove sportsbook vig.",
  canonical: "/nfl/odds-calculator",
});

export const revalidate = 86_400;

const REFERENCE_CENTS = [10, 20, 25, 33.3, 40, 50, 52.4, 60, 66.7, 75, 80, 90];

const FAQ = [
  {
    question: "How do you convert Polymarket cents to American NFL odds?",
    answer: "A prediction-market price in cents equals its implied probability percentage. For favorites (above 50¢), American odds = -(price / (100 - price)) × 100. For underdogs (below 50¢), American odds = ((100 - price) / price) × 100. For example, 60¢ equals -150 and 40¢ equals +150.",
  },
  {
    question: "How does a No-Vig (Fair Odds) calculator work?",
    answer: "Sportsbooks price both sides of a standard NFL spread at -110 (52.4% implied each, summing to 104.8%). Removing the vig divides each side's implied probability by the total overround (104.8%) to reveal the true 50% / 50% (+100) fair probability and the sportsbook's 4.55% hold.",
  },
  {
    question: "Why compare prediction markets against sportsbook NFL odds?",
    answer: "Peer-to-peer prediction markets often have tighter spreads than traditional sportsbooks on moneylines and Super Bowl futures. Comparing implied probabilities side by side shows whether a team is priced more cheaply on an exchange or at a sportsbook.",
  },
];

export default function NflOddsCalculatorPage() {
  const appSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "NFL Odds & Prediction Market Calculator",
    url: "https://superbowl.gg/nfl/odds-calculator",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    description: "Convert American, Decimal, Fractional NFL odds and prediction market cents, calculate payouts, remove vig and compare sportsbook vs prediction-market prices.",
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Odds", href: "/nfl/odds" }, { label: "Calculator" }]} />
      <SeoHubShell
        title="NFL Odds & Prediction Market Calculator"
        description="Convert American, Decimal and Fractional NFL odds to Polymarket share cents and implied probability, remove sportsbook vig and check price edges."
        links={[
          { href: "/nfl/odds", label: "Live NFL Odds Board" },
          { href: "/super-bowl/odds", label: "Super Bowl LXI Odds" },
          { href: "/predict", label: "Free NFL Pick'em" },
          { href: "/super-bowl/squares", label: "Super Bowl Squares" },
        ]}
      >
        <NflOddsCalculator />

        <section className="card space-y-3" aria-labelledby="ref-table-heading">
          <h2 id="ref-table-heading" className="font-display text-xl font-semibold text-brand-text">
            Quick reference: Prediction market cents to American &amp; Decimal odds
          </h2>
          <div tabIndex={0} role="region" aria-labelledby="ref-table-heading" className="max-w-full overflow-x-auto rounded-xl border border-brand-border">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-brand-surface2">
                <tr>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Market price (¢)</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Implied prob.</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">American odds</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-left">Decimal odds</th>
                  <th scope="col" className="table-head px-4 py-2.5 text-right">Return on $100</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {REFERENCE_CENTS.map((cents) => {
                  const row = fromCents(cents);
                  if (!row) return null;
                  return (
                    <tr key={cents} className="hover:bg-brand-surface2">
                      <th scope="row" className="scoreboard-num px-4 py-2 text-left font-semibold text-brand-primary">{cents}¢</th>
                      <td className="scoreboard-num px-4 py-2 text-brand-text">{(row.impliedProbability * 100).toFixed(1)}%</td>
                      <td className="scoreboard-num px-4 py-2 text-brand-text">{formatAmerican(row.american)}</td>
                      <td className="scoreboard-num px-4 py-2 text-brand-muted">{row.decimal.toFixed(2)}</td>
                      <td className="scoreboard-num px-4 py-2 text-right text-brand-text">${(100 * row.decimal).toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-brand-muted">
            Compare live weekly lines on our <Link href="/nfl/odds" className="font-semibold text-brand-primary hover:underline">NFL Odds &amp; Markets board</Link> or read our <Link href="/responsible-gaming" className="underline">responsible gaming policy</Link>. Superbowl.gg never accepts real-money wagers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">NFL Odds Calculator FAQ</h2>
          {FAQ.map((item) => (
            <details key={item.question} className="card">
              <summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary>
              <p className="mt-2 text-sm text-brand-muted">{item.answer}</p>
            </details>
          ))}
        </section>
      </SeoHubShell>
    </>
  );
}
