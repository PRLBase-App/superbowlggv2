import { describe, expect, it, vi } from "vitest";

vi.mock("@sbgg/db", () => ({ prisma: {}, Prisma: {} }));

const { draftErrors, easternDate, scoringEvents, writePreview, writeRecap } = await import("./editorial-writer");

type Bundle = Parameters<typeof writeRecap>[0];

const home = { id: "team-home", name: "Philadelphia Eagles", slug: "philadelphia-eagles" };
const away = { id: "team-away", name: "San Francisco 49ers", slug: "san-francisco-49ers" };

function bundle(overrides: Partial<Bundle> = {}): Bundle {
  const plays = [
    { id: "2026_13_SF_PHI:10", sequence: 10, quarter: 1, clock: "10:00", description: "J.Hurts pass to A.Brown for 12 yards, TOUCHDOWN", homeScore: 6, awayScore: 0, observedAt: "2026-11-30T18:20:00Z", source: "nflverse" },
    { id: "2026_13_SF_PHI:11", sequence: 11, quarter: 1, clock: "10:00", description: "J.Elliott extra point is GOOD", homeScore: 7, awayScore: 0, observedAt: "2026-11-30T18:20:00Z", source: "nflverse" },
    { id: "2026_13_SF_PHI:40", sequence: 40, quarter: 2, clock: "0:03", description: "J.Moody 47 yard field goal is GOOD", homeScore: 7, awayScore: 3, observedAt: "2026-11-30T19:10:00Z", source: "nflverse" },
    { id: "2026_13_SF_PHI:90", sequence: 90, quarter: 4, clock: "2:00", description: "S.Barkley 3 yard run, TOUCHDOWN", homeScore: 13, awayScore: 3, observedAt: "2026-11-30T20:40:00Z", source: "nflverse" },
    { id: "2026_13_SF_PHI:91", sequence: 91, quarter: 4, clock: "2:00", description: "TWO-POINT CONVERSION ATTEMPT succeeds", homeScore: 15, awayScore: 3, observedAt: "2026-11-30T20:40:00Z", source: "nflverse" },
  ];
  const facts = [
    { id: "game.kickoff", value: "2026-11-30T18:00:00.000Z", source: "s", observedAt: "x" },
    { id: "game.kickoffEastern", value: "Sunday, November 30, 2026 at 1:00 PM EST", source: "s", observedAt: "x" },
    { id: "game.week", value: 13, source: "s", observedAt: "x" },
    { id: "game.home", value: home.name, source: "s", observedAt: "x" },
    { id: "game.away", value: away.name, source: "s", observedAt: "x" },
    { id: "game.homeScore", value: 15, source: "s", observedAt: "x" },
    { id: "game.awayScore", value: 3, source: "s", observedAt: "x" },
    { id: "team.team-home.yards", value: 402, source: "s", observedAt: "x" },
    { id: "team.team-home.turnovers", value: 1, source: "s", observedAt: "x" },
    { id: "team.team-away.yards", value: 251, source: "s", observedAt: "x" },
    { id: "team.team-away.turnovers", value: 3, source: "s", observedAt: "x" },
    { id: "player.p1.name", value: "Jalen Hurts", source: "s", observedAt: "x" },
    { id: "player.p1.passingYards", value: 281, source: "s", observedAt: "x" },
    { id: "player.p2.name", value: "Saquon Barkley", source: "s", observedAt: "x" },
    { id: "player.p2.rushingYards", value: 122, source: "s", observedAt: "x" },
    ...plays.flatMap((play) => [
      { id: `play.${play.id}.homeScore`, value: play.homeScore, source: "nflverse", observedAt: "x" },
      { id: `play.${play.id}.awayScore`, value: play.awayScore, source: "nflverse", observedAt: "x" },
    ]),
  ];
  return {
    gameId: "game-1", season: 2026, status: "FINAL", teams: { home, away }, kickoff: "2026-11-30T18:00:00.000Z",
    recentGames: [], plays, fullPlayCount: plays.length, playsAvailable: true, boxScoreAvailable: true,
    sources: [{ title: "Superbowl.gg game center", url: "https://superbowl.gg/games/game-1" }, { title: "nflverse data releases", url: "https://github.com/nflverse/nflverse-data/releases" }],
    facts,
    ...overrides,
  } as Bundle;
}

describe("data-driven editorial writer", () => {
  it("folds conversions into touchdowns and labels field goals", () => {
    const events = scoringEvents(bundle().plays);
    expect(events.map((event) => [event.team, event.label, event.away, event.home])).toEqual([
      ["home", "touchdown (extra point good)", 0, 7],
      ["away", "field goal", 3, 7],
      ["home", "touchdown and two-point conversion", 3, 15],
    ]);
  });

  it("counts a corrected score only once", () => {
    const play = (id: string, homeScore: number, awayScore: number, description = "") => ({ id, sequence: 1, quarter: 2, clock: null, description, homeScore, awayScore, observedAt: "x", source: "nflverse" });
    const events = scoringEvents([play("a:1", 0, 3, "field goal is GOOD"), play("a:2", 0, 0), play("a:3", 0, 3, "field goal is GOOD"), play("a:4", 0, 6, "field goal is GOOD")] as never);
    expect(events.map((event) => [event.label, event.away])).toEqual([["field goal", 3], ["field goal", 6]]);
  });

  it("writes a recap that passes the production editorial validation", () => {
    const value = bundle();
    const draft = writeRecap(value)!;
    expect(draft.title).toBe("Philadelphia Eagles beat San Francisco 49ers 15-3: Week 13 recap");
    expect(draft.slug).toBe("san-francisco-49ers-at-philadelphia-eagles-recap-2026-11-30");
    expect(draft.body).toContain("Passing: Jalen Hurts, 281 yards.");
    expect(draft.body).toContain("](/games/game-1)");
    expect(draftErrors(draft, value, "RECAP")).toEqual([]);
  });

  it("refuses recaps without final data and previews after kickoff", () => {
    expect(writeRecap(bundle({ status: "LIVE" }))).toBeNull();
    expect(writeRecap(bundle({ playsAvailable: false, boxScoreAvailable: false }))).toBeNull();
    const scheduled = bundle({ status: "SCHEDULED", kickoff: "2026-12-07T18:00:00.000Z" });
    expect(writePreview(scheduled, new Date("2026-12-08T00:00:00Z"))).toBeNull();
  });

  it("writes a preview with records and a responsible-gaming link that passes validation", () => {
    const standings = [home, away].flatMap((team, index) => ["wins", "losses", "ties", "pointsFor", "pointsAgainst"].map((key, k) => ({ id: `standing.${team.id}.${key}`, value: [[9, 3, 0, 310, 220], [8, 4, 0, 300, 250]][index]![k]!, source: "standings", observedAt: "x" })));
    const value = bundle({ status: "SCHEDULED", kickoff: "2026-12-07T18:00:00.000Z", facts: [...bundle().facts.filter((item) => item.id.startsWith("game.") && !item.id.endsWith("Score")), ...standings] });
    const draft = writePreview(value, new Date("2026-12-01T00:00:00Z"))!;
    expect(draft.body).toContain("9-3, with 310 points scored and 220 allowed");
    expect(draft.body).toContain("/responsible-gaming");
    expect(draftErrors(draft, value, "PREVIEW")).toEqual([]);
  });

  it("flags an uncited number like the external-writer validation does", () => {
    const value = bundle();
    const draft = writeRecap(value)!;
    expect(draftErrors({ ...draft, body: `${draft.body}\nThe defense recorded 5 sacks.` }, value, "RECAP").some((error) => error.includes("Number 5"))).toBe(true);
  });

  it("dates slugs in Eastern time", () => {
    expect(easternDate("2026-12-01T01:15:00.000Z")).toBe("2026-11-30");
  });
});
