import type { Metadata } from "next";
import { faqJsonLd } from "@/lib/answers";
import { SuperBowlFavorites } from "@/components/futures-markets";
import { RegionPartnerOffers } from "@/components/trade-actions";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card } from "@/components/ui";
import { SUPER_BOWLS, superBowlChampionships } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";

export const metadata: Metadata = buildPageMetadata({
  title: ["Super Bowl LXI (2027): Date, Odds", ", Stadium & History"],
  description: "Super Bowl LXI is Feb 14, 2027 at SoFi Stadium in Inglewood, CA. Live 2027 championship odds, playoff contenders, free Squares & full history since 1967.",
  canonical: "/super-bowl",
});

export const revalidate = 3600;

export default async function SuperBowlHubPage() {
  const latest = SUPER_BOWLS[SUPER_BOWLS.length - 1]!;
  const champs = superBowlChampionships();

  const previous = SUPER_BOWLS[SUPER_BOWLS.length - 2]!;
  const roman = (value: number) => [[50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]].reduce((acc, [n, r]) => { while (value >= (n as number)) { acc += r; value -= n as number; } return acc; }, "");
  const name = `Super Bowl ${roman(latest.number)}`;
  const date = latest.scheduledDate ? new Date(`${latest.scheduledDate}T12:00:00Z`) : null;
  const dateText = date ? date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : null;
  const leader = champs[0];
  const tied = leader ? champs.filter((c) => c.count === leader.count).map((c) => c.team) : [];
  const answer = `${name} ${dateText ? `is scheduled for ${dateText},` : "will be played"} at ${latest.venue} in ${latest.city}. The matchup is decided by the AFC and NFC Championship Games. ${previous.winner !== "TBD" ? `The most recent champion is the ${previous.winner}, who beat the ${previous.loser} ${previous.score} in Super Bowl ${roman(previous.number)}.` : ""}`;
  const faq = [
    ...(dateText ? [{ question: `When is ${name}?`, answer: `${name} is scheduled for ${dateText}.` }] : []),
    { question: `Where is ${name} being played?`, answer: `${name} will be played at ${latest.venue} in ${latest.city}.` },
    ...(previous.winner !== "TBD" ? [{ question: "Who won the last Super Bowl?", answer: `The ${previous.winner} won Super Bowl ${roman(previous.number)} (${previous.year}), beating the ${previous.loser} ${previous.score}. ${previous.mvp} was named MVP.` }] : []),
    ...(leader ? [{ question: "Which team has won the most Super Bowls?", answer: `${tied.join(" and ")} ${tied.length > 1 ? "share" : "holds"} the record with ${leader.count} Super Bowl titles.` }] : []),
  ];
  const hubSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Super Bowl Hub",
    about: {
      "@type": "SportsEvent",
      name,
      ...(latest.scheduledDate ? { startDate: latest.scheduledDate } : {}),
      eventStatus: "https://schema.org/EventScheduled",
      sport: "American football",
      location: { "@type": "StadiumOrArena", name: latest.venue, address: latest.city },
      organizer: { "@type": "SportsOrganization", name: "National Football League" },
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(hubSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)) }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Super Bowl" }]} />
      <SeoHubShell
        title="Super Bowl"
        description="Everything Super Bowl: the 2027 matchup, odds and predictions, plus the complete history of winners, MVPs, records, locations and stadiums."
        links={[
          { href: "/super-bowl/predictions", label: "Predictions" },
          { href: "/super-bowl/odds", label: "Odds" },
          { href: "/super-bowl/squares", label: "Squares Generator" },
          { href: "/super-bowl/prop-bets", label: "Prop Bet Sheet" },
          { href: "/super-bowl/schedule", label: "Schedule" },
          { href: "/super-bowl/history", label: "History" },
          { href: "/super-bowl/winners", label: "Winners" },
          { href: "/super-bowl/mvp", label: "MVP" },
          { href: "/super-bowl/records", label: "Records" },
          { href: "/super-bowl/locations", label: "Locations" },
          { href: "/super-bowl/stadiums", label: "Stadiums" },
        ]}
      >
        <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{answer} <Link href="/predict" className="font-semibold text-brand-primary hover:underline">Play free NFL Pick&apos;em on the road to {name}</Link>.</p>
        <SuperBowlFavorites />
        <RegionPartnerOffers placement="super_bowl_hub" heading="Super Bowl LXI partners available in your region" max={4} />
        <section className="grid gap-4 md:grid-cols-3" aria-label="Free Super Bowl LXI tools">
          <Link href="/super-bowl/squares" className="card card-hover block">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-primary">Free Party Tool</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-brand-text">Super Bowl LXI Squares Generator</h2>
            <p className="mt-1 text-sm text-brand-muted">Interactive 10×10 grid, random 0–9 number drawer, shareable link and print-ready PDF template.</p>
          </Link>
          <Link href="/super-bowl/prop-bets" className="card card-hover block">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-primary">Printable Sheet</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-brand-text">Super Bowl LXI Prop Bet Sheet</h2>
            <p className="mt-1 text-sm text-brand-muted">20 classic watch-party prop questions with live host answer-key grading and custom props.</p>
          </Link>
          <Link href="/nfl/odds-calculator" className="card card-hover block">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-primary">Odds Utility</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-brand-text">NFL Odds &amp; Market Calculator</h2>
            <p className="mt-1 text-sm text-brand-muted">Convert American odds to Polymarket cents, remove sportsbook vig and compare implied edge.</p>
          </Link>
        </section>
        <section className="card yardlines relative overflow-hidden">
          <Badge_tone />
          <h2 className="font-display text-2xl font-semibold text-brand-text">{name} — {latest.year}</h2>
          <p className="mt-2 text-brand-muted">
            {latest.winner === "TBD" ? "The matchup will be decided in the playoffs." : `${latest.winner} vs ${latest.loser}`} · {latest.venue}, {latest.city}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/super-bowl/predictions" className="btn-primary">Super Bowl Predictions</Link>
            <Link href="/super-bowl/odds" className="btn-secondary">Super Bowl Odds</Link>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section>
            <h2 className="font-display mb-3 text-xl font-semibold">Recent Super Bowls</h2>
            <div className="space-y-2">
              {SUPER_BOWLS.slice(-6, -1).reverse().map((sb) => (
                <Card key={sb.number} className="flex items-center justify-between !p-3 text-sm">
                  <div>
                    <p className="font-semibold text-brand-text">SB {sb.number} ({sb.year})</p>
                    <p className="text-xs text-brand-muted">{sb.winner} def. {sb.loser} {sb.score}</p>
                  </div>
                  <span className="text-xs text-brand-muted">{sb.mvp}</span>
                </Card>
              ))}
            </div>
          </section>
          <section>
            <h2 className="font-display mb-3 text-xl font-semibold">Most championships</h2>
            <div className="space-y-2">
              {champs.slice(0, 10).map((c, i) => (
                <Card key={c.team} className="flex items-center justify-between !p-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="font-display w-6 font-bold text-brand-muted">{i + 1}</span>
                    <span className="font-medium text-brand-text">{c.team}</span>
                  </div>
                  <span className="badge bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/30">{c.count}×</span>
                </Card>
              ))}
            </div>
          </section>
        </div>
        <section className="mt-8 space-y-2">
          <h2 className="font-display text-xl font-semibold text-brand-text">{name} FAQ</h2>
          {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
        </section>
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl" />
      </SeoHubShell>
    </>
  );
}

function Badge_tone() {
  return <span className="badge mb-3 bg-brand-primary/15 text-brand-primary ring-1 ring-brand-primary/30">Super Bowl {SUPER_BOWLS[SUPER_BOWLS.length - 1]!.year}</span>;
}
