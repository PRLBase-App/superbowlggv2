import { describe, expect, it } from "vitest";
import { fitDescription, fitTitle } from "@/lib/seo-titles";

describe("search snippet fitting", () => {
  it("drops the least important trailing parts until the title fits", () => {
    expect(fitTitle(["Commanders vs Vikings (Dec 27): Odds, Prediction", " & TV Channel", " · Vikings 61%"])).toBe("Commanders vs Vikings (Dec 27): Odds, Prediction & TV Channel");
    expect(fitTitle(["Chiefs vs Rams (Dec 3): Odds, Prediction", " & TV Channel", " · Chiefs 56%"])).toBe("Chiefs vs Rams (Dec 3): Odds, Prediction & TV Channel");
    expect(fitTitle(["Jets vs Bills (Dec 3): Odds", " · Bills 71%"])).toBe("Jets vs Bills (Dec 3): Odds · Bills 71%");
    expect(fitTitle(["A very long base title that alone is already longer than sixty-two characters", " extra"])).toBe("A very long base title that alone is already longer than sixty-two characters");
    expect(fitTitle(["Base", null, false, " tail"])).toBe("Base tail");
  });

  it("trims descriptions on a word boundary", () => {
    const text = `${"word ".repeat(40)}end`;
    const fitted = fitDescription(text);
    expect(fitted.length).toBeLessThanOrEqual(158);
    expect(fitted.endsWith("…")).toBe(true);
    expect(fitted).not.toMatch(/ …$/);
    expect(fitDescription("short")).toBe("short");
  });
});
