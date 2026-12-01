import { prisma } from "@sbgg/db";

export interface LiveCenterState {
  status: string;
  quarter: number | null;
  clock: string | null;
  homeScore: number;
  awayScore: number;
  broadcast: string | null;
  possession: "home" | "away" | null;
  down: number | null;
  distance: number | null;
  ballOnHomeYard: number | null;
  downDistanceText: string | null;
  isRedZone: boolean;
  lastPlayText: string | null;
  homeWinPct: number | null;
  winProbability: Array<{ play: number; homeWinPct: number }>;
  teamStats: { home: Record<string, string>; away: Record<string, string> } | null;
  currentDrive: { team: string | null; description: string | null; result: string | null } | null;
  observedAt: string | null;
}

/** Serializable live-center snapshot (score from the score feed, situation/plays context from the ESPN feed). */
export async function getLiveCenterState(gameId: string): Promise<LiveCenterState | null> {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: { status: true, quarter: true, clock: true, homeScore: true, awayScore: true, broadcast: true, homeTeamId: true, awayTeamId: true, liveState: true },
  });
  if (!game) return null;
  const state = game.liveState;
  return {
    status: game.status,
    quarter: game.quarter,
    clock: game.clock,
    homeScore: game.homeScore,
    awayScore: game.awayScore,
    broadcast: game.broadcast,
    possession: state?.possessionTeamId ? (state.possessionTeamId === game.homeTeamId ? "home" : state.possessionTeamId === game.awayTeamId ? "away" : null) : null,
    down: state?.down ?? null,
    distance: state?.distance ?? null,
    ballOnHomeYard: state?.ballOnHomeYard ?? null,
    downDistanceText: state?.downDistanceText ?? null,
    isRedZone: state?.isRedZone ?? false,
    lastPlayText: state?.lastPlayText ?? null,
    homeWinPct: state?.homeWinPct ?? null,
    winProbability: Array.isArray(state?.winProbability) ? state.winProbability as LiveCenterState["winProbability"] : [],
    teamStats: state?.teamStats && typeof state.teamStats === "object" ? state.teamStats as LiveCenterState["teamStats"] : null,
    currentDrive: state?.currentDrive && typeof state.currentDrive === "object" ? state.currentDrive as LiveCenterState["currentDrive"] : null,
    observedAt: state?.observedAt.toISOString() ?? null,
  };
}
