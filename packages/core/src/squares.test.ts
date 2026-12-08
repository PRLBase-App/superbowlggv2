import { describe, expect, it } from "vitest";
import { completedPeriodScores, DEFAULT_SQUARES_PAYOUTS, isDigitOrder, liveCell, parseLineScores, parseSquaresPayouts, shuffleDigitOrder, squaresWinners, winningCell, type SquaresGameState } from "./squares";

const COLUMNS = [3, 7, 0, 4, 1, 9, 6, 2, 8, 5];
const ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
// Super Bowl LVIII: Chiefs (AFC, designated home) 25, 49ers 22 in OT. By quarter: KC 0-3-10-3-9, SF 0-10-0-9-3.
const SB58: SquaresGameState = { lines: { home: [0, 3, 10, 3, 9], away: [0, 10, 0, 9, 3] }, homeScore: 25, awayScore: 22, period: 5, live: false, final: true, homeIsColumn: true };

describe("squares numbers", () => {
  it("shuffles into a permutation of 0–9", () => {
    let seed = 7;
    const order = shuffleDigitOrder((max) => (seed = (seed * 31 + 11) % 997) % max);
    expect(isDigitOrder(order)).toBe(true);
    expect(isDigitOrder([0, 1, 2, 3, 4, 5, 6, 7, 8, 8])).toBe(false);
    expect(isDigitOrder([0, 1, 2])).toBe(false);
  });

  it("finds the cell for the last digits, and the reverse cell", () => {
    expect(winningCell(COLUMNS, ROWS, 17, 24)).toBe(4 * 10 + 1);
    expect(winningCell(COLUMNS, ROWS, 17, 24, true)).toBe(7 * 10 + 3);
  });
});

describe("period scores", () => {
  it("scores Q1, halftime, Q3 and the final with overtime", () => {
    expect(completedPeriodScores(SB58)).toEqual([
      { period: "Q1", column: 0, row: 0 },
      { period: "HALF", column: 3, row: 10 },
      { period: "Q3", column: 13, row: 10 },
      { period: "FINAL", column: 25, row: 22 },
    ]);
  });

  it("waits for a period to end while the game is live", () => {
    const live = { ...SB58, final: false, live: true, period: 2, lines: { home: [0, 3], away: [0, 7] }, homeScore: 3, awayScore: 7 };
    expect(completedPeriodScores(live).map((row) => row.period)).toEqual(["Q1"]);
    expect(completedPeriodScores({ ...live, periodOver: true }).map((row) => row.period)).toEqual(["Q1", "HALF"]);
    expect(completedPeriodScores({ ...live, period: 4, periodOver: true, lines: { home: [0, 3, 10, 3], away: [0, 10, 0, 9] } }).map((row) => row.period)).toEqual(["Q1", "HALF", "Q3"]);
  });

  it("puts away teams on columns for regular boards", () => {
    expect(completedPeriodScores({ ...SB58, homeIsColumn: false }).at(-1)).toEqual({ period: "FINAL", column: 22, row: 25 });
  });
});

describe("winners", () => {
  it("lists every period with its share and distinct reverse cells", () => {
    const winners = squaresWinners(COLUMNS, ROWS, SB58, { reverse: true, payouts: DEFAULT_SQUARES_PAYOUTS });
    expect(winners.map((row) => [row.period, row.cell, row.reverseCell, row.share])).toEqual([
      ["Q1", 2, null, 20],
      ["HALF", 0, 32, 20],
      ["Q3", 0, 32, 20],
      ["FINAL", 29, 57, 40],
    ]);
    expect(squaresWinners([], ROWS, SB58, { reverse: false, payouts: DEFAULT_SQUARES_PAYOUTS })).toEqual([]);
  });

  it("marks the live cell", () => {
    expect(liveCell(COLUMNS, ROWS, { ...SB58, final: false, live: true, homeScore: 10, awayScore: 6 })).toBe(6 * 10 + 2);
    expect(liveCell(COLUMNS, ROWS, SB58)).toBeNull();
  });
});

describe("parsing", () => {
  it("accepts payouts summing to 100 and valid line scores only", () => {
    expect(parseSquaresPayouts({ Q1: 25, HALF: 25, Q3: 25, FINAL: 25 })).toEqual({ Q1: 25, HALF: 25, Q3: 25, FINAL: 25 });
    expect(parseSquaresPayouts({ Q1: 50, HALF: 50, Q3: 50, FINAL: 50 })).toEqual(DEFAULT_SQUARES_PAYOUTS);
    expect(parseSquaresPayouts(null)).toEqual(DEFAULT_SQUARES_PAYOUTS);
    expect(parseLineScores({ home: [7, 3], away: [0, 14] })).toEqual({ home: [7, 3], away: [0, 14] });
    expect(parseLineScores({ home: [7, -1], away: [] })).toBeNull();
  });
});
