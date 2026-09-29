import { describe, expect, it } from "vitest";
import { selectEditorialPlays } from "./editorial";

describe("editorial play evidence", () => {
  it("keeps verified scoring changes even when many ordinary plays are omitted", () => {
    const ordinary = Array.from({ length: 100 }, (_, index) => ({ type: "run", description: `Run ${index}`, homeScore: 0, awayScore: 0 }));
    const touchdown = { type: "pass", description: "Touchdown pass", homeScore: 7, awayScore: 0 };
    const interception = { type: "interception", description: "Interception", homeScore: 7, awayScore: 0 };
    const fieldGoal = { type: "field_goal", description: "Field goal is good", homeScore: 7, awayScore: 3 };
    const selected = selectEditorialPlays([...ordinary, touchdown, interception, fieldGoal]);
    expect(selected).toEqual([touchdown, interception, fieldGoal]);
  });
});
