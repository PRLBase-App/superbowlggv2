import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo-titles";
import { RelatedNflHubs } from "@/components/related-nfl-hubs";
import { getCurrentSlateWeek } from "@/lib/prediction-data";
import Link from "next/link";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { GamesList } from "@/components/games-list";
import { ExternalMarkets } from "@/components/external-markets";
import { getGames, getSeason } from "@/lib/data";
import { isHistoricalNflSeason, nflSeasonLabel } from "@/lib/season";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ type?: string }> }): Promise<Metadata> {
  const sp = await searchParams;
  const season = await getSeason();
  const label = season ? nflSeasonLabel(season.year) : "NFL";
  const preseason = sp.type === "pre";
  const slate = !preseason ? await getCurrentSlateWeek() : null;
  const current = slate?.seasonType === "REGULAR" ? `Week ${slate.week}` : slate ? "Playoffs" : null;
  const historical = season ? isHistoricalNflSeason(season.year) : false;
  const title = preseason
    ? `${label} Preseason Schedule: Games & TV`
    : historical
      ? `${label} Schedule: Every Game & Score`
      : [`NFL Schedule ${season?.year ?? ""}`.trim(), current ? `: ${current} Sunday Games, Times & TV` : ": Games Today, Sunday Times & TV"];
  const description = historical
    ? `Complete ${season?.year ?? ""} NFL schedule with dates, matchups, kickoff times, TV channels and final scores.`
    : `${preseason ? "Full NFL preseason schedule" : `Full ${label} schedule`} by week${current ? `, starting with ${current}` : ""}: Sunday, Monday & Thursday kickoff times (ET), TV channels, live odds and results.`;
  return buildPageMetadata({
    title,
    description,
    canonical: "/nfl/schedule",
  });
}

export const revalidate = 60;

export default async function NflSchedulePage({ searchParams }: { searchParams: Promise<{ week?: string; type?: string }> }) {
  const sp = await searchParams;
  const season = await getSeason();
  const label = season ? nflSeasonLabel(season.year) : "NFL";
  const historical = season ? isHistoricalNflSeason(season.year) : false;

  const preGames = await getGames({ seasonType: "PRE", limit: 60 });
  const hasPre = preGames.length > 0;
  const preWeeks = [...new Set(preGames.map((game) => game.week))].sort((a, b) => a - b);

  const typeParam = sp.type === "pre" || sp.type === "reg" ? sp.type : null;
  const weekParam = sp.week ? Number(sp.week) : undefined;

  // Preserve legacy /nfl/schedule?week=N semantics: a week with regular-season
  // games is the regular season; otherwise fall back to preseason.
  let type: "pre" | "reg";
  if (typeParam) {
    type = typeParam;
  } else if (weekParam != null) {
    const regularInWeek = await getGames({ week: weekParam, seasonType: "REGULAR", limit: 1 });
    type = regularInWeek.length > 0 ? "reg" : hasPre ? "pre" : "reg";
  } else {
    // Preseason is the default only while preseason games are still ahead; afterwards the regular season.
    type = preGames.some((game) => game.scheduledAt >= new Date()) ? "pre" : "reg";
  }

  const now = new Date();
  const slate = type === "reg" && weekParam == null ? await getCurrentSlateWeek(now) : null;
  const week = weekParam ?? (type === "pre"
    ? preWeeks.find((w) => preGames.some((game) => game.week === w && game.scheduledAt >= now)) ?? preWeeks[0] ?? 1
    : slate?.seasonType === "REGULAR" ? slate.week : slate ? 18 : Math.max(1, season?.currentWeek ?? 1));

  // The whole regular-season schedule is published in advance: offer all 18 weeks.
  const weeks = type === "pre" ? preWeeks : Array.from({ length: 18 }, (_, i) => i + 1);

  const games = await getGames({ week, seasonType: type === "pre" ? "PRE" : "REGULAR", limit: 40 });

  const schedSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: type === "pre" ? `NFL Preseason Week ${week} Schedule` : `NFL Week ${week} Schedule`,
    itemListElement: games.map((g, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: { "@type": "SportsEvent", name: `${g.awayTeam.name} at ${g.homeTeam.name}`, startDate: g.scheduledAt.toISOString() },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schedSchema) }} />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Schedule" }]} />
      <SeoHubShell title={`${label} Schedule`} description={historical ? "Complete season schedule with final scores, kickoff times and broadcast info." : "Every NFL game by week with Sunday, Monday and Thursday kickoff times (ET), TV channels and odds."}>
        <nav className="mb-3 flex flex-wrap gap-2" aria-label="Season part">
          <Link href="/nfl/schedule?type=pre" className={`tab ${type === "pre" ? "tab-active" : ""}`}>Preseason</Link>
          <Link href="/nfl/schedule?type=reg" className={`tab ${type === "reg" ? "tab-active" : ""}`}>Regular Season</Link>
        </nav>
        <nav className="mb-4 flex flex-wrap gap-2" aria-label="Week selection">
          {weeks.map((w) => (
            <Link key={w} href={`/nfl/schedule?type=${type}&week=${w}`} className={`tab ${week === w ? "tab-active" : ""}`}>
              {type === "pre" ? `PS${w}` : `Week ${w}`}
            </Link>
          ))}
        </nav>
        <GamesList games={games} showVenue />
        {season?.year === 2026 ? (
          <p className="mt-4 text-sm text-brand-muted">
            Need to check a team&apos;s scheduled week off? Use the source-linked{" "}
            <Link href="/blog/2026-nfl-bye-week-schedule-team-calendar-guide" className="font-semibold text-brand-primary hover:underline">
              2026 NFL bye week calendar
            </Link>.
          </p>
        ) : null}
        {games.find((game) => game.status === "SCHEDULED" || game.status === "LIVE") ? <ExternalMarkets gameId={games.find((game) => game.status === "SCHEDULED" || game.status === "LIVE")!.id} /> : null}
        <p className="mt-4 text-sm text-brand-muted">Once games finish, finals appear on the <Link href="/nfl/scores" className="font-semibold text-brand-primary hover:underline">NFL scores board</Link> — then compare the result against <Link href="/nfl/predictions" className="font-semibold text-brand-primary hover:underline">community predictions</Link>.</p>
        <RelatedNflHubs context="schedule" excludeHref="/nfl/schedule" />
      </SeoHubShell>
    </>
  );
}
