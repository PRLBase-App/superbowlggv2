import { describe, expect, it } from "vitest";
import { dflowQuoteForMint } from "./market-quotes";

const yesMint = "AxXXT2ufMuC57EXKs2SCEdUuwAsdh4GdRGVE2THFW5ur";
const noMint = "GqhgrvhKNm2yu5UH4vgkgKFdEEkdRiwj15JCwi1Bai14";
const observedMarket = {
  eventTicker: "KXSB-27", status: "active", yesAsk: "0.0050", noAsk: "0.9970",
  accounts: {
    EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { yesMint, noMint },
  },
};

describe("dFlow mint-specific quote", () => {
  it("binds the displayed ask to the mapped USDC outcome mint", () => {
    expect(dflowQuoteForMint(observedMarket, yesMint, "KXSB-27")).toEqual({ outcome: "yes", price: 0.005 });
    expect(dflowQuoteForMint(observedMarket, noMint, "KXSB-27")).toEqual({ outcome: "no", price: 0.997 });
  });

  it("fails closed for an unrecognized mint, inactive market or absent USDC settlement", () => {
    expect(dflowQuoteForMint(observedMarket, "other", "KXSB-27")).toBeNull();
    expect(dflowQuoteForMint(observedMarket, yesMint, "wrong-event")).toBeNull();
    expect(dflowQuoteForMint({ ...observedMarket, status: "inactive" }, yesMint, "KXSB-27")).toBeNull();
    expect(dflowQuoteForMint({ ...observedMarket, accounts: {} }, yesMint, "KXSB-27")).toBeNull();
  });
});
