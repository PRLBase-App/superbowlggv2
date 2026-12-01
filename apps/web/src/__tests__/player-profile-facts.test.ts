import { describe, expect, it } from "vitest";
import { observedProfileHeight, observedRosterStatus } from "../lib/player-profile-facts";

describe("Observed player profile facts", () => {
  it("does not invent a unit for legacy numeric heights", () => {
    for (const value of [null, "", "10", "76", "0", "unknown"]) expect(observedProfileHeight(value)).toBeNull();
  });
  it("preserves recognized measurements without changing their values", () => {
    for (const value of ["6-2", "6-02", "6'2\"", "188 cm", "1.88 m", "74 in", "6 feet"]) {
      expect(observedProfileHeight(value)).toBe(value);
    }
    expect(observedProfileHeight("6-14")).toBeNull();
  });
  it("does not confuse player unit labels with roster status", () => {
    for (const value of [null, "", "Offense", "Defense", "Special teams", "SPECIAL_TEAMS"]) {
      expect(observedRosterStatus(value)).toBeNull();
    }
    for (const value of ["ACT", "IR", "PUP", "OUT", "Active", "Practice squad"]) {
      expect(observedRosterStatus(value)).toBe(value);
    }
    expect(observedRosterStatus("A01")).toBe("Active");
    expect(observedRosterStatus("R04")).toBe("Reserve");
    expect(observedRosterStatus("P01")).toBe("Practice squad");
  });
});
