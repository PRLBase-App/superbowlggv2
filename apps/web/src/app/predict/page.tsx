import type { Metadata } from "next";
import Link from "@/components/link";
import { PickBoard } from "@/components/pick-board";
import { PickemSlate } from "@/components/slate";
import { EmptyState } from "@/components/ui";
import { getCurrentSlateWeek, getPickBoardGames, getSlateGames } from "@/lib/prediction-data";
import { getSessionUser } from "@/lib/session";
import { currentNflSeasonYear } from "@/lib/season";
import { marketsFor } from "@/lib/ticker";
import { buildPageMetadata } from "@/lib/seo-titles";

function slateTitle(slate: { seasonType: string; week: number } | null): string {
  if (!slate) return "NFL Pick'em";
  if (slate.seasonType === "POST") return "NFL Playoff Pick'em";
  return `NFL Week ${slate.week} Pick'em`;
}

export async function generateMetadata(): Promise<Metadata> {
  const slate = await getCurrentSlateWeek();
  const year = currentNflSeasonYear();
  return buildPageMetadata({
    title: [`${slateTitle(slate)} (${year})`, ": Free Weekly Picks Contest"],
    description: `Pick the winner of every ${slate?.seasonType === "POST" ? "playoff" : `Week ${slate?.week ?? ""}`} NFL game in one tap. Free to play with live odds, community consensus & weekly rankings.`,
    canonical: "/predict",
  });
}

export const dynamic = "force-dynamic";

export default async function PredictPage({ searchParams }: { searchParams: Promise<{ game?: string; outcome?: string }> }) {
  const [{ game, outcome }, user, slate] = await Promise.all([searchParams, getSessionUser(), getCurrentSlateWeek()]);
  const [games, advanced] = await Promise.all([
    slate ? getSlateGames({ seasonType: slate.seasonType, week: slate.week, userId: user?.id }) : Promise.resolve([]),
    // The full market tree is only loaded when someone opens spreads, totals or props for one game.
    game ? getPickBoardGames(new Date(), 48).then((rows) => rows.filter((row) => row.id === game)) : Promise.resolve([]),
  ]);
  const title = slateTitle(slate);
  const markets = Object.fromEntries(await marketsFor(games.map(({ id }) => id), new Date()));

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-primary">Free to play · {currentNflSeasonYear()} NFL season</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-brand-text">{title}</h1>
        </div>
        <p className="text-sm text-brand-muted">Virtual units only, no cash value. <Link href="/how-it-works" className="font-semibold text-brand-primary hover:underline">How scoring works</Link></p>
      </header>

      {advanced.length ? <PickBoard games={advanced} authenticated={Boolean(user)} initialGameId={game} initialOutcomeId={outcome} /> : null}

      {games.length ? (
        <PickemSlate games={games} authenticated={Boolean(user)} title={`${games.length} games on the slate`} markets={markets} />
      ) : (
        <EmptyState title="The next slate is loading" body="Games appear here as soon as the schedule and fresh odds are available." action={{ href: "/nfl/schedule", label: "Browse the schedule" }} />
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { title: "1. Tap a team", body: "Every game shows the best current moneyline. One tap records your pick with one virtual unit." },
          { title: "2. Picks lock at kickoff", body: "Change nothing after kickoff. Finals from the score feed settle every pick automatically." },
          { title: "3. Climb the leaderboard", body: "Wins, ROI and points update weekly. Minimum sample sizes keep the rankings honest." },
        ].map((step) => <div key={step.title} className="card !p-4"><p className="font-display text-lg font-semibold text-brand-text">{step.title}</p><p className="mt-1 text-sm text-brand-muted">{step.body}</p></div>)}
      </section>
      <p className="text-center text-sm text-brand-muted">See who is winning: <Link href="/leaderboard/weekly" className="font-semibold text-brand-primary hover:underline">weekly leaderboard</Link> · <Link href="/predictions" className="font-semibold text-brand-primary hover:underline">community picks</Link></p>
    </div>
  );
}
