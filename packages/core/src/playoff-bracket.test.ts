import { describe, expect, it } from "vitest";
import { bracketMatchups, bracketResults, isCompleteBracket, isCompleteField, parseBracketScoring, rankBrackets, sanitizePicks, scoreBracket, type BracketPicks, type FieldSeed, type PostseasonGame } from "./playoff-bracket";

// 2024 season playoffs (Super Bowl LIX): real seeds and results.
const AFC = ["KC", "BUF", "BAL", "HOU", "LAC", "PIT", "DEN"];
const NFC = ["DET", "PHI", "TB", "LAR", "MIN", "WAS", "GB"];
const FIELD: FieldSeed[] = [...AFC.map((teamId, i) => ({ teamId, conference: "AFC" as const, seed: i + 1 })), ...NFC.map((teamId, i) => ({ teamId, conference: "NFC" as const, seed: i + 1 }))];
let day = 0;
const game = (home: string, away: string, homeScore: number, awayScore: number): PostseasonGame => ({ homeTeamId: home, awayTeamId: away, homeScore, awayScore, final: true, scheduledAt: new Date(Date.UTC(2025, 0, 11 + day++)) });
const RESULTS = [
  game("BUF", "DEN", 31, 7), game("BAL", "PIT", 28, 14), game("HOU", "LAC", 32, 12), game("PHI", "GB", 22, 10), game("TB", "WAS", 20, 23), game("LAR", "MIN", 27, 9),
  game("KC", "HOU", 23, 14), game("BUF", "BAL", 27, 25), game("PHI", "LAR", 28, 22), game("DET", "WAS", 31, 45),
  game("KC", "BUF", 32, 29), game("PHI", "WAS", 55, 23),
  game("KC", "PHI", 22, 40),
];
const PERFECT: BracketPicks = {
  "AFC-WC1": "BUF", "AFC-WC2": "BAL", "AFC-WC3": "HOU", "NFC-WC1": "PHI", "NFC-WC2": "WAS", "NFC-WC3": "LAR",
  "AFC-DIV1": "KC", "AFC-DIV2": "BUF", "NFC-DIV1": "WAS", "NFC-DIV2": "PHI", "AFC-CONF": "KC", "NFC-CONF": "PHI", SB: "PHI",
};

describe("bracket structure", () => {
  it("knows a complete field", () => {
    expect(isCompleteField(FIELD)).toBe(true);
    expect(isCompleteField(FIELD.slice(1))).toBe(false);
  });

  it("reseeds the Divisional round from each entry's own Wild Card picks", () => {
    const m = bracketMatchups(FIELD, PERFECT);
    expect(m["AFC-WC1"]).toEqual(["BUF", "DEN"]);
    expect(m["AFC-DIV1"]).toEqual(["KC", "HOU"]);
    expect(m["AFC-DIV2"]).toEqual(["BUF", "BAL"]);
    expect(m["NFC-DIV1"]).toEqual(["DET", "WAS"]);
    expect(m["NFC-DIV2"]).toEqual(["PHI", "LAR"]);
    expect(m.SB).toEqual(["KC", "PHI"]);
    const upsets = bracketMatchups(FIELD, { "AFC-WC1": "DEN", "AFC-WC2": "PIT", "AFC-WC3": "LAC" });
    expect(upsets["AFC-DIV1"]).toEqual(["KC", "DEN"]);
    expect(upsets["AFC-DIV2"]).toEqual(["LAC", "PIT"]);
    expect(bracketMatchups(FIELD, { "AFC-WC1": "BUF" })["AFC-DIV1"]).toEqual(["KC", null]);
  });

  it("drops picks that an earlier change knocked out", () => {
    const changed = sanitizePicks(FIELD, { ...PERFECT, "AFC-WC3": "LAC" });
    expect(changed["AFC-DIV1"]).toBe("KC");
    expect(changed["AFC-DIV2"]).toBe("BUF");
    expect(sanitizePicks(FIELD, { ...PERFECT, "AFC-WC1": "DEN" })).not.toHaveProperty("AFC-DIV2");
    expect(sanitizePicks(FIELD, { ...PERFECT, SB: "DAL" })).not.toHaveProperty("SB");
    expect(isCompleteBracket(FIELD, PERFECT)).toBe(true);
    expect(isCompleteBracket(FIELD, { ...PERFECT, SB: undefined })).toBe(false);
  });
});

describe("scoring", () => {
  const results = bracketResults(FIELD, RESULTS);

  it("reads rounds from the order of each team's wins", () => {
    expect([...results.won.get("PHI")!]).toEqual(["WC", "DIV", "CONF", "SB"]);
    expect([...results.won.get("KC")!]).toEqual(["DIV", "CONF"]);
    expect(results.eliminated.has("DET")).toBe(true);
    expect(results.champion).toBe("PHI");
    expect(results.superBowlTotal).toBe(62);
  });

  it("scores 1-2-4-8 and keeps max points honest", () => {
    expect(scoreBracket(PERFECT, results)).toEqual({ points: 6 + 8 + 8 + 8, maxPoints: 30, correct: 13, decided: 13 });
    const chalk: BracketPicks = { ...PERFECT, "NFC-WC2": "TB", "NFC-DIV1": "DET", "NFC-CONF": "DET", SB: "DET" };
    expect(scoreBracket(chalk, results).points).toBe(5 + 6 + 4);
    const early = bracketResults(FIELD, RESULTS.slice(0, 6));
    expect(scoreBracket(chalk, early)).toEqual({ points: 5, maxPoints: 5 + 8 + 8 + 8, correct: 5, decided: 6 });
    expect(scoreBracket(PERFECT, results, parseBracketScoring({ WC: 2, DIV: 3, CONF: 5, SB: 10 })).points).toBe(12 + 12 + 10 + 10);
  });

  it("ranks by points, then the Super Bowl total guess", () => {
    const ranked = rankBrackets([
      { id: "a", picks: PERFECT, tiebreaker: 50 },
      { id: "b", picks: PERFECT, tiebreaker: 60 },
      { id: "c", picks: { ...PERFECT, SB: "KC" }, tiebreaker: 62 },
    ], results);
    expect(ranked.map((row) => [row.entry.id, row.rank])).toEqual([["b", 1], ["a", 2], ["c", 3]]);
  });

  it("falls back to default points for invalid scoring", () => {
    expect(parseBracketScoring({ WC: -1, DIV: "x", CONF: 6.5, SB: 20 })).toEqual({ WC: 1, DIV: 2, CONF: 4, SB: 20 });
  });
});
