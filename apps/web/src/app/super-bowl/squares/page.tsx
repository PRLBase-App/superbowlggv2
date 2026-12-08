import type { Metadata } from "next";
import Link from "@/components/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { SuperBowlSquaresBoard } from "@/components/super-bowl-squares";
import { faqJsonLd } from "@/lib/answers";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export const metadata: Metadata = buildPageMetadata({
  title: ["Free Super Bowl LXI Squares Generator", " (Printable 10×10)"],
  description: "Create a free, printable 10×10 Super Bowl LXI (2027) Squares grid with random 0–9 number generator, quarter payout calculator & share link — no login.",
  canonical: "/super-bowl/squares",
});

export const revalidate = 86_400;

const FAQ = [
  {
    question: "How do Super Bowl Squares work?",
    answer: "Super Bowl Squares uses a 10×10 grid (100 squares). Guests claim squares before kickoff, then digits 0–9 are randomly assigned across the top (AFC Champion) and down the left side (NFC Champion). At the end of Q1, Halftime, Q3 and the Final Score, the last digit of each team's score determines the winning square.",
  },
  {
    question: "When should you randomize the 0–9 numbers on a Squares board?",
    answer: "Always randomize the 0–9 axis numbers after all 100 squares are claimed so every participant has an equal chance of landing high-probability NFL digits like 0, 3, 4 and 7.",
  },
  {
    question: "What is the standard Super Bowl Squares payout split?",
    answer: "The most popular party split awards 20% of the pool at the end of Q1, 20% at Halftime, 20% at the end of Q3 and 40% for the Final Score (including overtime).",
  },
  {
    question: "Can I print a blank Super Bowl LXI Squares sheet?",
    answer: "Yes. Leave the squares blank and click Print / Save PDF to print a clean, black-and-white 10×10 Super Bowl LXI template for an office pool or watch party.",
  },
];

export default function SuperBowlSquaresPage() {
  const appSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Super Bowl LXI Squares Generator",
    url: "https://superbowl.gg/super-bowl/squares",
    applicationCategory: "GameApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    description: "Free interactive and printable 10x10 Super Bowl LXI Squares grid generator with random 0-9 digit drawer and shareable board links.",
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Super Bowl", href: "/super-bowl" }, { label: "Squares Generator" }]} />
      <SeoHubShell
        title="Free Super Bowl LXI Squares Generator"
        description="Build, randomize, share or print a 10×10 Super Bowl LXI (2027) Squares pool for your party or office — completely free, no account required."
        links={[
          { href: "/super-bowl/prop-bets", label: "Printable Prop Bet Sheet" },
          { href: "/super-bowl/odds", label: "Super Bowl LXI Odds" },
          { href: "/super-bowl/predictions", label: "Predictions" },
          { href: "/nfl/playoffs", label: "Playoff Picture" },
        ]}
      >
        <aside className="no-print flex flex-col gap-3 rounded-2xl border border-emerald-400/40 bg-gradient-to-br from-emerald-400/10 to-transparent p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-brand-text">
              <span className="mr-1.5 rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">Pools</span>
              Run this board online
            </p>
            <p className="mt-1 text-sm text-brand-muted">
              Invite your group by link, let everyone claim their own squares, draw the numbers automatically and see every quarter&apos;s winner live. Free for up to 10 people.
            </p>
          </div>
          <Link href="/pools?type=squares#create-pool" className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-400">
            Start a hosted board
          </Link>
        </aside>
        <SuperBowlSquaresBoard />

        <section className="no-print card space-y-3">
          <h2 className="font-display text-xl font-semibold text-brand-text">How to run a Super Bowl LXI Squares pool</h2>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-6 text-brand-muted">
            <li>Set the two team names (defaults to AFC Champion vs. NFC Champion until Conference Championships finish on Jan 31, 2027).</li>
            <li>Enter a participant&apos;s name and tap squares to assign them, or leave the grid blank and hit <strong className="text-brand-text">Print / Save PDF</strong> for pen-and-paper sign-ups.</li>
            <li>Once squares are filled, click <strong className="text-brand-text">Draw random 0–9 numbers</strong> to shuffle both axes fairly using Fisher-Yates randomization.</li>
            <li>Use <strong className="text-brand-text">Copy shareable link</strong> to send the exact filled board to your group chat — no login or database account required.</li>
          </ol>
          <p className="text-xs text-brand-muted">
            For entertainment and friendly watch parties only. Superbowl.gg does not handle money, hold pools or accept real-money wagers. Also try our{" "}
            <Link href="/super-bowl/prop-bets" className="font-semibold text-brand-primary hover:underline">free Super Bowl LXI Prop Bet Sheet</Link>{" "}
            or <Link href="/predict" className="font-semibold text-brand-primary hover:underline">free weekly NFL Pick&apos;em</Link>.
          </p>
        </section>

        <section className="no-print space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">Super Bowl Squares FAQ</h2>
          {FAQ.map((item) => (
            <details key={item.question} className="card">
              <summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary>
              <p className="mt-2 text-sm text-brand-muted">{item.answer}</p>
            </details>
          ))}
        </section>
        <div className="no-print">
          <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/squares" />
        </div>
      </SeoHubShell>
    </>
  );
}
