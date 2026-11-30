export const DFLOW_USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const mintPattern = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const positiveUnits = /^[1-9]\d{0,17}$/;

type Market = { ticker: string; outcome: "yes" | "no"; askPrice: number };
type Quote = {
  inAmount: string;
  outAmount: string;
  minOutAmount: string;
  slippageBps: number;
  priceImpactPct: number;
  executionMode: "sync" | "async" | null;
};

export function dflowApiBase(value: string | undefined, service: "metadata" | "trade"): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const expected = service === "metadata" ? "prediction-markets-api.dflow.net" : "quote-api.dflow.net";
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash || url.pathname !== "/") return null;
    if (url.hostname !== expected && !url.hostname.endsWith(`.${expected}`)) return null;
    return url;
  } catch { return null; }
}

export function dflowMarketForMint(raw: unknown, mint: string, eventTicker: string, now = Date.now()): Market | null {
  if (!mintPattern.test(mint) || !raw || typeof raw !== "object") return null;
  const market = raw as Record<string, unknown>;
  if (market.status !== "active" || market.eventTicker !== eventTicker || typeof market.ticker !== "string") return null;
  if (typeof market.closeTime !== "number" || market.closeTime * 1000 <= now + 30_000) return null;
  if (!market.accounts || typeof market.accounts !== "object" || Array.isArray(market.accounts)) return null;
  const settlement = (market.accounts as Record<string, unknown>)[DFLOW_USDC_MINT];
  if (!settlement || typeof settlement !== "object" || Array.isArray(settlement)) return null;
  const account = settlement as Record<string, unknown>;
  if (account.isInitialized !== true) return null;
  const outcome = account.yesMint === mint ? "yes" : account.noMint === mint ? "no" : null;
  if (!outcome) return null;
  const askPrice = Number(market[outcome === "yes" ? "yesAsk" : "noAsk"]);
  if (!Number.isFinite(askPrice) || askPrice <= 0 || askPrice >= 1) return null;
  return { ticker: market.ticker, outcome, askPrice };
}

/** Only an unsigned, zero-platform-fee, bounded provider quote can become an intent. */
export function validatedDflowQuote(raw: unknown, outputMint: string, amountMicros: string, maximumSlippageBps: number): Quote | null {
  if (!raw || typeof raw !== "object" || !mintPattern.test(outputMint) || !positiveUnits.test(amountMicros)) return null;
  const value = raw as Record<string, unknown>;
  if (value.inputMint !== DFLOW_USDC_MINT || value.outputMint !== outputMint || value.inAmount !== amountMicros) return null;
  if (typeof value.outAmount !== "string" || !positiveUnits.test(value.outAmount) || typeof value.minOutAmount !== "string" || !positiveUnits.test(value.minOutAmount)) return null;
  if (BigInt(value.minOutAmount) > BigInt(value.outAmount)) return null;
  if (value.otherAmountThreshold != null && value.otherAmountThreshold !== value.minOutAmount) return null;
  if (value.outTransferFee != null && value.outTransferFee !== "0") return null;
  if (value.transaction != null || !Array.isArray(value.routePlan) || value.routePlan.length !== 1) return null;
  let currentMint = DFLOW_USDC_MINT;
  for (const leg of value.routePlan) {
    if (!leg || typeof leg !== "object" || Array.isArray(leg)) return null;
    const hop = leg as Record<string, unknown>;
    if (hop.inputMint !== currentMint || typeof hop.outputMint !== "string" || !mintPattern.test(hop.outputMint)) return null;
    // This rail supports USDC → six-decimal NFL outcome tokens only. Never infer missing decimals.
    if (hop.inputMintDecimals !== 6 || hop.outputMintDecimals !== 6 || hop.inAmount !== amountMicros || hop.outAmount !== value.outAmount || typeof hop.venue !== "string" || !hop.venue) return null;
    currentMint = hop.outputMint;
  }
  if (currentMint !== outputMint) return null;
  const slippageBps = Number(value.slippageBps);
  const priceImpactPct = Number(value.priceImpactPct);
  if (!Number.isInteger(slippageBps) || slippageBps < 0 || slippageBps > maximumSlippageBps) return null;
  if (!Number.isFinite(priceImpactPct) || priceImpactPct < 0 || priceImpactPct > 0.05) return null;
  const predictionSlippage = value.predictionMarketSlippageBps;
  if (predictionSlippage != null && (!Number.isInteger(predictionSlippage) || Number(predictionSlippage) < 0 || Number(predictionSlippage) > maximumSlippageBps)) return null;
  if (value.executionMode != null && value.executionMode !== "sync" && value.executionMode !== "async") return null;
  if (value.platformFee != null) {
    if (typeof value.platformFee !== "object" || Array.isArray(value.platformFee)) return null;
    const fee = value.platformFee as Record<string, unknown>;
    if (Object.keys(fee).some((key) => !["amount", "feeBps", "feeAccount", "mode"].includes(key))) return null;
    if (Number(fee.amount ?? 0) !== 0 || Number(fee.feeBps ?? 0) !== 0) return null;
    if (fee.mode != null && fee.mode !== "inputMint" && fee.mode !== "outputMint") return null;
  }
  return {
    inAmount: amountMicros, outAmount: value.outAmount, minOutAmount: value.minOutAmount,
    slippageBps, priceImpactPct, executionMode: value.executionMode ?? null,
  } as Quote;
}
