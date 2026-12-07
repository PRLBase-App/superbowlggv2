import { describe, expect, it, vi } from "vitest";

vi.mock("@sbgg/db", () => ({ prisma: {} }));
const { boardWeek, parseEspnStandings, teamRatings } = await import("./playoff-odds");

describe("playoff odds inputs", () => {
  it("reads ESPN clinch markers and seeds", () => {
    const body = { children: [{ standings: { entries: [
      { team: { displayName: "Tennessee Titans" }, stats: [{ name: "clincher", displayValue: "e" }, { name: "playoffSeed", value: 14 }] },
      { team: { displayName: "Buffalo Bills" }, stats: [{ name: "clincher", displayValue: "y" }, { name: "playoffSeed", value: 1 }] },
      { team: { displayName: "Dallas Cowboys" }, stats: [{ name: "playoffSeed", value: 10 }] },
      { team: {}, stats: [] },
    ] } }] };
    expect(parseEspnStandings(body)).toEqual([
      { name: "Tennessee Titans", clincher: "e", seed: 14 },
      { name: "Buffalo Bills", clincher: "y", seed: 1 },
      { name: "Dallas Cowboys", clincher: null, seed: 10 },
    ]);
    expect(parseEspnStandings(null)).toEqual([]);
  });

  it("shrinks small samples, caps blowouts and limits ratings", () => {
    const teams = [{ id: "A" }, { id: "B" }, { id: "C" }];
    const ratings = teamRatings(teams, [
      { homeTeamId: "A", awayTeamId: "B", homeScore: 56, awayScore: 0 },
      { homeTeamId: "A", awayTeamId: "B", homeScore: 20, awayScore: 17 },
    ]);
    // A: capped margins 24 + 3 over 2 games = 13.5/game, shrunk by 2/7.
    expect(ratings.get("A")).toBeCloseTo(13.5 * (2 / 7), 5);
    expect(ratings.get("B")).toBeCloseTo(-13.5 * (2 / 7), 5);
    expect(ratings.get("C")).toBe(0);
  });
});

describe("boardWeek", () => {
  it("stays on the current week while most of its games are open", () => {
    expect(boardWeek([...Array(10).fill({ week: 14 }), ...Array(16).fill({ week: 15 })])).toBe(14);
  });
  it("moves to the next slate when only Monday night is left", () => {
    expect(boardWeek([{ week: 14 }, ...Array(16).fill({ week: 15 })])).toBe(15);
  });
  it("keeps the last week when nothing follows", () => {
    expect(boardWeek([{ week: 18 }, { week: 18 }])).toBe(18);
  });
});
