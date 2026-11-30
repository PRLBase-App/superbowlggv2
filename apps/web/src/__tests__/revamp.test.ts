import { describe, expect, it } from "vitest";
import { quickPickFromOptions, americanOdds, impliedPercent } from "@/lib/quick-pick";
import { ordinal, recordText, standingsSummary, teamSnapshot } from "@/lib/answers";
import { nameSimilarity } from "@/lib/data";
import { routesThroughTradingEgress } from "@/lib/trading/egress";
import type { PredictionOptionsResult } from "@/lib/prediction-options";
import { kickoffDisplay, kickoffShort } from "@sbgg/core";
import { submitIndexNow } from "@sbgg/seo";

const home = { name: "New York Giants", abbreviation: "NYG" };
const away = { name: "San Francisco 49ers", abbreviation: "SF" };

function options(over: Partial<PredictionOptionsResult> = {}): PredictionOptionsResult {
  const outcome = (id: string, name: string, price: number) => ({ id, name, description: null, price, point: null, capturedAt: new Date().toISOString(), isBestOdds: false });
  const markets = [
    { id: "m1", key: "h2h", name: "Moneyline", bookmaker: "Book A", bookmakerKey: "a", group: "MONEYLINE" as const, outcomes: [outcome("a-sf", "San Francisco 49ers", 1.6), outcome("a-nyg", "New York Giants", 2.4)] },
    { id: "m2", key: "h2h", name: "Moneyline", bookmaker: "Book B", bookmakerKey: "b", group: "MONEYLINE" as const, outcomes: [outcome("b-sf", "San Francisco 49ers", 1.65), outcome("b-nyg", "New York Giants", 2.3)] },
  ];
  return { availability: "AVAILABLE", reason: "", markets, groups: [{ key: "MONEYLINE", label: "Moneyline", markets }], bookmakers: [], community: { available: false, players: [], stats: [] }, ...over } as unknown as PredictionOptionsResult;
}

describe("quick pick", () => {
  it("selects the best moneyline price per team across bookmakers", () => {
    const quick = quickPickFromOptions(options(), home, away);
    expect(quick.availability).toBe("AVAILABLE");
    expect(quick.home).toEqual({ outcomeId: "a-nyg", price: 2.4, bookmaker: "Book A" });
    expect(quick.away).toEqual({ outcomeId: "b-sf", price: 1.65, bookmaker: "Book B" });
  });

  it("stays closed when the provider options are not available", () => {
    const quick = quickPickFromOptions(options({ availability: "STALE", reason: "Odds refreshing" }), home, away);
    expect(quick).toMatchObject({ availability: "STALE", reason: "Odds refreshing", home: null, away: null });
  });

  it("formats American odds and implied probability", () => {
    expect(americanOdds(2.4)).toBe("+140");
    expect(americanOdds(1.65)).toBe("-154");
    expect(impliedPercent(2)).toBe(50);
  });
});

describe("answer blocks", () => {
  const team = (name: string, slug: string, division = "NFC East") => ({ slug, name, shortName: name.split(" ").at(-1), abbreviation: slug.slice(0, 3).toUpperCase(), division });
  const row = (id: string, t: ReturnType<typeof team>, wins: number, losses: number, ties = 0) => ({ id, wins, losses, ties, pointsFor: wins * 24, pointsAgainst: losses * 20, team: t, lastUpdated: new Date("2026-11-30T12:00:00Z") });

  it("uses ordinals and records", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st"]);
    expect(recordText({ wins: 7, losses: 3, ties: 1 })).toBe("7-3-1");
  });

  it("summarises a team's place in its division from stored data", () => {
    const rows = [row("1", team("New York Giants", "new-york-giants"), 8, 3), row("2", team("Dallas Cowboys", "dallas-cowboys"), 5, 7)];
    const snapshot = teamSnapshot({ id: "dal", name: "Dallas Cowboys", division: "NFC East", conference: "NFC" }, rows, [], new Date("2026-11-30T12:00:00Z"));
    expect(snapshot.record).toBe("5-7");
    expect(snapshot.divisionRank).toBe(2);
    expect(snapshot.answer).toContain("the Dallas Cowboys are 5-7, 2nd in the NFC East and 3.5 games behind the New York Giants");
    expect(snapshot.faq.map((item) => item.question)).toContain("What is the Dallas Cowboys' record?");
  });

  it("lists division leaders for the standings page", () => {
    const summary = standingsSummary([row("1", team("New York Giants", "new-york-giants"), 8, 3), row("2", team("Buffalo Bills", "buffalo-bills", "AFC East"), 10, 1)]);
    expect(summary.answer).toContain("the Buffalo Bills have the NFL's best record at 10-1");
    expect(summary.faq.find((item) => item.question === "Who is leading the NFC East?")?.answer).toBe("The New York Giants lead the NFC East at 8-3.");
  });
});

describe("renamed player slugs", () => {
  it("accepts spelling and nickname corrections but rejects different names", () => {
    expect(nameSimilarity("foyeoluokun", "foyesadeoluokun")).toBeGreaterThanOrEqual(0.5);
    expect(nameSimilarity("kennethgainwell", "kennygainwell")).toBeGreaterThanOrEqual(0.5);
    expect(nameSimilarity("zachtom", "zachbakobewele")).toBeLessThan(0.5);
  });
});

describe("trading egress", () => {
  it("routes only Polymarket hosts through the egress proxy", () => {
    expect(routesThroughTradingEgress("https://clob.polymarket.com")).toBe(true);
    expect(routesThroughTradingEgress("https://polymarket.com")).toBe(true);
    expect(routesThroughTradingEgress("https://gamma-api.polymarket.com")).toBe(true);
    expect(routesThroughTradingEgress("https://notpolymarket.com")).toBe(false);
    expect(routesThroughTradingEgress("https://api.the-odds-api.com")).toBe(false);
    expect(routesThroughTradingEgress(undefined)).toBe(false);
  });
});

describe("kickoff times", () => {
  it("renders NFL kickoffs in US Eastern time", () => {
    expect(kickoffDisplay("2026-12-06T18:00:00.000Z")).toBe("Sun, Dec 6, 1:00 PM EST");
    expect(kickoffShort("2026-12-01T01:15:00.000Z")).toBe("Mon 8:15 PM ET");
  });
});

describe("IndexNow", () => {
  it("is a no-op without a key and submits same-host URLs once", async () => {
    expect(await submitIndexNow(["https://superbowl.gg/"], { env: {} as NodeJS.ProcessEnv })).toMatchObject({ submitted: 0, skipped: "INDEXNOW_KEY not configured" });
    const calls: Array<{ urlList: string[] }> = [];
    const fetchImpl = (async (_url: string, init: { body: string }) => { calls.push(JSON.parse(init.body)); return new Response(null, { status: 202 }); }) as unknown as typeof fetch;
    const env = { INDEXNOW_KEY: "0123456789abcdef" } as unknown as NodeJS.ProcessEnv;
    const first = await submitIndexNow(["https://superbowl.gg/nfl/scores", "https://evil.example/x", "https://superbowl.gg/nfl/scores"], { env, fetchImpl });
    expect(first).toMatchObject({ submitted: 1, status: 202 });
    expect(calls[0]!.urlList).toEqual(["https://superbowl.gg/nfl/scores"]);
    expect(await submitIndexNow(["https://superbowl.gg/nfl/scores"], { env, fetchImpl })).toMatchObject({ submitted: 0, skipped: "nothing new to submit" });
  });
});
