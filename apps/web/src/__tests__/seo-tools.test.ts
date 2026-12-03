import { describe, expect, it } from "vitest";
import {
  calculatePayout,
  compareMarketVsBook,
  formatAmerican,
  fromAmerican,
  fromCents,
  fromDecimal,
  removeVig,
} from "@/lib/odds-math";
import {
  calculateSquaresPayouts,
  decodeSquaresState,
  encodeSquaresState,
  shuffleDigits,
  SUPER_BOWL_PARTY_PROPS,
} from "@/lib/super-bowl-tools";
import {
  buildAffiliateGoHref,
  filterOffersForVisitor,
  US_AFFILIATE_PRESETS,
  type AffiliateOfferRecord,
} from "@/lib/affiliate-offers";
import { parseGeoRestrictions } from "@sbgg/affiliate";

describe("NFL odds & prediction-market math", () => {
  it("converts between American, decimal, fractional and prediction-market cents", () => {
    const fav = fromAmerican(-150);
    expect(fav).not.toBeNull();
    expect(fav!.predictionCents).toBe(60);
    expect(fav!.decimal).toBe(1.667);
    expect(fav!.fractional).toBe("2/3");

    const dog = fromCents(40);
    expect(dog).not.toBeNull();
    expect(dog!.american).toBe(150);
    expect(formatAmerican(dog!.american)).toBe("+150");

    const even = fromDecimal(2);
    expect(even).toMatchObject({ american: 100, predictionCents: 50, fractional: "1/1" });

    expect(fromAmerican(50)).toBeNull();
    expect(fromCents(0)).toBeNull();
    expect(fromCents(100)).toBeNull();
  });

  it("calculates payout and profit accurately", () => {
    expect(calculatePayout(100, 2.5)).toEqual({ totalReturn: 250, profit: 150 });
    expect(calculatePayout(-10, 2)).toBeNull();
  });

  it("removes vig from a standard -110 / -110 NFL spread", () => {
    const res = removeVig(-110, -110);
    expect(res).not.toBeNull();
    expect(res!.holdPercent).toBeCloseTo(4.55, 1);
    expect(res!.sideAFairProb).toBeCloseTo(0.5, 4);
    expect(res!.sideAFairAmerican).toBe(100);
  });

  it("compares sportsbook American odds against prediction-market cent prices", () => {
    // Sportsbook -150 = 60.0% implied; market 56c = 56.0% -> +4.0 pp cheaper on market
    const edge = compareMarketVsBook(-150, 56);
    expect(edge).not.toBeNull();
    expect(edge!.edgePercentagePoints).toBe(4);
    expect(edge!.predictionMarketAmerican).toBe(-127);
  });
});

describe("Super Bowl Squares & Prop Sheet helpers", () => {
  it("shuffles all 10 digits 0..9 without duplicates", () => {
    const digits = shuffleDigits();
    expect(digits).toHaveLength(10);
    expect([...digits].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("calculates standard 20/20/20/40 quarter payouts", () => {
    expect(calculateSquaresPayouts(10, 42)).toEqual({
      totalPot: 1000,
      collected: 420,
      q1: 200,
      half: 200,
      q3: 200,
      final: 400,
    });
  });

  it("round-trips shareable Squares board state safely", () => {
    const cells = Array(100).fill("");
    cells[0] = "Alice";
    cells[99] = "Bob";
    const encoded = encodeSquaresState({
      topTeam: "Chiefs",
      leftTeam: "Eagles",
      topDigits: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      leftDigits: [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
      cells,
      price: 25,
    });
    const decoded = decodeSquaresState(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded!.topTeam).toBe("Chiefs");
    expect(decoded!.leftTeam).toBe("Eagles");
    expect(decoded!.cells[0]).toBe("Alice");
    expect(decoded!.cells[99]).toBe("Bob");
    expect(decoded!.price).toBe(25);
    expect(decodeSquaresState("not-valid-json%%%")).toBeNull();
  });

  it("provides 20 unique party prop questions with at least 2 options each", () => {
    expect(SUPER_BOWL_PARTY_PROPS.length).toBe(20);
    const ids = new Set(SUPER_BOWL_PARTY_PROPS.map((p) => p.id));
    expect(ids.size).toBe(20);
    for (const item of SUPER_BOWL_PARTY_PROPS) {
      expect(item.options.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("US affiliate geo-filtering and presets", () => {
  const sampleOffers: AffiliateOfferRecord[] = [
    {
      id: "1",
      slug: "underdog-nfl",
      title: "Play NFL Pick'em",
      description: "Legal in CA and TX",
      promoCode: "SBGG",
      category: "SPORTSBOOK",
      minimumAge: 21,
      geoRestrictions: JSON.stringify({ allowedCountries: ["US"], blockedRegions: ["US-CT", "US-NV"] }),
      partner: { name: "Underdog Fantasy", slug: "underdog-fantasy", website: "https://underdogfantasy.com" },
    },
    {
      id: "2",
      slug: "seatgeek-nfl",
      title: "NFL Tickets",
      description: "All 50 US states",
      promoCode: null,
      category: "PARTNER_DEAL",
      minimumAge: 18,
      geoRestrictions: JSON.stringify({ allowedCountries: ["US"] }),
      partner: { name: "SeatGeek", slug: "seatgeek", website: "https://seatgeek.com" },
    },
  ];

  it("matches US visitors by country and excludes state-blocked offers", () => {
    expect(filterOffersForVisitor(sampleOffers, { country: "US", region: "TX" }).map((o) => o.slug)).toEqual([
      "underdog-nfl",
      "seatgeek-nfl",
    ]);
    expect(filterOffersForVisitor(sampleOffers, { country: "US", region: "NV" }).map((o) => o.slug)).toEqual([
      "seatgeek-nfl",
    ]);
    expect(filterOffersForVisitor(sampleOffers, { country: "DE", region: "BY" })).toEqual([]);
    expect(filterOffersForVisitor(sampleOffers, { country: null, region: null })).toEqual([]);
  });

  it("builds safe attributed /go URLs and ships valid compliance presets", () => {
    expect(buildAffiliateGoHref("underdog-nfl", { placement: "game_center", gameId: "g123" })).toBe(
      "/go/underdog-nfl?p=game_center&utm_source=superbowl.gg&utm_medium=affiliate&utm_campaign=game_g123",
    );
    expect(US_AFFILIATE_PRESETS.length).toBeGreaterThanOrEqual(6);
    for (const preset of US_AFFILIATE_PRESETS) {
      expect(parseGeoRestrictions(JSON.stringify(preset.geoRestrictions))?.invalid).toBeUndefined();
      if (preset.category === "SPORTSBOOK") {
        expect(preset.minimumAge).toBeGreaterThanOrEqual(21);
        expect(preset.geoRestrictions.allowedCountries).toContain("US");
      }
    }
  });
});
