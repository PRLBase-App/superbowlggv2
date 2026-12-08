import { describe, expect, it, vi } from "vitest";

vi.mock("@sbgg/db", () => ({ prisma: {}, Prisma: {} }));

import { injuryChanges, isCloseGame, oddsMoved, scoringAlerts, type ScoringPlay } from "./alerts";

const T0 = new Date("2026-12-07T21:00:00Z");
const play = (id: string, sequence: number, type: string, home: number, away: number, minutesAfter = 0): ScoringPlay => ({
  id, sequence, type: `SCORE:${type}`, description: `${type} play`, homeScore: home, awayScore: away, quarter: "2", clock: "5:00", createdAt: new Date(T0.getTime() + minutesAfter * 60_000),
});

describe("scoring alerts", () => {
  it("names the scorer, the kind of score and lead changes", () => {
    const alerts = scoringAlerts([
      play("a", 1, "Passing Touchdown", 7, 0),
      play("b", 2, "Field Goal Good", 7, 3),
      play("c", 3, "Rushing Touchdown", 7, 10),
      play("d", 4, "Field Goal Good", 10, 10),
    ], T0);
    expect(alerts.map((alert) => [alert.play.id, alert.scorer, alert.scoreType, alert.leadChange])).toEqual([
      ["a", "home", "td", false],
      ["b", "away", "fg", false],
      ["c", "away", "td", true],
      ["d", "home", "fg", false],
    ]);
  });

  it("skips separate conversions and plays seen before the window", () => {
    const alerts = scoringAlerts([
      play("a", 1, "Passing Touchdown", 6, 0, -30),
      play("b", 2, "Extra Point Good", 7, 0, -29),
      play("c", 3, "Rushing Touchdown", 7, 6, 1),
      play("d", 4, "Two-Point Conversion", 7, 8, 1),
    ], T0);
    expect(alerts.map((alert) => alert.play.id)).toEqual(["c"]);
  });
});

describe("game and season triggers", () => {
  it("flags one-score games late in the fourth quarter", () => {
    expect(isCloseGame({ quarter: 4, clock: "4:59", homeScore: 20, awayScore: 14 })).toBe(true);
    expect(isCloseGame({ quarter: 4, clock: "6:10", homeScore: 20, awayScore: 14 })).toBe(false);
    expect(isCloseGame({ quarter: 4, clock: "1:00", homeScore: 30, awayScore: 14 })).toBe(false);
    expect(isCloseGame({ quarter: 5, clock: "9:00", homeScore: 20, awayScore: 20 })).toBe(true);
    expect(isCloseGame({ quarter: 3, clock: "0:30", homeScore: 20, awayScore: 20 })).toBe(false);
  });

  it("reports big playoff-odds swings but not clinch or elimination", () => {
    expect(oddsMoved(0.4, 0.58)).toBe(true);
    expect(oddsMoved(0.4, 0.5)).toBe(false);
    expect(oddsMoved(0.8, 1)).toBe(false);
    expect(oddsMoved(0.2, 0)).toBe(false);
  });

  it("lists new and changed injury designations per team, worst first", () => {
    const changes = injuryChanges(
      [{ playerId: "p1", status: "QUESTIONABLE" }, { playerId: "p2", status: "OUT" }],
      [
        { playerId: "p1", teamId: "dal", status: "OUT", bodyPart: "Ankle" },
        { playerId: "p2", teamId: "dal", status: "OUT", bodyPart: "Knee" },
        { playerId: "p3", teamId: "dal", status: "QUESTIONABLE", bodyPart: null },
        { playerId: "p4", teamId: null, status: "OUT", bodyPart: null },
        { playerId: "p5", teamId: "sea", status: "DOUBTFUL", bodyPart: "Hip" },
      ],
    );
    expect(Object.fromEntries(changes)).toEqual({
      dal: [{ playerId: "p1", status: "OUT", bodyPart: "Ankle" }, { playerId: "p3", status: "QUESTIONABLE", bodyPart: null }],
      sea: [{ playerId: "p5", status: "DOUBTFUL", bodyPart: "Hip" }],
    });
  });
});
