import type { Metadata } from "next";
import Link from "@/components/link";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { SuperBowlPropSheet } from "@/components/super-bowl-prop-sheet";
import { faqJsonLd } from "@/lib/answers";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export const metadata: Metadata = buildPageMetadata({
  title: ["Free Printable Super Bowl LXI Prop Bet Sheet", " (2027)"],
  description: "Play or print a free 20-question Super Bowl LXI (2027) prop bet sheet with coin toss, anthem, halftime, Gatorade & MVP props plus live host scoring.",
  canonical: "/super-bowl/prop-bets",
});

export const revalidate = 86_400;

const FAQ = [
  {
    question: "How do you play a Super Bowl Prop Bet Sheet at a watch party?",
    answer: "Print one blank sheet per guest (or let everyone pick on their phone) before kickoff of Super Bowl LXI. Each question awards 1 to 3 points based on difficulty. Switch to Host Answer Key mode during the game to grade answers automatically.",
  },
  {
    question: "What props are included on the Super Bowl LXI sheet?",
    answer: "The sheet includes 20 crowd-favorite props across Pre-Game (coin toss, national anthem length), Game Action (first score, overtime, 2-point conversion, longest TD), Halftime & Broadcast (halftime leader, guest performer, first ad category) and Post-Game (Gatorade bath color, MVP position, champion). You can also add unlimited custom party props.",
  },
  {
    question: "Can I print blank Super Bowl prop sheets for free?",
    answer: "Yes. Leave the name and answers empty and click Print / PDF to print clean, ink-friendly sheets for every guest at your Super Bowl LXI watch party.",
  },
];

export default function SuperBowlPropBetsPage() {
  const appSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Super Bowl LXI Prop Bet Sheet",
    url: "https://superbowl.gg/super-bowl/prop-bets",
    applicationCategory: "GameApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    description: "Free interactive and printable 20-question Super Bowl LXI party prop bet sheet with host scoring mode and custom props.",
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Super Bowl", href: "/super-bowl" }, { label: "Prop Bet Sheet" }]} />
      <SeoHubShell
        title="Free Super Bowl LXI Prop Bet Sheet"
        description="20 classic Super Bowl LXI watch-party prop questions you can print blank, play on your phone or grade live as host — plus custom party props."
        links={[
          { href: "/super-bowl/squares", label: "Free Squares Generator" },
          { href: "/super-bowl/odds", label: "Super Bowl LXI Odds" },
          { href: "/super-bowl/mvp", label: "Past Super Bowl MVPs" },
          { href: "/nfl/odds-calculator", label: "Odds Calculator" },
        ]}
      >
        <SuperBowlPropSheet />

        <p className="no-print text-xs text-brand-muted">
          This printable prop sheet is for free entertainment and watch-party games only — Superbowl.gg does not accept real-money wagers. Want live market numbers too? Check{" "}
          <Link href="/super-bowl/odds" className="font-semibold text-brand-primary hover:underline">Super Bowl LXI odds</Link>,{" "}
          <Link href="/super-bowl/squares" className="font-semibold text-brand-primary hover:underline">Super Bowl Squares</Link>{" "}
          or our <Link href="/nfl/odds-calculator" className="font-semibold text-brand-primary hover:underline">NFL odds converter</Link>.
        </p>

        <section className="no-print space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">Super Bowl Prop Sheet FAQ</h2>
          {FAQ.map((item) => (
            <details key={item.question} className="card">
              <summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary>
              <p className="mt-2 text-sm text-brand-muted">{item.answer}</p>
            </details>
          ))}
        </section>
        <div className="no-print">
          <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/prop-bets" />
        </div>
      </SeoHubShell>
    </>
  );
}
