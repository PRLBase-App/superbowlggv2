import { watchability, winProbabilitySwing } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { backfillEspnFinals, fetchEspnWinProbability } from "./espn-live";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/**
 * Stores the spoiler-free "worth watching" rating (1–5) on finished NFL games. Recent finals are re-rated for a few
 * hours while late box-score and win-probability data arrive; `sinceDays` re-rates older games, and `backfill` first
 * fetches ESPN line scores and win probability for games the live feed never saw.
 */
export async function rateFinishedGames(options: { now?: Date; sinceDays?: number; backfill?: boolean } = {}): Promise<{ processed: number; backfilled: number }> {
  const now = options.now ?? new Date();
  const backfill = Boolean(options.backfill && options.sinceDays);
  const backfilled = backfill ? (await backfillEspnFinals({ since: new Date(now.getTime() - options.sinceDays! * DAY) })).matched : 0;
  const games = await prisma.game.findMany({
    where: {
      status: "FINAL",
      league: { slug: "NFL" },
      ...(options.sinceDays
        ? { scheduledAt: { gte: new Date(now.getTime() - options.sinceDays * DAY) } }
        : { OR: [{ watchability: null, scheduledAt: { gte: new Date(now.getTime() - 14 * DAY) } }, { scheduledAt: { gte: new Date(now.getTime() - 12 * HOUR) } }] }),
    },
    select: { id: true, homeScore: true, awayScore: true, quarter: true, lineScores: true, watchability: true, espnEventId: true, liveState: { select: { winProbability: true } } },
  });
  let processed = 0;
  for (const game of games) {
    let winProbability: unknown = game.liveState?.winProbability;
    if (backfill && game.espnEventId && winProbabilitySwing(winProbability) === null) winProbability = await fetchEspnWinProbability(game.espnEventId);
    const value = watchability({ homeScore: game.homeScore, awayScore: game.awayScore, quarter: game.quarter, lineScores: game.lineScores, winProbability });
    if (value === game.watchability) continue;
    await prisma.game.update({ where: { id: game.id }, data: { watchability: value } });
    processed += 1;
  }
  return { processed, backfilled };
}
