import { describe, expect, it } from "vitest";
import { playoffPicture, ratingWinProbability, simulatePlayoffOdds, type RemainingGame, type SimTeam } from "./nfl-playoffs";

function league(): SimTeam[] {
  const teams: SimTeam[] = [];
  for (const conference of ["AFC", "NFC"]) for (const division of ["East", "North", "South", "West"]) for (let i = 0; i < 4; i++) {
    teams.push({ id: `${conference}-${division}-${i}`, conference, division: `${conference} ${division}`, wins: 0, losses: 0, ties: 0 });
  }
  return teams;
}

function divisionRoundRobin(teams: SimTeam[], probability: (home: SimTeam, away: SimTeam) => number): RemainingGame[] {
  const games: RemainingGame[] = [];
  for (const home of teams) for (const away of teams) {
    if (home.id === away.id || home.division !== away.division) continue;
    games.push({ id: `${away.id}@${home.id}`, homeTeamId: home.id, awayTeamId: away.id, homeWinProbability: probability(home, away) });
  }
  return games;
}

describe("NFL season simulation", () => {
  it("fills exactly 7 seeds, 4 division titles and one top seed per conference in every run", () => {
    const teams = league();
    const result = simulatePlayoffOdds({ teams, played: [], remaining: divisionRoundRobin(teams, () => 0.5), runs: 400 });
    for (const conference of ["AFC", "NFC"]) {
      const ids = teams.filter((t) => t.conference === conference).map((t) => t.id);
      const sum = (key: "playoff" | "division" | "seed1") => ids.reduce((total, id) => total + result.odds.get(id)![key], 0);
      expect(sum("playoff")).toBeCloseTo(7, 6);
      expect(sum("division")).toBeCloseTo(4, 6);
      expect(sum("seed1")).toBeCloseTo(1, 6);
    }
  });

  it("gives a dominant team near-certain odds and shows its own game as the biggest rooting swing", () => {
    const teams = league();
    const star = "AFC-East-0";
    const remaining = divisionRoundRobin(teams, (home, away) => (home.id === star ? 0.97 : away.id === star ? 0.03 : 0.5));
    const rootingGames = remaining.filter((g) => g.homeTeamId === "AFC-East-1" || g.awayTeamId === "AFC-East-1").map((g) => g.id);
    const result = simulatePlayoffOdds({ teams, played: [], remaining, runs: 600, rootingGames });
    expect(result.odds.get(star)!.playoff).toBeGreaterThan(0.97);
    const impacts = result.rooting.get("AFC-East-1")!;
    expect(impacts.length).toBeGreaterThan(0);
    expect([impacts[0]!.winnerId, impacts[0]!.loserId]).toContain("AFC-East-1");
    expect(impacts[0]!.winnerId).toBe("AFC-East-1");
  });

  it("is reproducible for the same seed", () => {
    const teams = league();
    const remaining = divisionRoundRobin(teams, () => 0.5);
    const a = simulatePlayoffOdds({ teams, played: [], remaining, runs: 100, seed: 7 });
    const b = simulatePlayoffOdds({ teams, played: [], remaining, runs: 100, seed: 7 });
    expect([...a.odds.values()].map((o) => o.playoff)).toEqual([...b.odds.values()].map((o) => o.playoff));
  });

  it("maps rating gaps to sensible win probabilities", () => {
    expect(ratingWinProbability(0, 0)).toBeGreaterThan(0.5);
    expect(ratingWinProbability(0, 0)).toBeLessThan(0.6);
    expect(ratingWinProbability(10, -10)).toBeGreaterThan(0.9);
    expect(ratingWinProbability(-30, 30)).toBe(0.03);
  });

  it("leaves unresolved ties alone without a resolver", () => {
    const teams = league();
    // Nobody has played: every division is tied and nothing may be invented.
    const slots = playoffPicture(teams.filter((t) => t.conference === "AFC"), []);
    expect(slots[0]!.candidates.length).toBeGreaterThan(1);
  });
});

describe("rooting filter", () => {
  it("drops games between two teams of the other conference", () => {
    const teams = league();
    const remaining = divisionRoundRobin(teams, () => 0.5);
    const afcOnly = remaining.find((g) => g.homeTeamId.startsWith("AFC"))!;
    const result = simulatePlayoffOdds({ teams, played: [], remaining, runs: 400, rootingGames: [afcOnly.id] });
    expect(result.rooting.get("NFC-East-1")).toEqual([]);
    // The teams playing always see their own game.
    expect(result.rooting.get(afcOnly.homeTeamId)).toHaveLength(1);
  });
});
