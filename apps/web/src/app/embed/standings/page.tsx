import type { Metadata } from "next";
import Image from "next/image";
import { prisma } from "@sbgg/db";
import { EmbedFrame } from "@/components/embed-shell";
import { getEmbedLicense } from "@/lib/widget-license";
import { getSeason, getStandings } from "@/lib/data";
import { parseEmbedConference, parseEmbedLimit, parseEmbedTheme } from "@/lib/embed";
import { pct, sortStandings } from "@/lib/standings";

export const metadata: Metadata = {
  title: "NFL Standings Widget",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

function futuresCutoff(): Date {
  return new Date(Date.now() - 48 * 3_600_000);
}

export default async function EmbedStandingsPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; key?: string; conf?: string; limit?: string }>;
}) {
  const sp = await searchParams;
  const license = await getEmbedLicense(sp.key);
  const theme = parseEmbedTheme(sp.theme);
  const conf = parseEmbedConference(sp.conf);
  const limit = parseEmbedLimit(sp.limit, 8, 4, 16);

  const [standings, season, playoffMarkets] = await Promise.all([
    getStandings(),
    getSeason(),
    prisma.futuresMarket.findMany({
      where: {
        kind: "POSTSEASON",
        active: true,
        teamId: { not: null },
        observedAt: { gt: futuresCutoff() },
      },
      select: { teamId: true, yesPrice: true },
    }),
  ]);

  const playoffPct = new Map(
    playoffMarkets.filter((row) => row.teamId).map((row) => [row.teamId!, Math.round(row.yesPrice * 100)]),
  );

  const filtered = sortStandings(
    conf === "ALL" ? standings : standings.filter((row) => row.team.conference === conf),
  ).slice(0, limit);

  return (
    <EmbedFrame
      license={license}
      theme={theme}
      title={`${season?.year ?? ""} NFL ${conf === "ALL" ? "Standings" : `${conf} Standings`}`.trim()}
      badge="Standings"
      href="/nfl/standings"
      ctaLabel="Full Standings & Playoff Odds"
    >
      {filtered.length === 0 ? (
        <p className="py-6 text-center text-xs text-brand-muted">Standings update automatically after completed games.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-brand-border text-left text-[10px] font-bold uppercase tracking-wider text-brand-muted">
                <th className="py-1.5 pr-2">#</th>
                <th className="py-1.5 pr-2">Team</th>
                <th className="py-1.5 pr-2 text-right">W-L</th>
                <th className="py-1.5 pr-2 text-right">PCT</th>
                <th className="hidden py-1.5 pr-2 text-right sm:table-cell">STRK</th>
                <th className="py-1.5 text-right">Playoffs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {filtered.map((row, idx) => {
                const winPct = pct(row.wins, row.losses, row.ties).toFixed(3).replace(/^0/, "");
                const odds = playoffPct.get(row.teamId);
                return (
                  <tr key={row.id} className="hover:bg-brand-surface2/60">
                    <td className="scoreboard-num py-2 pr-2 font-bold text-brand-muted">{idx + 1}</td>
                    <td className="py-2 pr-2">
                      <a
                        href={`https://superbowl.gg/nfl/teams/${row.team.slug}`}
                        target="_blank"
                        rel="noopener"
                        className="flex items-center gap-2 font-semibold text-brand-text hover:text-brand-primary"
                      >
                        {row.team.logoUrl ? (
                          <Image src={row.team.logoUrl} alt="" width={18} height={18} className="h-[18px] w-[18px] shrink-0 object-contain" />
                        ) : (
                          <span className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded bg-brand-primary/15 text-[9px] font-bold text-brand-primary">
                            {row.team.abbreviation}
                          </span>
                        )}
                        <span className="truncate">{row.team.shortName ?? row.team.name}</span>
                      </a>
                    </td>
                    <td className="scoreboard-num py-2 pr-2 text-right font-semibold">
                      {row.wins}-{row.losses}{row.ties ? `-${row.ties}` : ""}
                    </td>
                    <td className="scoreboard-num py-2 pr-2 text-right text-brand-muted">{winPct}</td>
                    <td className="hidden py-2 pr-2 text-right text-brand-muted sm:table-cell">{row.streak ?? "—"}</td>
                    <td className="scoreboard-num py-2 text-right font-bold text-brand-primary">
                      {odds != null ? `${odds}%` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </EmbedFrame>
  );
}
