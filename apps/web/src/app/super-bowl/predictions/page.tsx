import type { Metadata } from "next";
import Link from "@/components/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { Card, EmptyState } from "@/components/ui";
import { SuperBowlFavorites } from "@/components/futures-markets";
import { getPredictionFeed } from "@/lib/data";
import { SUPER_BOWLS } from "@/lib/super-bowl-data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { prisma } from "@sbgg/db";

export const metadata: Metadata = buildPageMetadata({
  title: ["Super Bowl LXI Predictions (2027)", ": Contenders & Picks"],
  description: "Super Bowl LXI market favorites, AFC & NFC playoff contenders and community picks on the road to SoFi Stadium on February 14, 2027.",
  canonical: "/super-bowl/predictions",
});

export const revalidate = 30;

export default async function SuperBowlPredictionsPage() {
  const latest = SUPER_BOWLS[SUPER_BOWLS.length - 1]!;
  const superBowlGame = await prisma.game.findFirst({
    where: {
      stage: { contains: "super bowl", mode: "insensitive" },
      scheduledAt: { gte: new Date(`${latest.year}-01-01T00:00:00Z`), lt: new Date(`${latest.year + 1}-01-01T00:00:00Z`) },
    },
    include: { homeTeam: true, awayTeam: true },
  });
  const preds = superBowlGame ? await getPredictionFeed({ filter: "trending", gameId: superBowlGame.id, limit: 12 }) : [];

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Super Bowl", href: "/super-bowl" }, { label: "Predictions" }]} />
      <SeoHubShell
        title="Super Bowl LXI Predictions"
        description={`Super Bowl ${latest.number} (${latest.year}) market contenders and community picks from Superbowl.gg.`}
        links={[
          { href: "/super-bowl/odds", label: "Super Bowl odds" },
          { href: "/nfl/playoffs", label: "Playoff picture" },
          { href: "/super-bowl/squares", label: "Squares generator" },
          { href: "/super-bowl/prop-bets", label: "Prop bet sheet" },
        ]}
      >
        <SuperBowlFavorites limit={8} />
        <Card className="yardlines">
          <h2 className="font-display text-xl font-semibold text-brand-text">Super Bowl {latest.number} — {latest.year}</h2>
          <p className="mt-2 text-sm text-brand-muted">
            {superBowlGame
              ? `${superBowlGame.awayTeam.name} vs ${superBowlGame.homeTeam.name} at ${latest.venue}.`
              : "The matchup is decided in the playoffs. Until then, build your record on regular-season games."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={superBowlGame ? `/games/${superBowlGame.id}` : "/predict"} className="btn-primary">{superBowlGame ? "Open Super Bowl game" : "Play free weekly Pick'em"}</Link>
            <Link href="/leaderboard" className="btn-secondary">Top predictors</Link>
          </div>
        </Card>
        <p className="text-sm text-brand-muted">Track the contenders in the <Link href="/nfl/power-rankings" className="font-semibold text-brand-primary hover:underline">NFL power rankings</Link>, see the <Link href="/nfl/playoffs" className="font-semibold text-brand-primary hover:underline">playoff picture</Link> and sharpen weekly form on <Link href="/nfl/predictions" className="font-semibold text-brand-primary hover:underline">NFL predictions</Link> before the matchup is set.</p>
        {preds.length ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {preds.map((p) => (
              <Link key={p.id} href={`/predictions/${p.id}`} className="card card-hover">
                <p className="text-sm font-medium text-brand-text">@{p.user.profile?.username ?? "predictor"}</p>
                <p className="mt-1 text-sm text-brand-muted">{p.game.awayTeam.abbreviation} @ {p.game.homeTeam.abbreviation}</p>
                <p className="mt-2 text-sm font-semibold text-brand-text">{p.selection === "home" ? p.game.homeTeam.abbreviation : p.selection === "away" ? p.game.awayTeam.abbreviation : p.selection} · {p.oddsAtCreation ?? "Community line"}</p>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState title="No Super Bowl game picks yet" body="Community Super Bowl matchup picks open as soon as the AFC and NFC Champions are set. Play weekly NFL Pick'em in the meantime." action={{ href: "/predict", label: "Open the pick board" }} />
        )}
        <RelatedNflHubs context="super-bowl" excludeHref="/super-bowl/predictions" />
      </SeoHubShell>
    </>
  );
}
