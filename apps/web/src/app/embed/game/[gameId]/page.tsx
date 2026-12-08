import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@sbgg/db";
import { EmbedFrame } from "@/components/embed-shell";
import { getEmbedLicense } from "@/lib/widget-license";
import { EmbedLiveGame } from "@/components/embed-live-game";
import { getGameWithOdds } from "@/lib/data";
import { parseEmbedTheme } from "@/lib/embed";
import { marketsFor } from "@/lib/ticker";

export const metadata: Metadata = {
  title: "Live NFL Game Widget",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

export default async function EmbedGamePage({
  params,
  searchParams,
}: {
  params: Promise<{ gameId: string }>;
  searchParams: Promise<{ theme?: string; key?: string }>;
}) {
  const [{ gameId }, sp] = await Promise.all([params, searchParams]);
  const license = await getEmbedLicense(sp.key);
  const theme = parseEmbedTheme(sp.theme);

  let resolvedId = gameId;
  if (gameId === "latest") {
    const pick =
      (await prisma.game.findFirst({ where: { status: "LIVE" }, orderBy: { scheduledAt: "asc" }, select: { id: true } })) ??
      (await prisma.game.findFirst({ where: { status: "SCHEDULED", scheduledAt: { gt: new Date() } }, orderBy: { scheduledAt: "asc" }, select: { id: true } })) ??
      (await prisma.game.findFirst({ where: { status: "FINAL" }, orderBy: { scheduledAt: "desc" }, select: { id: true } }));
    if (!pick) notFound();
    resolvedId = pick.id;
  }

  const game = await getGameWithOdds(resolvedId);
  if (!game) notFound();

  const market = (await marketsFor([game.id], new Date())).get(game.id) ?? null;
  const kickoffLabel = game.scheduledAt.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  }) + " ET";

  return (
    <EmbedFrame
      license={license}
      theme={theme}
      title={`${game.awayTeam.shortName} vs ${game.homeTeam.shortName}`}
      badge={game.status === "FINAL" ? "Final" : game.status === "SCHEDULED" ? "Matchup" : undefined}
      live={game.status === "LIVE"}
      href={`/games/${game.id}`}
      ctaLabel="Game Center & Odds"
    >
      <EmbedLiveGame
        gameId={game.id}
        away={game.awayTeam}
        home={game.homeTeam}
        initialStatus={game.status}
        initialAwayScore={game.awayScore}
        initialHomeScore={game.homeScore}
        initialQuarter={game.quarter}
        initialClock={game.clock}
        kickoffLabel={kickoffLabel}
        broadcast={game.broadcast}
        market={market ? { team: market.team, cents: market.cents } : null}
      />
    </EmbedFrame>
  );
}
