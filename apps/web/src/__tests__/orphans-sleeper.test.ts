import { describe, expect, it } from "vitest";
import { findOrphanRosterIds, parseSleeperLeagueId } from "@/lib/orphans/sleeper";

describe("Sleeper orphan helpers", () => {
  it("reads a league id from a plain number or a sleeper link", () => {
    expect(parseSleeperLeagueId("1234567890123")).toBe("1234567890123");
    expect(parseSleeperLeagueId("https://sleeper.com/leagues/1234567890123/team")).toBe("1234567890123");
    expect(parseSleeperLeagueId("not a league")).toBeNull();
    expect(parseSleeperLeagueId("123")).toBeNull();
  });

  it("finds rosters without an owner", () => {
    expect(findOrphanRosterIds([
      { roster_id: 1, owner_id: "111" },
      { roster_id: 2, owner_id: null },
      { roster_id: 3 },
      { roster_id: 4, owner_id: "" },
    ])).toEqual([2, 3, 4]);
  });
});
