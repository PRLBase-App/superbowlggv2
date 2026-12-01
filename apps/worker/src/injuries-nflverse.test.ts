import { describe, expect, it, vi } from "vitest";

vi.mock("@sbgg/db", () => ({ prisma: {} }));
const { latestInjuryReport } = await import("./injuries-nflverse");

const header = "season,season_type,game_type,team,week,gsis_id,position,full_name,first_name,last_name,report_primary_injury,report_secondary_injury,report_status,practice_primary_injury,practice_secondary_injury,practice_status";

describe("nflverse injury report", () => {
  it("keeps game-status designations from the latest week only", () => {
    const csv = [
      header,
      "2026,REG,REG,DAL,11,00-0033077,QB,Dak Prescott,Dak,Prescott,Ankle,,Questionable,Ankle,,Limited Participation in Practice",
      "2026,REG,REG,DAL,12,00-0033077,QB,Dak Prescott,Dak,Prescott,Ankle,,Out,Ankle,,Did Not Participate In Practice",
      "2026,REG,REG,LA,12,00-0039999,WR,Puka Nacua,Puka,Nacua,,,,Knee,,Full Participation in Practice",
      "2026,REG,REG,OAK,12,00-0038888,RB,Some Back,Some,Back,Hamstring,,doubtful,,,",
    ].join("\n");
    const report = latestInjuryReport(csv)!;
    expect(report.week).toBe(12);
    expect(report.rows).toEqual([
      { gsisId: "00-0033077", team: "DAL", week: 12, seasonType: "REG", status: "OUT", bodyPart: "Ankle", practice: "Did Not Participate In Practice" },
      { gsisId: "00-0038888", team: "LV", week: 12, seasonType: "REG", status: "DOUBTFUL", bodyPart: "Hamstring", practice: null },
    ]);
  });

  it("treats postseason weeks as newer than regular-season weeks", () => {
    const csv = [header, "2026,REG,REG,KC,18,00-0030001,QB,A,A,A,Knee,,Out,,,", "2026,POST,WC,KC,19,00-0030002,WR,B,B,B,Hip,,Questionable,,,"].join("\n");
    expect(latestInjuryReport(csv)?.seasonType).toBe("POST");
  });

  it("rejects an unexpected file layout", () => {
    expect(() => latestInjuryReport("a,b,c\n1,2,3")).toThrow("Unexpected nflverse injuries.csv header");
  });
});
