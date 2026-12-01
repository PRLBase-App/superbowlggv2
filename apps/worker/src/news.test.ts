import { describe, expect, it } from "vitest";
import { matchNewsTeam } from "./news";

const teams = [
  { id: "kc", name: "Kansas City Chiefs", shortName: "Chiefs", abbreviation: "KC" },
  { id: "phi", name: "Philadelphia Eagles", shortName: "Eagles", abbreviation: "PHI" },
];

describe("matchNewsTeam", () => {
  it("matches a complete franchise nickname", () => {
    expect(matchNewsTeam("Chiefs prepare for a new season", teams)).toBe("kc");
  });

  it("matches an unambiguous three-character abbreviation", () => {
    expect(matchNewsTeam("PHI updates its training camp roster", teams)).toBe("phi");
  });

  it("does not match short abbreviations or substrings", () => {
    expect(matchNewsTeam("The kickoff plan is official", teams)).toBeNull();
    expect(matchNewsTeam("Seahawks announce a transaction", teams)).toBeNull();
  });
});

describe("parseEspnNewsJson", () => {
  it("keeps headline, summary, link and team tags from ESPN's news JSON", async () => {
    const { parseEspnNewsJson } = await import("./news");
    const items = parseEspnNewsJson({ articles: [
      { headline: "Chuba Hubbard runs away from Bucs", description: "Panthers increase NFC South lead.", published: "2026-12-01T07:52:25Z", byline: "ESPN", links: { web: { href: "https://www.espn.com/nfl/story/_/id/50651265/x" } }, categories: [{ type: "team", description: "Carolina Panthers", teamId: 29 }, { type: "league", description: "NFL" }] },
      { headline: "Off-site link", published: "2026-12-01T07:52:25Z", links: { web: { href: "https://example.com/story" } } },
      { headline: "", published: "2026-12-01T07:52:25Z", links: { web: { href: "https://www.espn.com/nfl/story/_/id/1" } } },
    ] });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ title: "Chuba Hubbard runs away from Bucs", excerpt: "Panthers increase NFC South lead.", author: "ESPN", url: "https://www.espn.com/nfl/story/_/id/50651265/x", teamNames: ["Carolina Panthers"] });
    expect(parseEspnNewsJson(null)).toEqual([]);
  });
});
