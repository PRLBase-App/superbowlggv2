import Link from "next/link";
import { prisma } from "@sbgg/db";
import { TrackedOutbound } from "@/components/tracked-outbound";

/** Hide prices that the worker has not refreshed recently instead of showing stale numbers. */
const FRESH_MS = 6 * 3_600_000;

/** Data-layer helper (kept outside components so render stays pure). */
function freshSince(): Date {
  return new Date(Date.now() - FRESH_MS);
}

function attributed(url: string): string {
  const target = new URL(url);
  target.searchParams.set("utm_source", "superbowl.gg");
  target.searchParams.set("utm_medium", "referral");
  target.searchParams.set("utm_campaign", "nfl_futures");
  return target.toString();
}

function pct(price: number): string {
  if (price > 0 && price < 0.01) return "<1%";
  if (price > 0.99 && price < 1) return ">99%";
  return `${Math.round(price * 100)}%`;
}

const KIND_LABEL: Record<string, (scope: string | null) => string> = {
  POSTSEASON: () => "Make the playoffs",
  DIVISION: (scope) => `Win the ${scope ?? "division"}`,
  CONFERENCE: (scope) => `Win the ${scope ?? "conference"}`,
  CHAMPION: () => "Win Super Bowl LXI",
};

/** Team page: market-implied chances for the season goals people search for. */
export async function TeamFuturesCard({ teamId, teamName }: { teamId: string; teamName: string }) {
  const markets = await prisma.futuresMarket.findMany({
    where: { teamId, active: true, kind: { in: ["POSTSEASON", "DIVISION", "CONFERENCE", "CHAMPION"] }, observedAt: { gt: freshSince() } },
    orderBy: { kind: "asc" },
  });
  if (!markets.length) return null;
  const order = ["POSTSEASON", "DIVISION", "CONFERENCE", "CHAMPION"];
  markets.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return (
    <section className="card mb-6 !p-4" aria-label={`${teamName} season odds`}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-brand-text">{teamName} season odds</h2>
        <p className="text-[11px] text-brand-muted">Market-implied chances from Polymarket prices</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {markets.map((market) => (
          <TrackedOutbound key={market.id} href={attributed(market.url)} provider="POLYMARKET" gameId={`futures:${market.kind}`} className="group rounded-xl border border-brand-border bg-brand-surface2 p-3 transition hover:border-brand-primary">
            <span className="block text-xs font-semibold text-brand-muted">{KIND_LABEL[market.kind]?.(market.scope) ?? market.kind}</span>
            <span className="mt-1 flex items-baseline justify-between gap-2"><span className="scoreboard-num text-2xl text-brand-text">{pct(market.yesPrice)}</span><span className="text-xs font-bold text-brand-primary group-hover:underline">Trade ↗</span></span>
          </TrackedOutbound>
        ))}
      </div>
    </section>
  );
}

/** Standings page: playoff race by market price, per conference. */
export async function PlayoffOddsTable() {
  const markets = await prisma.futuresMarket.findMany({
    where: { active: true, kind: { in: ["POSTSEASON", "DIVISION", "CHAMPION"] }, teamId: { not: null }, observedAt: { gt: freshSince() } },
    include: { team: { select: { name: true, shortName: true, slug: true, conference: true, abbreviation: true } } },
  });
  if (!markets.length) return null;
  const byTeam = new Map<string, { team: NonNullable<(typeof markets)[number]["team"]>; postseason?: number; division?: number; champion?: number }>();
  for (const market of markets) {
    if (!market.team || !market.teamId) continue;
    const row = byTeam.get(market.teamId) ?? { team: market.team };
    if (market.kind === "POSTSEASON") row.postseason = market.yesPrice;
    if (market.kind === "DIVISION") row.division = market.yesPrice;
    if (market.kind === "CHAMPION") row.champion = market.yesPrice;
    byTeam.set(market.teamId, row);
  }
  const conferences = (["AFC", "NFC"] as const).map((conf) => ({ conf, rows: [...byTeam.values()].filter((row) => row.team.conference === conf && row.postseason !== undefined).sort((a, b) => (b.postseason ?? 0) - (a.postseason ?? 0)) }));
  return (
    <section id="playoff-odds" className="scroll-mt-20 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold text-brand-text">NFL playoff odds</h2>
        <p className="text-xs text-brand-muted">Market-implied chances from Polymarket, refreshed every 15 minutes</p>
      </div>
      <div className="grid min-w-0 gap-4 2xl:grid-cols-2">
        {conferences.map(({ conf, rows }) => rows.length ? (
          <div key={conf} className="min-w-0 overflow-x-auto rounded-xl border border-brand-border">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-brand-surface"><tr><th className="table-head px-3 py-2 text-left">{conf} team</th><th className="table-head px-3 py-2 text-right">Make playoffs</th><th className="table-head px-3 py-2 text-right">Win division</th><th className="table-head px-3 py-2 text-right">Win Super Bowl</th></tr></thead>
              <tbody className="divide-y divide-brand-border">
                {rows.map((row) => (
                  <tr key={row.team.slug} className="hover:bg-brand-surface">
                    <td className="px-3 py-2"><Link href={`/nfl/teams/${row.team.slug}`} className="font-semibold text-brand-text hover:text-brand-primary">{row.team.name}</Link></td>
                    <td className="scoreboard-num px-3 py-2 text-right">{row.postseason !== undefined ? pct(row.postseason) : "—"}</td>
                    <td className="scoreboard-num px-3 py-2 text-right">{row.division !== undefined ? pct(row.division) : "—"}</td>
                    <td className="scoreboard-num px-3 py-2 text-right">{row.champion !== undefined ? pct(row.champion) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null)}
      </div>
      <p className="text-xs text-brand-muted">Prices are indicative and change constantly; they are not offers to trade. Prediction markets are only for eligible adults where legal. <Link href="/predict" className="underline">Play free Pick&apos;em instead</Link>.</p>
    </section>
  );
}

/** Super Bowl hub: current favourites by market price. */
export async function SuperBowlFavorites({ limit = 8 }: { limit?: number }) {
  const markets = await prisma.futuresMarket.findMany({
    where: { kind: "CHAMPION", active: true, teamId: { not: null }, observedAt: { gt: freshSince() } },
    include: { team: { select: { name: true, slug: true } } },
    orderBy: { yesPrice: "desc" },
    take: limit,
  });
  if (!markets.length) return null;
  return (
    <section className="card mb-6 !p-4" aria-label="Super Bowl LXI favorites">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h2 className="font-display text-xl font-semibold text-brand-text">Super Bowl LXI favorites</h2>
        <TrackedOutbound href={attributed(markets[0]!.url)} provider="POLYMARKET" gameId="futures:CHAMPION" className="text-sm font-bold text-brand-primary hover:underline">Trade the champion market ↗</TrackedOutbound>
      </div>
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {markets.map((market, index) => (
          <li key={market.id} className="flex items-center justify-between rounded-xl border border-brand-border bg-brand-surface2 px-3 py-2">
            <Link href={market.team ? `/nfl/teams/${market.team.slug}` : "/nfl/teams"} className="min-w-0 truncate text-sm font-semibold text-brand-text hover:text-brand-primary"><span className="mr-2 text-brand-muted">{index + 1}.</span>{market.team?.name ?? market.label}</Link>
            <span className="scoreboard-num shrink-0 text-lg text-brand-text">{pct(market.yesPrice)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[11px] text-brand-muted">Market-implied chances from Polymarket prices, refreshed every 15 minutes.</p>
    </section>
  );
}
