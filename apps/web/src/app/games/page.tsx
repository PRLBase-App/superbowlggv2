import type { Metadata } from "next";
import Link from "next/link";
import { getGames, getSeason } from "@/lib/data";
import { buildPageMetadata } from "@/lib/seo-titles";
import { EmptyState } from "@/components/ui";
import { GamesList } from "@/components/games-list";
import type { GameStatus } from "@sbgg/db";
import { nflSeasonLabel } from "@/lib/season";
import { getCurrentSlateWeek, getPickBoardGames } from "@/lib/prediction-data";

export async function generateMetadata(): Promise<Metadata> {
  const week = await getCurrentSlateWeek();
  const label = week ? (week.seasonType === "POST" ? "Playoffs" : `Week ${week.week}`) : null;
  return buildPageMetadata({
    title: [`NFL Games This Week${label ? ` (${label})` : ""}`, ": Schedule, Odds & TV", ": Odds & TV"],
    description: "Every NFL game this week: kickoff times (ET), TV channels, live scores, odds, prediction-market win probabilities and free one-tap picks.",
    canonical: "/games",
  });
}

export const revalidate = 60;

export default async function GamesPage({ searchParams }: { searchParams: Promise<{ week?: string; status?: string; type?: string; all?: string }> }) {
  const sp = await searchParams;
  const weekParamRaw = sp.week ? Number(sp.week) : undefined;
  const allowedStatuses: GameStatus[] = ["SCHEDULED", "LIVE", "FINAL", "POSTPONED", "CANCELLED", "SUSPENDED"];
  const status = allowedStatuses.find((candidate) => candidate === sp.status);
  const season = await getSeason();
  const label = season ? nflSeasonLabel(season.year) : "NFL";

  const preGames = await getGames({ seasonType: "PRE", limit: 60 });
  const hasPre = preGames.length > 0;
  const preWeeks = [...new Set(preGames.map((game) => game.week))].sort((a, b) => a - b);

  // Without filters, open on the week people are playing instead of dumping the whole season (~900 KB of HTML).
  const defaultSlate = !sp.week && !sp.status && !sp.type && sp.all !== "1" ? await getCurrentSlateWeek() : null;
  const typeParam = sp.type === "pre" || sp.type === "reg" ? sp.type : defaultSlate?.seasonType === "REGULAR" ? "reg" : null;
  const weekParam = weekParamRaw ?? (defaultSlate?.seasonType === "REGULAR" ? defaultSlate.week : undefined);
  // Preserve legacy /games?week=N semantics: a week with regular-season games
  // is the regular season; otherwise fall back to preseason.
  let type: "pre" | "reg" | null = typeParam;
  if (!type && weekParam != null) {
    const regularInWeek = await getGames({ week: weekParam, seasonType: "REGULAR", limit: 1 });
    type = regularInWeek.length > 0 ? "reg" : hasPre ? "pre" : null;
  }

  const [games, pickBoardGames] = await Promise.all([
    getGames({ week: weekParam, seasonType: type ? (type === "pre" ? "PRE" : "REGULAR") : undefined, status, limit: 100 }),
    getPickBoardGames(new Date(), 24),
  ]);
  const pickOptions = Object.fromEntries(pickBoardGames.map((game) => [game.id, game.options]));

  const regWeeks = Array.from({ length: Math.min(18, Math.max(4, season?.currentWeek ?? 4, type === "reg" ? weekParam ?? 0 : 0)) }, (_, i) => i + 1);

  const tabClass = (active: boolean) => `tab ${active ? "tab-active" : ""}`;

  return (
    <div className="space-y-6">
      <header className="mb-4">
        <h1 className="font-display text-xl font-semibold text-brand-text sm:text-2xl">Games</h1>
        <p className="mt-1 text-sm text-brand-muted">Every game in the {label.toLowerCase()} dataset</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Link href="/games?all=1" className={tabClass(sp.all === "1")}>All</Link>
        <Link href="/games?status=LIVE" className={tabClass(status === "LIVE")}>Live</Link>
        <Link href="/games?status=FINAL" className={tabClass(status === "FINAL")}>Final</Link>
        {hasPre ? (
          <>
            <span className="mx-1 text-xs font-semibold uppercase tracking-wider text-brand-muted/60">Preseason</span>
            {preWeeks.map((w) => (
              <Link key={`ps-${w}`} href={`/games?type=pre&week=${w}`} className={tabClass(type === "pre" && weekParam === w)}>PS{w}</Link>
            ))}
          </>
        ) : null}
        <span className="mx-1 text-xs font-semibold uppercase tracking-wider text-brand-muted/60">Regular</span>
        {regWeeks.map((w) => (
          <Link key={`w-${w}`} href={`/games?type=reg&week=${w}`} className={tabClass(type === "reg" && weekParam === w)}>W{w}</Link>
        ))}
      </div>

      {games.length === 0 ? (
        <EmptyState title="No games here yet" body="Games sync automatically from the sports provider." />
      ) : (
        <GamesList games={games} pickOptions={pickOptions} />
      )}
    </div>
  );
}
