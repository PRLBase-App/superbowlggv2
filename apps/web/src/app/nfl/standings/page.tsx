import type { Metadata } from "next";
import { SeoHubShell, Breadcrumbs } from "@/components/seo-shell";
import { EmptyState } from "@/components/ui";
import { StandingsTable } from "@/components/standings-table";
import { getSeason, getStandings } from "@/lib/data";
import { isHistoricalNflSeason, nflSeasonLabel } from "@/lib/season";
import { sortStandings } from "@/lib/standings";

export async function generateMetadata(): Promise<Metadata> {
  const season = await getSeason();
  const label = season ? nflSeasonLabel(season.year) : "NFL";
  return {
    title: `${label} Standings — AFC & NFC`,
    description: season && isHistoricalNflSeason(season.year)
      ? `Final ${season.year} NFL standings from the configured sports provider.`
      : `${label} standings: wins, losses, points for and against.`,
  };
}

export const revalidate = 300;

export default async function NflStandingsPage() {
  const [standings, season] = await Promise.all([getStandings(), getSeason()]);
  const label = season ? nflSeasonLabel(season.year) : "NFL";
  const historical = season ? isHistoricalNflSeason(season.year) : false;

  const byConference: Record<"AFC" | "NFC", typeof standings> = { AFC: [], NFC: [] };
  for (const s of standings) {
    const conf = s.team.conference === "NFC" ? "NFC" : "AFC";
    byConference[conf].push(s);
  }

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "NFL", href: "/nfl" }, { label: "Standings" }]} />
      <SeoHubShell title={`${label} Standings`} description={historical ? "Final conference and division standings from the archived provider season." : "Conference and division standings from genuine game results."}>
        {standings.length === 0 ? (
          <EmptyState title="Standings update once games finish" />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {(["AFC", "NFC"] as const).map((conf) => {
              const confRows = sortStandings(byConference[conf]);
              if (!confRows.length) return null;
              return (
                <div key={conf} className="rounded-xl border border-brand-border">
                  <h2 className="bg-brand-surface px-4 py-2.5 font-display text-sm font-semibold text-brand-text">
                    {conf}
                  </h2>
                  <StandingsTable standings={confRows} mode="conference" showPlayoffLine showDivision />
                </div>
              );
            })}
          </div>
        )}
      </SeoHubShell>
    </>
  );
}
