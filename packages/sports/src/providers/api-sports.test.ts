import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiSportsProvider } from "./api-sports";

const seasons = [
  { year: 2024, start: "2024-08-01", end: "2025-02-28", current: false, coverage: {} },
  { year: 2026, start: "2026-08-01", end: "2027-02-28", current: true, coverage: {} },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ApiSportsProvider season selection", () => {
  it("uses the provider current season by default", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ response: [{ seasons }] }), { status: 200 })));
    const provider = new ApiSportsProvider("test-key", "https://sports.example.test");

    await expect(provider.getCurrentSeason("NFL")).resolves.toMatchObject({ year: 2026, current: true });
  });

  it("selects an explicitly configured real season", async () => {
    const fetchMock = vi.fn(async (_input: Parameters<typeof fetch>[0]) => new Response(JSON.stringify({ response: [{ seasons }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new ApiSportsProvider("test-key", "https://sports.example.test", 2024);

    await expect(provider.getCurrentSeason("NFL")).resolves.toMatchObject({ year: 2024, current: false });
    expect(String(fetchMock.mock.calls[0]?.[0])).not.toContain("current=true");
  });

  it("rejects incomplete standings instead of manufacturing zero records", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ response: [{ team: { id: 1 }, won: null, lost: 2, ties: 0, points: { for: 20, against: 30 } }] }), { status: 200 })));
    const provider = new ApiSportsProvider("test-key", "https://sports.example.test");
    await expect(provider.getStandings("NFL", 2026)).rejects.toThrow("standings wins");
  });

  it("rejects final games with missing scores", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ response: [{
      game: { id: 9, stage: "Regular Season", week: "Week 1", date: { timestamp: 1789000000 }, status: { short: "FT" }, venue: {} },
      league: { season: 2026 }, teams: { home: { id: 1, name: "Home" }, away: { id: 2, name: "Away" } },
      scores: { home: { total: null }, away: { total: 21 } },
    }] }), { status: 200 })));
    const provider = new ApiSportsProvider("test-key", "https://sports.example.test");
    await expect(provider.getSchedule("NFL", 2026)).rejects.toThrow("without complete scores");
  });
});
