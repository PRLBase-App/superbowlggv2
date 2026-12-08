import { randomInt } from "node:crypto";
import { alertLocale, entitles, env, parseSquaresPayouts, shuffleDigitOrder, squaresDrawnMessage, squaresGameState, squaresWinnerMessage, squaresWinners, telegramCall, telegramMessage } from "@sbgg/core";
import { prisma } from "@sbgg/db";

const MINUTE = 60_000;
/** Numbers are drawn automatically this long before kickoff when the organizer has not drawn them. */
export const AUTO_DRAW_LEAD_MS = 15 * MINUTE;

/** Super Bowl boards point at the season's AFC–NFC postseason game once it exists. */
export async function resolveSuperBowlBoards(): Promise<number> {
  const boards = await prisma.squaresBoard.findMany({ where: { gameId: null }, select: { poolId: true, pool: { select: { season: true } } } });
  let resolved = 0;
  for (const season of new Set(boards.map((board) => board.pool.season))) {
    const games = await prisma.game.findMany({
      where: { seasonType: "POST", season: { year: season }, league: { slug: "NFL" } },
      orderBy: { scheduledAt: "desc" },
      select: { id: true, homeTeam: { select: { conference: true } }, awayTeam: { select: { conference: true } } },
    });
    const superBowl = games.find((game) => game.homeTeam.conference && game.awayTeam.conference && game.homeTeam.conference !== game.awayTeam.conference);
    if (!superBowl) continue;
    const result = await prisma.squaresBoard.updateMany({ where: { gameId: null, pool: { season } }, data: { gameId: superBowl.id } });
    resolved += result.count;
  }
  return resolved;
}

export function drawDigits(): { columnDigits: number[]; rowDigits: number[] } {
  return { columnDigits: shuffleDigitOrder(randomInt), rowDigits: shuffleDigitOrder(randomInt) };
}

/** Draws numbers for boards whose game kicks off within 15 minutes (or already started) and that have claimed squares. */
export async function autoDrawSquares(now = new Date()): Promise<number> {
  const boards = await prisma.squaresBoard.findMany({
    where: { drawnAt: null, game: { scheduledAt: { lte: new Date(now.getTime() + AUTO_DRAW_LEAD_MS) }, status: { notIn: ["CANCELLED", "POSTPONED"] } }, pool: { cells: { some: {} } } },
    select: { poolId: true },
  });
  let drawn = 0;
  for (const board of boards) {
    const result = await prisma.squaresBoard.updateMany({ where: { poolId: board.poolId, drawnAt: null }, data: { ...drawDigits(), drawnAt: now } });
    drawn += result.count;
  }
  return drawn;
}

function cellOwner(cells: Map<number, { userId: string | null; guestName: string | null; user: { name: string | null; profile: { username: string; displayName: string | null } | null } | null }>, cell: number | null): string | null {
  if (cell === null || cell < 0) return null;
  const row = cells.get(cell);
  if (!row) return null;
  return row.user ? row.user.profile?.displayName || row.user.profile?.username || row.user.name || "Player" : row.guestName;
}

/**
 * Telegram updates for squares pools run by an SBGG+ organizer: "numbers are in" and each period's winner, once per
 * pool and member (AlertEvent/AlertDelivery are the ledger). Members need a linked, unpaused Telegram chat.
 */
export async function sendSquaresUpdates(now = new Date()): Promise<{ sent: number }> {
  const configuration = env();
  const token = configuration.TELEGRAM_BOT_TOKEN;
  if (!token) return { sent: 0 };
  const boards = await prisma.squaresBoard.findMany({
    // Freshly drawn boards ("numbers are in") and boards whose game is on now (winners), even if drawn days ago.
    where: {
      drawnAt: { not: null },
      game: { isNot: null },
      OR: [{ drawnAt: { gte: new Date(now.getTime() - 3 * 60 * MINUTE) } }, { game: { is: { scheduledAt: { gte: new Date(now.getTime() - 12 * 60 * MINUTE), lte: new Date(now.getTime() + 15 * MINUTE) } } } }],
    },
    select: {
      poolId: true, superBowl: true, reverse: true, payouts: true, columnDigits: true, rowDigits: true, drawnAt: true,
      pool: { select: { id: true, code: true, name: true, ownerId: true, members: { select: { userId: true } } } },
      game: { select: { status: true, homeScore: true, awayScore: true, quarter: true, clock: true, lineScores: true, homeTeam: { select: { shortName: true, conference: true } }, awayTeam: { select: { shortName: true } } } },
    },
  });
  if (!boards.length) return { sent: 0 };
  const owners = [...new Set(boards.map((board) => board.pool.ownerId))];
  const memberships = await prisma.membership.findMany({ where: { userId: { in: owners }, status: { in: ["ACTIVE", "PAST_DUE", "CANCELED"] } }, select: { userId: true, plan: true, status: true, currentPeriodEnd: true } });
  const plusOwners = new Set(memberships.filter((row) => entitles(row, now)).map((row) => row.userId));
  const appUrl = new URL(configuration.APP_URL).origin;
  let sent = 0;

  for (const board of boards) {
    if (!plusOwners.has(board.pool.ownerId) || !board.game) continue;
    const game = board.game;
    const homeIsColumn = board.superBowl && game.homeTeam.conference === "AFC";
    const state = squaresGameState(game, homeIsColumn);
    const [columnTeam, rowTeam] = homeIsColumn ? [game.homeTeam.shortName, game.awayTeam.shortName] : [game.awayTeam.shortName, game.homeTeam.shortName];
    const winners = squaresWinners(board.columnDigits, board.rowDigits, state, { reverse: board.reverse, payouts: parseSquaresPayouts(board.payouts) });
    const messages: Array<{ key: string; build: (locale: ReturnType<typeof alertLocale>, url: string) => ReturnType<typeof squaresDrawnMessage> }> = [];
    if (board.drawnAt && now.getTime() - board.drawnAt.getTime() <= 3 * 60 * MINUTE) {
      messages.push({ key: `squaresdrawn:${board.poolId}`, build: (locale, url) => squaresDrawnMessage(locale, { pool: board.pool.name, url }) });
    }
    if (winners.length) {
      const cells = new Map((await prisma.squaresCell.findMany({
        where: { poolId: board.poolId },
        select: { cell: true, userId: true, guestName: true, user: { select: { name: true, profile: { select: { username: true, displayName: true } } } } },
      })).map((row) => [row.cell, row]));
      for (const winner of winners) {
        const score = `${columnTeam} ${winner.column} – ${rowTeam} ${winner.row}`;
        messages.push({
          key: `squareswin:${board.poolId}:${winner.period}`,
          build: (locale, url) => squaresWinnerMessage(locale, { pool: board.pool.name, period: winner.period, score, winner: cellOwner(cells, winner.cell), ...(board.reverse ? { reverse: winner.reverseCell === null ? cellOwner(cells, winner.cell) : cellOwner(cells, winner.reverseCell) } : {}), url }),
        });
      }
    }
    if (!messages.length) continue;
    const profiles = await prisma.alertProfile.findMany({ where: { userId: { in: board.pool.members.map((member) => member.userId) }, chatId: { not: null }, pausedAt: null }, select: { userId: true, chatId: true, locale: true } });
    if (!profiles.length) continue;
    for (const message of messages) {
      const event = await prisma.alertEvent.upsert({ where: { key: message.key }, create: { key: message.key, types: [], teamIds: [], payload: { kind: "squares", poolId: board.poolId }, dispatchedAt: now }, update: {}, select: { id: true } });
      for (const profile of profiles) {
        try {
          await prisma.alertDelivery.create({ data: { eventId: event.id, userId: profile.userId, status: "SENDING" } });
        } catch {
          continue;
        }
        const locale = alertLocale(profile.locale);
        const formatted = message.build(locale, `${appUrl}${locale === "en" ? "" : `/${locale}`}/pools/${board.pool.code}`);
        const result = await telegramCall(token, "sendMessage", telegramMessage(profile.chatId!, formatted.text, { url: formatted.url, label: formatted.button }));
        await prisma.alertDelivery.update({ where: { eventId_userId: { eventId: event.id, userId: profile.userId } }, data: { status: result.ok ? "SENT" : "FAILED", error: result.ok ? null : (result.description ?? "").slice(0, 300) } });
        if (result.ok) sent += 1;
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
    }
  }
  return { sent };
}
