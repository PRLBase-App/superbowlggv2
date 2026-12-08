import { describe, expect, it } from "vitest";
import { watchability, watchabilityStars, winProbabilitySwing } from "./watchability";

describe("watchability", () => {
  it("rates Super Bowl LVIII (25-22 in overtime) as a must watch", () => {
    // KC home 25 [0,3,10,3,9], SF away 22 [0,10,0,9,3]; win probability swinging both ways.
    const swings = Array.from({ length: 60 }, (_, index) => 50 + 45 * Math.sin(index / 4));
    expect(watchability({ homeScore: 25, awayScore: 22, lineScores: { home: [0, 3, 10, 3, 9], away: [0, 10, 0, 9, 3] }, winProbability: swings.map((homeWinPct) => ({ homeWinPct })) })).toBe(5);
    expect(watchability({ homeScore: 25, awayScore: 22, lineScores: { home: [0, 3, 10, 3, 9], away: [0, 10, 0, 9, 3] } })).toBe(4);
  });

  it("calls a blowout skippable and an ordinary one-score game watchable", () => {
    const flat = Array.from({ length: 40 }, (_, index) => Math.min(99, 55 + index));
    expect(watchability({ homeScore: 38, awayScore: 10, lineScores: { home: [14, 10, 7, 7], away: [0, 3, 0, 7] }, winProbability: flat })).toBe(1);
    expect(watchability({ homeScore: 27, awayScore: 20 })).toBe(2);
  });

  it("rewards a fourth-quarter turnaround and falls back to the final period for overtime", () => {
    // Away team trailed 17-10 after three quarters and won 24-20.
    expect(watchability({ homeScore: 20, awayScore: 24, lineScores: { home: [7, 7, 3, 3], away: [3, 7, 0, 14] } })).toBe(3);
    expect(watchability({ homeScore: 20, awayScore: 24, lineScores: { home: [7, 7, 3, 3], away: [3, 7, 0, 14] }, winProbability: [70, 85, 55, 80, 45, 74, 35, 60, 25, 58, 20, 48, 10] })).toBe(4);
    expect(watchability({ homeScore: 20, awayScore: 17, quarter: 5 })).toBe(4);
  });

  it("measures win-probability swings and draws stars", () => {
    expect(winProbabilitySwing([50, 60])).toBeNull();
    expect(winProbabilitySwing(Array.from({ length: 11 }, (_, index) => (index % 2 ? 80 : 20)))).toBeCloseTo(6);
    expect(watchabilityStars(4)).toBe("★★★★☆");
  });
});
