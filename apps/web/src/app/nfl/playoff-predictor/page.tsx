import type { Metadata } from "next";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { PlayoffPredictor } from "@/components/playoff-predictor";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { faqJsonLd } from "@/lib/answers";
import { getSeasonSchedule } from "@/lib/playoff-odds";
import { buildPageMetadata } from "@/lib/seo-titles";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const schedule = await getSeasonSchedule();
  const year = schedule?.season ?? new Date().getFullYear();
  const left = schedule?.remaining.length ?? 0;
  return buildPageMetadata({
    title: [`NFL Playoff Predictor ${year}: Pick Every Game`, " & See the Seeds"],
    description: `Free ${year} NFL playoff machine: pick the ${left ? `${left} remaining` : "remaining"} games and see AFC & NFC seeds 1–7 instantly with official tiebreakers. No sign-up, saved on your device.`,
    canonical: "/nfl/playoff-predictor",
  });
}

const FAQ = [
  { question: "How does the NFL playoff predictor work?", answer: "Pick a winner for any remaining regular-season game. The seeds update instantly using the NFL tiebreakers: head-to-head, division record, common games, conference record, strength of victory and strength of schedule. Games you don't pick go to the model favorite." },
  { question: "Does it handle NFL tiebreakers?", answer: "Yes, through strength of schedule. If teams are still tied after that, the official next steps are net points and a coin toss, which no one can know in advance, so the predictor shows the tie." },
  { question: "Are my picks saved?", answer: "Your picks are saved in this browser, so you can come back after each game day. Nothing is sent to our servers." },
];

export default async function PlayoffPredictorPage() {
  const schedule = await getSeasonSchedule();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: "NFL Playoff Predictor", applicationCategory: "SportsApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, url: "https://superbowl.gg/nfl/playoff-predictor" }) }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Playoffs", href: "/nfl/playoffs" }, { label: "Playoff predictor" }]} />
      <SeoHubShell
        title="NFL playoff predictor"
        description="Pick the rest of the season and watch the AFC and NFC seeds change. Official tiebreakers, free, no sign-up."
        links={[
          { href: "/nfl/playoffs", label: "Playoff odds" },
          { href: "/nfl/playoffs/eliminated", label: "Clinched & eliminated" },
          { href: "/nfl/draft-order", label: "Draft order" },
          { href: "/predict", label: "Free weekly pick'em" },
        ]}
      >
        {schedule ? <PlayoffPredictor schedule={schedule} /> : <p className="card text-sm text-brand-muted">The schedule is loading. Please try again shortly.</p>}
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">Playoff predictor FAQ</h2>
          {FAQ.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="playoffs" excludeHref="/nfl/playoff-predictor" />
      </SeoHubShell>
    </>
  );
}
