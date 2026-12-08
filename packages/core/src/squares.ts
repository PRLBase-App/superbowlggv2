/**
 * Football squares: a 10×10 board, digits 0–9 drawn per axis, winners from the last digit of each side's score at
 * the end of Q1, halftime, Q3 and the final (overtime included). Columns are the AFC (or away) team, rows the NFC
 * (or home) team. Cell index = row * 10 + column.
 */

export type SquaresPeriod = "Q1" | "HALF" | "Q3" | "FINAL";
export const SQUARES_PERIODS: readonly SquaresPeriod[] = ["Q1", "HALF", "Q3", "FINAL"];
export type SquaresPayouts = Record<SquaresPeriod, number>;
export const DEFAULT_SQUARES_PAYOUTS: SquaresPayouts = { Q1: 20, HALF: 20, Q3: 20, FINAL: 40 };
export const SQUARES_CELLS = 100;

export function isSquaresCell(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < SQUARES_CELLS;
}

/** A permutation of 0–9. */
export function isDigitOrder(value: unknown): value is number[] {
  return Array.isArray(value) && value.length === 10 && new Set(value).size === 10 && value.every((digit) => Number.isInteger(digit) && digit >= 0 && digit <= 9);
}

/** Fisher–Yates shuffle of 0–9 with an injectable random source (crypto in production). */
export function shuffleDigitOrder(randomInt: (maxExclusive: number) => number): number[] {
  const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = digits.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [digits[i], digits[j]] = [digits[j]!, digits[i]!];
  }
  return digits;
}

/** Share per period in whole percent (0–100 each, summing to 100); anything else falls back to the default split. */
export function parseSquaresPayouts(value: unknown): SquaresPayouts {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const out = {} as SquaresPayouts;
  for (const period of SQUARES_PERIODS) {
    const raw = Number(source[period]);
    if (!Number.isInteger(raw) || raw < 0 || raw > 100) return { ...DEFAULT_SQUARES_PAYOUTS };
    out[period] = raw;
  }
  return SQUARES_PERIODS.reduce((sum, period) => sum + out[period], 0) === 100 ? out : { ...DEFAULT_SQUARES_PAYOUTS };
}

export interface LineScores { home: number[]; away: number[] }

export function parseLineScores(value: unknown): LineScores | null {
  if (!value || typeof value !== "object") return null;
  const { home, away } = value as Record<string, unknown>;
  const valid = (side: unknown): side is number[] => Array.isArray(side) && side.every((points) => Number.isInteger(points) && points >= 0);
  return valid(home) && valid(away) ? { home, away } : null;
}

export interface SquaresGameState {
  /** Points per period so far (the current period included while it is being played). */
  lines: LineScores | null;
  homeScore: number;
  awayScore: number;
  /** Current period number while live (1–4, 5+ for overtime). */
  period: number | null;
  live: boolean;
  final: boolean;
  /** The current period's clock has run out (end of quarter or halftime). */
  periodOver?: boolean;
  /** Columns follow the home team when true (Super Bowl boards whose AFC team is the designated home team). */
  homeIsColumn: boolean;
}

export interface PeriodScore { period: SquaresPeriod; column: number; row: number }

/** Cumulative score at the end of every completed period. */
export function completedPeriodScores(game: SquaresGameState): PeriodScore[] {
  const side = (home: number, away: number) => (game.homeIsColumn ? { column: home, row: away } : { column: away, row: home });
  const out: PeriodScore[] = [];
  const lines = game.lines;
  if (lines) {
    // A period is over once the next one has started (or the game is final).
    const played = Math.min(lines.home.length, lines.away.length);
    const open = game.periodOver ? 0 : 1;
    const finished = game.final ? Math.min(3, played) : Math.min(3, played - open, (game.period ?? 1) - open);
    const cumulative = (values: number[], periods: number) => values.slice(0, periods).reduce((sum, points) => sum + points, 0);
    (["Q1", "HALF", "Q3"] as const).forEach((period, index) => {
      if (finished >= index + 1) out.push({ period, ...side(cumulative(lines.home, index + 1), cumulative(lines.away, index + 1)) });
    });
  }
  if (game.final) out.push({ period: "FINAL", ...side(game.homeScore, game.awayScore) });
  return out;
}

/** The cell holding the last digits of the two scores; `reverse` swaps the axes. */
export function winningCell(columnDigits: number[], rowDigits: number[], column: number, row: number, reverse = false): number {
  const [c, r] = reverse ? [row % 10, column % 10] : [column % 10, row % 10];
  return rowDigits.indexOf(r) * 10 + columnDigits.indexOf(c);
}

export interface SquaresWinner { period: SquaresPeriod; column: number; row: number; cell: number; reverseCell: number | null; share: number }

export function squaresWinners(columnDigits: number[], rowDigits: number[], game: SquaresGameState, options: { reverse: boolean; payouts: SquaresPayouts }): SquaresWinner[] {
  if (!isDigitOrder(columnDigits) || !isDigitOrder(rowDigits)) return [];
  return completedPeriodScores(game).map((score) => {
    const cell = winningCell(columnDigits, rowDigits, score.column, score.row);
    const reverseCell = options.reverse ? winningCell(columnDigits, rowDigits, score.column, score.row, true) : null;
    return { ...score, cell, reverseCell: reverseCell === cell ? null : reverseCell, share: options.payouts[score.period] };
  });
}

/** The cell that would win if the current period ended now. */
export function liveCell(columnDigits: number[], rowDigits: number[], game: SquaresGameState): number | null {
  if (!game.live || !isDigitOrder(columnDigits) || !isDigitOrder(rowDigits)) return null;
  const [column, row] = game.homeIsColumn ? [game.homeScore, game.awayScore] : [game.awayScore, game.homeScore];
  return winningCell(columnDigits, rowDigits, column, row);
}

/** Game row → squares state. A clock showing only zeros while live means the period has ended. */
export function squaresGameState(game: { status: string; homeScore: number; awayScore: number; quarter: number | null; clock: string | null; lineScores: unknown }, homeIsColumn: boolean): SquaresGameState {
  const live = game.status === "LIVE";
  const clockDigits = (game.clock ?? "").replace(/\D/g, "");
  return {
    lines: parseLineScores(game.lineScores),
    homeScore: game.homeScore,
    awayScore: game.awayScore,
    period: game.quarter,
    live,
    final: game.status === "FINAL",
    periodOver: live && clockDigits.length > 0 && /^0+$/.test(clockDigits),
    homeIsColumn,
  };
}
