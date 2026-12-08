import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseScoreboard, parseSummary, scoreboardDatesFor } from "./espn-live";

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));

describe("ESPN scoreboard parser", () => {
  it("extracts event ids, kickoff, teams and TV listings", () => {
    const events = parseScoreboard(fixture("espn-scoreboard.json"));
    expect(events.length).toBeGreaterThan(0);
    const first = events[0]!;
    expect(first.eventId).toMatch(/^\d+$/);
    expect(first.homeName).toMatch(/\w+ \w+/);
    expect(first.broadcast).toBe("CBS");
    expect(["pre", "in", "post"]).toContain(first.state);
  });

  it("reads points per quarter for squares pools", () => {
    const [saintsBengals, giantsColts] = parseScoreboard(fixture("espn-scoreboard.json"));
    expect(saintsBengals!.lines).toEqual({ home: [6, 3, 3, 7], away: [0, 0, 3, 6] });
    expect(giantsColts!.lines).toEqual({ home: [7, 16, 0, 7], away: [6, 14, 0, 14] });
  });

  it("reads live situations with yard line measured from the home goal line", () => {
    const live = parseScoreboard({ events: [{ id: "1", competitions: [{ date: "2026-12-06T18:00Z", status: { type: { state: "in" }, period: 3, displayClock: "8:42" }, competitors: [
      { homeAway: "home", score: "17", team: { id: "4", displayName: "Cincinnati Bengals" } }, { homeAway: "away", score: "10", team: { id: "18", displayName: "New Orleans Saints" } }],
      situation: { down: 3, distance: 7, yardLine: 70, possession: "18", downDistanceText: "3rd & 7 at NO 30", isRedZone: false, lastPlay: { text: "Pass incomplete", probability: { homeWinPercentage: 0.61 } } } }] }] });
    expect(live[0]).toMatchObject({ homeScore: 17, awayScore: 10, period: 3, clock: "8:42" });
    expect(live[0]!.situation).toMatchObject({ down: 3, distance: 7, ballOnHomeYard: 70, possessionEspnId: "18", homeWinPct: 0.61, lastPlayText: "Pass incomplete" });
  });

  it("skips malformed events", () => {
    expect(parseScoreboard({ events: [{ id: "x" }, null, "bad"] })).toEqual([]);
    expect(parseScoreboard(null)).toEqual([]);
  });
});

describe("ESPN backfill dates", () => {
  it("includes the Eastern date of night games that start after midnight UTC", () => {
    expect(scoreboardDatesFor([new Date("2026-11-27T01:20:00Z"), new Date("2026-11-30T18:00:00Z"), new Date("2026-11-30T21:25:00Z")])).toEqual(["20261126", "20261127", "20261129", "20261130"]);
    expect(scoreboardDatesFor([])).toEqual([]);
  });
});

describe("ESPN summary parser", () => {
  it("returns plays, a downsampled win probability series and key team stats", () => {
    const summary = parseSummary(fixture("espn-summary.json"), 10);
    expect(summary.homeEspnId).toBe("4");
    expect(summary.plays.length).toBeGreaterThan(0);
    expect(summary.plays[0]).toMatchObject({ period: 1, type: expect.any(String), text: expect.stringContaining("kicks") });
    expect(summary.winProbability.length).toBeLessThanOrEqual(11);
    expect(summary.winProbability[0]!.homeWinPct).toBeGreaterThan(0);
    expect(summary.teamStats.home["Total Yards"]).toBeDefined();
    expect(summary.teamStats.away["Total Yards"]).toBeDefined();
    expect(summary.lastPlay?.ballOnHomeYard).toEqual(expect.any(Number));
  });
});
