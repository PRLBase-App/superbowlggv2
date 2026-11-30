import { describe, expect, it } from "vitest";
import { DFLOW_USDC_MINT, dflowApiBase, dflowMarketForMint, validatedDflowQuote } from "@/lib/dflow-quote";

const yesMint = "357cGxQup4pXmP6QABBUEqQgvbd25XHwc5PstHrCs5PL";
const noMint = "GqhgrvhKNm2yu5UH4vgkgKFdEEkdRiwj15JCwi1Bai14";
const market = {
  ticker: "KXSB-27-SF", eventTicker: "KXSB-27", status: "active", closeTime: 1_850_000_000,
  yesAsk: "0.1100", noAsk: "0.9000",
  accounts: { [DFLOW_USDC_MINT]: { yesMint, noMint, isInitialized: true } },
};
const quote = {
  inputMint: DFLOW_USDC_MINT, outputMint: yesMint, inAmount: "5000000", outAmount: "40000000",
  minOutAmount: "39800000", slippageBps: 50, priceImpactPct: "0.01", executionMode: "sync",
  routePlan: [{ inputMint: DFLOW_USDC_MINT, outputMint: yesMint, venue: "DFlow", inAmount: "5000000", outAmount: "40000000", inputMintDecimals: 6, outputMintDecimals: 6 }],
};

describe("dFlow read-only quote safety", () => {
  it("accepts only configured dFlow production-domain roots", () => {
    expect(dflowApiBase("https://prediction-markets-api.dflow.net", "metadata")?.hostname).toBe("prediction-markets-api.dflow.net");
    expect(dflowApiBase("https://b.quote-api.dflow.net", "trade")?.hostname).toBe("b.quote-api.dflow.net");
    expect(dflowApiBase("https://quote-api.dflow.net.evil.test", "trade")).toBeNull();
    expect(dflowApiBase("http://quote-api.dflow.net", "trade")).toBeNull();
    expect(dflowApiBase("https://quote-api.dflow.net:8443", "trade")).toBeNull();
  });

  it("binds the reviewed outcome mint to the event, active market and USDC settlement", () => {
    expect(dflowMarketForMint(market, yesMint, "KXSB-27", 1_800_000_000_000)).toMatchObject({ outcome: "yes", askPrice: 0.11 });
    expect(dflowMarketForMint(market, noMint, "KXSB-27", 1_800_000_000_000)).toMatchObject({ outcome: "no", askPrice: 0.9 });
    expect(dflowMarketForMint(market, yesMint, "wrong", 1_800_000_000_000)).toBeNull();
    expect(dflowMarketForMint({ ...market, accounts: {} }, yesMint, "KXSB-27", 1_800_000_000_000)).toBeNull();
  });

  it("rejects tampered mints, amounts, fees, slippage and executable transactions", () => {
    expect(validatedDflowQuote(quote, yesMint, "5000000", 50)?.inAmount).toBe("5000000");
    expect(validatedDflowQuote({ ...quote, platformFee: { amount: "0", feeBps: 0, mode: "outputMint" } }, yesMint, "5000000", 50)?.outAmount).toBe("40000000");
    expect(validatedDflowQuote({ ...quote, outputMint: noMint }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, inAmount: "6000000" }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, platformFee: { amount: "1000", feeBps: 100 } }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, platformFee: { amount: "0", hiddenFee: "1000" } }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, slippageBps: 500 }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, transaction: "encoded" }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, routePlan: [{ inputMint: noMint, outputMint: yesMint }] }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, otherAmountThreshold: "40000000" }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, outTransferFee: "1" }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, routePlan: [{ ...quote.routePlan[0], outputMintDecimals: 9 }] }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, routePlan: [{ ...quote.routePlan[0], outputMintDecimals: undefined }] }, yesMint, "5000000", 50)).toBeNull();
    expect(validatedDflowQuote({ ...quote, predictionMarketSlippageBps: -1 }, yesMint, "5000000", 50)).toBeNull();
  });
});
