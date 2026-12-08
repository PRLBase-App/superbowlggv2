import { randomInt } from "node:crypto";
import { cache } from "react";
import { liveCell, parseSquaresPayouts, shuffleDigitOrder, squaresGameState, squaresWinners, type SquaresPeriod } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { displayName, TEAM_SELECT, type BracketTeam } from "@/lib/pools";

const SQUARES_MIN_LEAD_MS = 30 * 60_000;
const SQUARES_MAX_LEAD_MS = 21 * 86_400_000;

/** A game can get a new squares board from 21 days until 30 minutes before kickoff. */
export function squaresWindow(scheduledAt: Date, now = new Date()): boolean {
  const lead = scheduledAt.getTime() - now.getTime();
  return lead > SQUARES_MIN_LEAD_MS && lead < SQUARES_MAX_LEAD_MS;
}

/** Games a squares pool can be created for: upcoming NFL games in the next three weeks. */
export async function upcomingSquaresGames(now = new Date()) {
  return prisma.game.findMany({
    where: { league: { slug: "NFL" }, status: "SCHEDULED", scheduledAt: { gt: new Date(now.getTime() + SQUARES_MIN_LEAD_MS), lt: new Date(now.getTime() + SQUARES_MAX_LEAD_MS) } },
    orderBy: { scheduledAt: "asc" },
    take: 60,
    select: { id: true, scheduledAt: true, seasonType: true, week: true, season: { select: { year: true } }, homeTeam: { select: TEAM_SELECT }, awayTeam: { select: TEAM_SELECT } },
  });
}

/** The season's AFC–NFC postseason game (the Super Bowl), once it is on the schedule. */
export async function findSuperBowlGame(season: number) {
  const games = await prisma.game.findMany({
    where: { seasonType: "POST", season: { year: season }, league: { slug: "NFL" } },
    orderBy: { scheduledAt: "desc" },
    select: { id: true, homeTeam: { select: { conference: true } }, awayTeam: { select: { conference: true } } },
  });
  return games.find((game) => game.homeTeam.conference && game.awayTeam.conference && game.homeTeam.conference !== game.awayTeam.conference) ?? null;
}

export function drawDigits() {
  return { columnDigits: shuffleDigitOrder(randomInt), rowDigits: shuffleDigitOrder(randomInt) };
}

export const getSquaresBoard = cache(async (poolId: string) => {
  return prisma.squaresBoard.findUnique({
    where: { poolId },
    include: {
      game: { select: { id: true, scheduledAt: true, status: true, homeScore: true, awayScore: true, quarter: true, clock: true, lineScores: true, seasonType: true, week: true, homeTeam: { select: { ...TEAM_SELECT, conference: true } }, awayTeam: { select: { ...TEAM_SELECT, conference: true } } } },
    },
  });
});
export type SquaresBoardRow = NonNullable<Awaited<ReturnType<typeof getSquaresBoard>>>;

export const getSquaresCells = cache(async (poolId: string) => {
  return prisma.squaresCell.findMany({
    where: { poolId },
    orderBy: { cell: "asc" },
    select: { cell: true, userId: true, guestName: true, user: { select: { name: true, profile: { select: { username: true, displayName: true } } } } },
  });
});
export type SquaresCellRow = Awaited<ReturnType<typeof getSquaresCells>>[number];

/** Claims close when the numbers are drawn or the game kicks off. */
export function squaresLocked(board: { drawnAt: Date | null; game: { status: string; scheduledAt: Date } | null }, now = new Date()): boolean {
  return Boolean(board.drawnAt) || Boolean(board.game && (board.game.status !== "SCHEDULED" || now >= board.game.scheduledAt));
}

export function cellOwnerName(row: Pick<SquaresCellRow, "user" | "guestName">): string {
  return row.user ? displayName(row.user) : row.guestName ?? "";
}

/** Distinct players on the board: members plus organizer-entered names (case-insensitive). */
export function playerKeys(cells: Array<Pick<SquaresCellRow, "userId" | "guestName">>): Set<string> {
  return new Set(cells.map((row) => (row.userId ? `u:${row.userId}` : `g:${(row.guestName ?? "").trim().toLowerCase()}`)));
}

export interface SquaresAxis { label: string; team: BracketTeam | null }

/** Column and row teams: AFC/NFC on Super Bowl boards (team names once known), otherwise away/home. */
export function squaresAxes(board: SquaresBoardRow): { column: SquaresAxis; row: SquaresAxis; homeIsColumn: boolean } {
  const game = board.game;
  if (board.superBowl) {
    if (!game) return { column: { label: "AFC", team: null }, row: { label: "NFC", team: null }, homeIsColumn: false };
    const homeIsColumn = game.homeTeam.conference === "AFC";
    const [afc, nfc] = homeIsColumn ? [game.homeTeam, game.awayTeam] : [game.awayTeam, game.homeTeam];
    return { column: { label: afc.shortName, team: afc }, row: { label: nfc.shortName, team: nfc }, homeIsColumn };
  }
  if (!game) return { column: { label: "Away", team: null }, row: { label: "Home", team: null }, homeIsColumn: false };
  return { column: { label: game.awayTeam.shortName, team: game.awayTeam }, row: { label: game.homeTeam.shortName, team: game.homeTeam }, homeIsColumn: false };
}

export interface SquaresResult { period: SquaresPeriod; column: number; row: number; cell: number; reverseCell: number | null; share: number; winner: string | null; reverseWinner: string | null }

export function squaresResults(board: SquaresBoardRow, cells: SquaresCellRow[]): { results: SquaresResult[]; live: number | null } {
  if (!board.game || !board.drawnAt) return { results: [], live: null };
  const { homeIsColumn } = squaresAxes(board);
  const state = squaresGameState(board.game, homeIsColumn);
  const byCell = new Map(cells.map((row) => [row.cell, row]));
  const owner = (cell: number | null) => {
    const row = cell === null ? undefined : byCell.get(cell);
    return row ? cellOwnerName(row) : null;
  };
  const winners = squaresWinners(board.columnDigits, board.rowDigits, state, { reverse: board.reverse, payouts: parseSquaresPayouts(board.payouts) });
  return {
    results: winners.map((winner) => ({ ...winner, winner: owner(winner.cell), reverseWinner: board.reverse ? owner(winner.reverseCell ?? winner.cell) : null })),
    live: liveCell(board.columnDigits, board.rowDigits, state),
  };
}

/** A member who leaves (or is removed) frees their squares while the board is still open. */
export async function releaseOpenSquares(poolId: string, userId: string): Promise<void> {
  const board = await prisma.squaresBoard.findUnique({ where: { poolId }, select: { drawnAt: true, game: { select: { status: true, scheduledAt: true } } } });
  if (!board || squaresLocked(board)) return;
  await prisma.squaresCell.deleteMany({ where: { poolId, userId } });
}
