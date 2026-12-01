import { describe, expect, it } from "vitest";
import { classifyFuturesEvent, yesPrice } from "./futures-markets";

describe("futures market classification", () => {
  it("recognises the season-long markets we map", () => {
    expect(classifyFuturesEvent("Pro Football: 2027 Champion")).toEqual({ kind: "CHAMPION", scope: null });
    expect(classifyFuturesEvent("Pro Football: 2027 NFC Champion ")).toEqual({ kind: "CONFERENCE", scope: "NFC" });
    expect(classifyFuturesEvent("Pro Football: NFC West Champion  ")).toEqual({ kind: "DIVISION", scope: "NFC West" });
    expect(classifyFuturesEvent("Pro Football: Team to Make Postseason")).toEqual({ kind: "POSTSEASON", scope: null });
    expect(classifyFuturesEvent("Pro Football: 2026 MVP Winner")).toEqual({ kind: "MVP", scope: null });
  });

  it("ignores unrelated NFL events", () => {
    expect(classifyFuturesEvent("Who will attend Taylor Swift and Travis Kelce's wedding?")).toBeNull();
    expect(classifyFuturesEvent("Pro Football: 2026 Regular Season Win Totals")).toBeNull();
  });

  it("reads the Yes price defensively", () => {
    expect(yesPrice('["0.745", "0.255"]')).toBe(0.745);
    expect(yesPrice(null)).toBeNull();
    expect(yesPrice("not json")).toBeNull();
    expect(yesPrice('["1.5", "0"]')).toBeNull();
  });
});
