import { describe, expect, it, vi } from "vitest";

vi.mock("@sbgg/db", () => ({ prisma: {}, Prisma: {} }));

import { isCompleteField } from "@sbgg/core";
import { fieldFromStandings } from "./playoff-field";
import { reminderStage } from "./pool-reminders";

const conferences = { AFC: ["Kansas City Chiefs", "Buffalo Bills", "Baltimore Ravens", "Houston Texans", "Los Angeles Chargers", "Pittsburgh Steelers", "Denver Broncos", "Miami Dolphins"], NFC: ["Detroit Lions", "Philadelphia Eagles", "Tampa Bay Buccaneers", "Los Angeles Rams", "Minnesota Vikings", "Washington Commanders", "Green Bay Packers", "Seattle Seahawks"] };
const teams = Object.entries(conferences).flatMap(([conference, names]) => names.map((name) => ({ id: name.split(" ").at(-1)!.toLowerCase(), name, conference })));

describe("playoff field from ESPN standings", () => {
  it("keeps seeds 1–7 per conference and maps names to team ids", () => {
    const rows = Object.values(conferences).flatMap((names) => names.map((name, index) => ({ name, clincher: null, seed: index + 1 })));
    const field = fieldFromStandings(rows, teams);
    expect(field).toHaveLength(14);
    expect(isCompleteField(field)).toBe(true);
    expect(field[0]).toEqual({ teamId: "chiefs", conference: "AFC", seed: 1 });
    expect(field.find((row) => row.conference === "NFC" && row.seed === 7)?.teamId).toBe("packers");
    expect(field.some((row) => row.teamId === "dolphins" || row.teamId === "seahawks")).toBe(false);
  });

  it("ignores unknown teams, missing seeds and duplicate seeds", () => {
    const field = fieldFromStandings([
      { name: "Kansas City Chiefs", clincher: "z", seed: 1 },
      { name: "Buffalo Bills", clincher: null, seed: 1 },
      { name: "Nowhere Nomads", clincher: null, seed: 2 },
      { name: "Baltimore Ravens", clincher: null, seed: null },
    ], teams);
    expect(field).toEqual([{ teamId: "chiefs", conference: "AFC", seed: 1 }]);
    expect(isCompleteField(field)).toBe(false);
  });
});

describe("pool reminder stages", () => {
  const lock = new Date("2027-01-09T21:30:00Z");
  const before = (hours: number) => new Date(lock.getTime() - hours * 3_600_000);
  it("sends a day-ahead and a two-hour reminder, nothing else", () => {
    expect(reminderStage(lock, before(30))).toBeNull();
    expect(reminderStage(lock, before(24))).toBe("24h");
    expect(reminderStage(lock, before(3))).toBe("24h");
    expect(reminderStage(lock, before(2))).toBe("2h");
    expect(reminderStage(lock, before(0.25))).toBe("2h");
    expect(reminderStage(lock, lock)).toBeNull();
  });
});
