import { describe, it, expect, vi, beforeEach } from "vitest";
import { sumObserved, observedStat, playoffPicture, type PlayoffTeam } from "@sbgg/core";
import { currentNflSeasonYear } from "@/lib/season";

const db = vi.hoisted(() => ({ player: { count: vi.fn(), findUnique: vi.fn() }, team: { findUnique: vi.fn() }, season: { findFirst: vi.fn() } }));
vi.mock("@sbgg/db", () => ({ prisma: db }));
vi.mock("@sbgg/gamification", () => ({ trendingScore: vi.fn() }));
import { getPlayer, getTeam } from "@/lib/data";

beforeEach(() => {
  vi.clearAllMocks();
  db.player.count.mockResolvedValue(1);
});
describe("observed statistics", () => {
  it("preserves genuine zero and does not manufacture absent or partial totals", () => {
    expect(sumObserved([])).toBeNull();
    expect(sumObserved([null, 0])).toBeNull();
    expect(sumObserved([0, 0])).toBe(0);
    expect(sumObserved([100, 25])).toBe(125);
    expect(sumObserved([100, NaN])).toBeNull();
    expect(observedStat(null)).toBe("—");
    expect(observedStat(0)).toBe("0");
  });
  it("aggregates a full season beyond the first ten game records", () => {
    expect(sumObserved(Array.from({ length: 17 }, () => 100))).toBe(1700);
  });
  it("scopes player queries to completed games in the requested season and phase", async () => {
    await getPlayer("test-player", 2025, "POST");
    const query = db.player.findUnique.mock.calls[0]![0];
    expect(query.include.gameStats.where.game).toEqual({ season: { year: 2025, league: { slug: "NFL" } }, seasonType: "POST", status: "FINAL" });
    expect(query.include.gameStats.take).toBeUndefined();
  });
  it("never chooses an arbitrary historical team standing", async () => {
    db.season.findFirst.mockResolvedValue({ id: "current" });
    await getTeam("cleveland-browns");
    expect(db.team.findUnique.mock.calls[0]![0].include.standings.where).toEqual({ seasonId: "current" });
    expect(db.team.findUnique.mock.calls[0]![0].include.players.where).toEqual({ rosterSeason: currentNflSeasonYear() });
  });
  it("uses unstamped roster associations only during the first migration sync", async () => {
    db.season.findFirst.mockResolvedValue({ id: "current", year: currentNflSeasonYear() });
    db.player.count.mockResolvedValue(0);
    await getTeam("cleveland-browns");
    expect(db.team.findUnique.mock.calls[0]![0].include.players.where).toEqual({ rosterSeason: null });
  });
});

describe("conservative playoff picture", () => {
  const team = (id: string, division: string, wins: number, losses: number): PlayoffTeam => ({ id, conference: "NFC", division, wins, losses, ties: 0 });
  it("places all four division winners ahead of wildcards with better records", () => {
    const teams = [team("a", "East", 12, 5), team("b", "North", 11, 6), team("c", "South", 8, 9), team("d", "West", 10, 7), team("e", "East", 11, 6), team("f", "North", 10, 7), team("g", "West", 9, 8)];
    expect(playoffPicture(teams, []).map(s => s.candidates)).toEqual([["a"], ["b"], ["d"], ["c"], ["e"], ["f"], ["g"]]);
  });
  it("does not invent a division winner when the tiebreaker inputs are missing", () => {
    const teams = [team("a", "East", 2, 0), team("b", "East", 2, 0), team("c", "North", 1, 1), team("d", "South", 1, 1), team("e", "West", 1, 1)];
    expect(playoffPicture(teams, [])[0]?.reason).toContain("not fully resolved");
    expect(playoffPicture(teams, [])[0]?.candidates).toEqual(expect.arrayContaining(["a", "b"]));
  });
  it("rejects incomplete conference/division topology", () => {
    expect(playoffPicture([team("a", "East", 2, 0)], [])).toEqual([]);
  });
});
