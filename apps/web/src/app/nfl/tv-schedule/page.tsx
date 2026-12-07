import type { Metadata } from "next";
import Link from "next/link";
import { Tv } from "lucide-react";
import { Breadcrumbs, SeoHubShell } from "@/components/seo-shell";
import { EmptyState } from "@/components/ui";
import { faqJsonLd } from "@/lib/answers";
import { getCurrentSlateWeek, getSlateGames } from "@/lib/prediction-data";
import { marketsFor } from "@/lib/ticker";
import { americanOdds } from "@/lib/quick-pick";
import { currentNflSeasonYear } from "@/lib/season";
import { buildPageMetadata, easternDay } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { prisma } from "@sbgg/db";

const ET = "America/New_York";

function weekName(slate: { seasonType: string; week: number } | null): string {
  if (!slate) return "This Week";
  return slate.seasonType === "POST" ? "Playoffs" : `Week ${slate.week}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const slate = await getCurrentSlateWeek();
  const name = weekName(slate);
  const count = slate
    ? await prisma.game.count({ where: { season: { year: currentNflSeasonYear() }, seasonType: slate.seasonType as "PRE" | "REGULAR" | "POST", week: slate.week } })
    : 0;
  return buildPageMetadata({
    title: [`NFL Games Today & ${name} TV Schedule (${easternDay()})`, ": Channels"],
    description: `All ${count ? `${count} ` : ""}NFL ${name} games with TV channels (CBS, FOX, NBC, ESPN, Prime Video), Sunday & primetime kickoff times (ET), live odds and free picks.`,
    canonical: "/nfl/tv-schedule",
  });
}

export const revalidate = 300;

export default async function TvSchedulePage() {
  const slate = await getCurrentSlateWeek();
  const name = weekName(slate);
  const games = slate ? await getSlateGames({ seasonType: slate.seasonType, week: slate.week }) : [];
  const [broadcasts, markets] = await Promise.all([
    prisma.game.findMany({ where: { id: { in: games.map(({ id }) => id) } }, select: { id: true, broadcast: true } }),
    marketsFor(games.map(({ id }) => id), new Date()),
  ]);
  const channel = new Map(broadcasts.map((row) => [row.id, row.broadcast]));
  const byDay = new Map<string, typeof games>();
  for (const game of games) {
    const day = new Date(game.scheduledAt).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: ET });
    byDay.set(day, [...(byDay.get(day) ?? []), game]);
  }
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: ET });
  const faq = games.filter((game) => channel.get(game.id)).map((game) => ({
    question: `What channel is the ${game.away.shortName} vs. ${game.home.shortName} game on?`,
    answer: `${game.away.name} at ${game.home.name} airs on ${channel.get(game.id)} on ${new Date(game.scheduledAt).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: ET })} at ${time(game.scheduledAt)} ET.`,
  }));
  const answer = games.length
    ? `NFL ${name} has ${games.length} games. ${[...byDay.entries()].map(([day, rows]) => `${day}: ${rows.map((game) => `${game.away.abbreviation} at ${game.home.abbreviation}${channel.get(game.id) ? ` (${channel.get(game.id)}, ${time(game.scheduledAt)} ET)` : ""}`).join(", ")}`).join(". ")}.`
    : null;
  const tvSchema = games.length ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `NFL ${name} TV Schedule`,
    itemListElement: games.map((game, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "SportsEvent",
        name: `${game.away.name} at ${game.home.name}`,
        url: `https://superbowl.gg/games/${game.id}`,
        startDate: game.scheduledAt,
      },
    })),
  } : null;

  return (
    <>
      {tvSchema ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(tvSchema).replace(/</g, "\\u003c") }} /> : null}
      {faq.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} /> : null}
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "TV schedule" }]} />
      <SeoHubShell title={`NFL TV schedule · ${name}`} description="What channel every game is on, kickoff times in Eastern Time and the current odds." links={[{ href: "/nfl/schedule", label: "Full season schedule" }, { href: "/nfl/scores", label: "Live scores" }, { href: "/predict", label: "Free Pick'em" }]}>
        {answer ? <p className="card mb-6 text-[15px] leading-7 text-brand-text" data-answer>{answer}</p> : null}
        {!games.length ? <EmptyState title="The next TV schedule is loading" body="Games and channels appear as soon as the schedule is published." /> : null}
        <div className="space-y-6">
          {[...byDay.entries()].map(([day, rows]) => (
            <section key={day}>
              <h2 className="mb-3 font-display text-xl font-semibold text-brand-text">{day}</h2>
              <div className="overflow-hidden rounded-xl border border-brand-border">
                {rows.map((game) => {
                  const market = markets.get(game.id);
                  return (
                    <Link key={game.id} href={`/games/${game.id}`} className="grid grid-cols-[1fr_auto] items-center gap-3 border-b border-brand-border bg-brand-surface px-4 py-3 last:border-b-0 hover:bg-brand-surface2 sm:grid-cols-[110px_1fr_160px_150px]">
                      <span className="text-sm font-semibold text-brand-muted">{time(game.scheduledAt)} ET</span>
                      <span className="min-w-0 truncate text-sm font-semibold text-brand-text">{game.away.name} <span className="font-normal text-brand-muted">at</span> {game.home.name}</span>
                      <span className="flex items-center gap-1.5 text-sm font-bold text-brand-text"><Tv className="h-4 w-4 text-brand-primary" />{channel.get(game.id) ?? "TBA"}</span>
                      <span className="hidden text-right text-xs text-brand-muted sm:block">{game.quick.away && game.quick.home ? `${game.away.abbreviation} ${americanOdds(game.quick.away.price)} · ${game.home.abbreviation} ${americanOdds(game.quick.home.price)}` : market ? `${market.team} ${market.cents}¢` : "Odds pending"}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        {faq.length ? (
          <section className="mt-8 space-y-2">
            <h2 className="font-display text-xl font-semibold text-brand-text">What channel is the game on?</h2>
            {faq.map((item) => <details key={item.question} className="card"><summary className="cursor-pointer font-semibold text-brand-text">{item.question}</summary><p className="mt-2 text-sm text-brand-muted">{item.answer}</p></details>)}
          </section>
        ) : null}
        <p className="mt-6 text-xs text-brand-muted">Broadcast listings come from ESPN&apos;s public schedule feed and can change; local and out-of-market coverage varies.</p>
        <RelatedNflHubs context="tv-schedule" excludeHref="/nfl/tv-schedule" />
      </SeoHubShell>
    </>
  );
}
