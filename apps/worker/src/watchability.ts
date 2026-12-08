import { watchability } from "@sbgg/core";
import { prisma } from "@sbgg/db";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/**
 * Stores the spoiler-free "worth watching" rating (1–5) on finished NFL games. Recent finals are re-rated for a few
 * hours while late box-score and win-probability data arrive; `sinceDays` backfills older games.
 */
export async function rateFinishedGames(options: { now?: Date; sinceDays?: number } = {}): Promise<{ processed: number }> {
  const now = options.now ?? new Date();
  const games = await prisma.game.findMany({
    where: {
      status: "FINAL",
      league: { slug: "NFL" },
      ...(options.sinceDays
        ? { scheduledAt: { gte: new Date(now.getTime() - options.sinceDays * DAY) } }
        : { OR: [{ watchability: null, scheduledAt: { gte: new Date(now.getTime() - 14 * DAY) } }, { scheduledAt: { gte: new Date(now.getTime() - 12 * HOUR) } }] }),
    },
    select: { id: true, homeScore: true, awayScore: true, quarter: true, lineScores: true, watchability: true, liveState: { select: { winProbability: true } } },
  });
  let processed = 0;
  for (const game of games) {
    const value = watchability({ homeScore: game.homeScore, awayScore: game.awayScore, quarter: game.quarter, lineScores: game.lineScores, winProbability: game.liveState?.winProbability });
    if (value === game.watchability) continue;
    await prisma.game.update({ where: { id: game.id }, data: { watchability: value } });
    processed += 1;
  }
  return { processed };
}
