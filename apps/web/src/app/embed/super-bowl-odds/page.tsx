import type { Metadata } from "next";
import { prisma } from "@sbgg/db";
import { EmbedFrame } from "@/components/embed-shell";
import { getEmbedLicense } from "@/lib/widget-license";
import { parseEmbedLimit, parseEmbedTheme } from "@/lib/embed";

export const metadata: Metadata = {
  title: "Super Bowl LXI Odds Widget",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

function futuresCutoff(): Date {
  return new Date(Date.now() - 48 * 3_600_000);
}

export default async function EmbedSuperBowlOddsPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string; key?: string; limit?: string }>;
}) {
  const sp = await searchParams;
  const license = await getEmbedLicense(sp.key);
  const theme = parseEmbedTheme(sp.theme);
  const limit = parseEmbedLimit(sp.limit, 8, 4, 12);

  const markets = await prisma.futuresMarket.findMany({
    where: {
      kind: "CHAMPION",
      active: true,
      teamId: { not: null },
      observedAt: { gt: futuresCutoff() },
    },
    include: { team: { select: { name: true, shortName: true, slug: true } } },
    orderBy: { yesPrice: "desc" },
    take: limit,
  });

  const maxPct = Math.max(1, ...markets.map((m) => Math.round(m.yesPrice * 100)));

  return (
    <EmbedFrame
      license={license}
      theme={theme}
      title="Super Bowl LXI (2027) Favorites"
      badge="SB LXI Odds"
      href="/super-bowl/odds"
      ctaLabel="All Super Bowl LXI Odds"
    >
      {markets.length === 0 ? (
        <p className="py-6 text-center text-xs text-brand-muted">
          Super Bowl LXI market-implied championship odds refresh every 15 minutes.
        </p>
      ) : (
        <ol className="space-y-2">
          {markets.map((market, index) => {
            const pctValue = Math.round(market.yesPrice * 100);
            const pctLabel = market.yesPrice > 0 && market.yesPrice < 0.01 ? "<1%" : `${pctValue}%`;
            const barWidth = Math.min(100, Math.max(6, Math.round((pctValue / maxPct) * 100)));
            return (
              <li key={market.id}>
                <a
                  href={`https://superbowl.gg${market.team ? `/nfl/teams/${market.team.slug}` : "/super-bowl/odds"}`}
                  target="_blank"
                  rel="noopener"
                  className="block rounded-xl border border-brand-border bg-brand-surface2/50 px-3 py-2 transition hover:border-brand-primary"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-brand-text">
                      <span className="mr-1.5 text-brand-muted">{index + 1}.</span>
                      {market.team?.name ?? market.label}
                    </span>
                    <span className="scoreboard-num shrink-0 font-bold text-brand-primary">{pctLabel}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-surface">
                    <div className="h-full rounded-full bg-brand-primary" style={{ width: `${barWidth}%` }} />
                  </div>
                </a>
              </li>
            );
          })}
        </ol>
      )}
    </EmbedFrame>
  );
}
