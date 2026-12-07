import { describe, expect, it, vi } from "vitest";

vi.mock("@sbgg/db", () => ({ prisma: {} }));
const { parseEspnStandings, teamRatings } = await import("./playoff-odds");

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
