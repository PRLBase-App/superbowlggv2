import { describe, expect, it } from "vitest";
import { matchesTeamName, parseSportsScore } from "./sports-live";

describe("Polymarket sports score parsing", () => {
  const live = { gameId: 1234567, leagueAbbreviation: "nfl", homeTeam: "Seattle Seahawks", awayTeam: "New England Patriots", score: "10-17", period: "Q3", elapsed: "08:24", live: true, ended: false, last_update: "2026-09-28T10:00:00.000Z" };

  it("extracts only observed score, period, clock and source time", () => {
    expect(parseSportsScore(live)).toMatchObject({ providerId: "1234567", homeScore: 17, awayScore: 10, quarter: 3, clock: "08:24", status: "LIVE" });
    expect(parseSportsScore({ ...live, ended: true, live: false })?.status).toBe("FINAL");
  });

  it("keeps an observed away-home score aligned with the actual home team", () => {
    // Recorded PHI at CHI progression ended 7-27; authoritative game result is CHI 27, PHI 7.
    expect(parseSportsScore({ ...live, gameId: 19501, homeTeam: "Chicago Bears", awayTeam: "Philadelphia Eagles", score: "7-27" }))
      .toMatchObject({ providerId: "19501", homeScore: 27, awayScore: 7 });
  });

  it("rejects other leagues, invalid scores and non-live updates", () => {
    expect(parseSportsScore({ ...live, leagueAbbreviation: "nba" })).toBeNull();
    expect(parseSportsScore({ ...live, score: "unknown" })).toBeNull();
    expect(parseSportsScore({ ...live, live: false })).toBeNull();
  });

  it("matches full and short team names without guessing ambiguous games", () => {
    const bears = { name: "Chicago Bears", shortName: "Bears", abbreviation: "CHI", city: "Chicago" };
    expect(matchesTeamName("Chicago Bears", bears)).toBe(true);
    expect(matchesTeamName("Bears", bears)).toBe(true);
    expect(matchesTeamName("CHI", bears)).toBe(true);
    expect(matchesTeamName("Eagles", bears)).toBe(false);
  });
});
