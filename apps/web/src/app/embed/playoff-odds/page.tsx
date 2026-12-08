import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { EmbedFrame } from "@/components/embed-shell";
import { getEmbedLicense } from "@/lib/widget-license";
import { getStandings } from "@/lib/data";
import { parseEmbedConference, parseEmbedLimit, parseEmbedTheme } from "@/lib/embed";
import { currentNflSeasonYear } from "@/lib/season";
import { pct, sortStandings } from "@/lib/standings";

export const metadata: Metadata = {
  title: "NFL Playoff Odds Widget",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

function futuresCutoff(): Date {
  return new Date(Date.now() - 48 * 3_600_000);
}

export default async function EmbedPlayoffOddsPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; key?: string; conf?: string; limit?: string }>;
}) {
  const sp = await searchParams;
  const license = await getEmbedLicense(sp.key);
  const theme = parseEmbedTheme(sp.theme);
  const conf = parseEmbedConference(sp.conf);
  const limit = parseEmbedLimit(sp.limit, 8, 4, 16);
  const year = currentNflSeasonYear();

  const cutoff = futuresCutoff();
  const markets = await prisma.futuresMarket.findMany({
    where: {
      active: true,
      kind: { in: ["POSTSEASON", "CHAMPION"] },
      teamId: { not: null },
      observedAt: { gt: cutoff },
    },
    include: {
      team: { select: { id: true, name: true, shortName: true, slug: true, conference: true } },
    },
  });

  const byTeam = new Map<string, { name: string; slug: string; conf: string | null; playoffs: number; sb?: number }>();
  for (const m of markets) {
    if (!m.team) continue;
    if (conf !== "ALL" && m.team.conference !== conf) continue;
    const entry = byTeam.get(m.team.id) ?? {
      name: m.team.shortName ?? m.team.name,
      slug: m.team.slug,
      conf: m.team.conference,
      playoffs: 0,
    };
    if (m.kind === "POSTSEASON") entry.playoffs = Math.round(m.yesPrice * 100);
    if (m.kind === "CHAMPION") entry.sb = Math.round(m.yesPrice * 100);
    byTeam.set(m.team.id, entry);
  }

  let rows = [...byTeam.values()]
    .filter((row) => row.playoffs > 0)
    .sort((a, b) => b.playoffs - a.playoffs)
    .slice(0, limit);

  let fallbackMode = false;
  if (rows.length === 0) {
    fallbackMode = true;
    const standings = await getStandings();
    rows = sortStandings(
      conf === "ALL" ? standings : standings.filter((s) => s.team.conference === conf),
    )
      .slice(0, limit)
      .map((s) => ({
        name: s.team.shortName ?? s.team.name,
        slug: s.team.slug,
        conf: s.team.conference,
        playoffs: Math.round(pct(s.wins, s.losses, s.ties) * 100),
      }));
  }

  return (
    <EmbedFrame
      license={license}
      theme={theme}
      title={`${year} NFL ${conf === "ALL" ? "Playoff Odds" : `${conf} Playoff Odds`}`}
      badge="Playoff Odds"
      href="/nfl/playoffs"
      ctaLabel="Full Playoff Picture"
    >
      {rows.length === 0 ? (
        <p className="py-6 text-center text-xs text-brand-muted">Playoff probabilities refresh every 15 minutes.</p>
      ) : (
        <div className="space-y-2">
          {fallbackMode ? (
            <p className="text-[11px] text-brand-muted">Showing standings win % while live market futures refresh.</p>
          ) : null}
          {rows.map((row) => (
            <a
              key={row.slug}
              href={`https://superbowl.gg/nfl/teams/${row.slug}`}
              target="_blank"
              rel="noopener"
              className="block rounded-xl border border-brand-border bg-brand-surface2/50 px-3 py-2 transition hover:border-brand-primary"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-semibold text-brand-text">
                  {row.name}
                  {row.conf ? <span className="ml-1.5 text-[10px] font-normal text-brand-muted">{row.conf}</span> : null}
                </span>
                <span className="scoreboard-num shrink-0 font-bold text-brand-primary">
                  {row.playoffs}%{row.sb != null ? <span className="ml-1.5 text-[10px] font-medium text-brand-muted">({row.sb}% SB)</span> : null}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-surface">
                <div className="h-full rounded-full bg-brand-primary" style={{ width: `${Math.min(100, Math.max(3, row.playoffs))}%` }} />
              </div>
            </a>
          ))}
        </div>
      )}
    </EmbedFrame>
  );
}
