import { prisma } from "@sbgg/db";
import { DFLOW_USDC_MINT, dflowApiBase, dflowMarketForMint, validatedDflowQuote } from "@/lib/dflow-quote";
import { payloadHash } from "@/lib/trading/crypto";
import { tradingRequest, quoteInput, requireTradeEligibility, requireNoUnresolvedOrder, nflMapping, jsonValue, tradeJson, tradeError, TradingError } from "@/lib/trading/server";

export const dynamic = "force-dynamic";

/** Fresh indicative quotes are independent of the separate order activation gate. */
export async function POST(request: Request) {
  try {
    const { userId, key, input } = await tradingRequest(request, "dflow.quote", quoteInput);
    const eligibility = await requireTradeEligibility(request, "DFLOW", input.walletId, userId, input.adult);
    await requireNoUnresolvedOrder(userId, input.walletId, "DFLOW");
    const mapping = await nflMapping(input.mappingId, "DFLOW");
    const requestHash = payloadHash(input);
    const prior = await prisma.tradeIntent.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey: key } } });
    if (prior) {
      const stored = prior.quote as Record<string, unknown>;
      if (prior.provider !== "DFLOW" || stored.requestHash !== requestHash) throw new TradingError("Idempotency-Key is bound to a different request", 409);
      if (prior.status !== "QUOTED" || prior.expiresAt <= new Date()) throw new TradingError("Intent expired or submitted; check order status", 409);
      return tradeJson({ intentId: prior.id, expiresAt: prior.expiresAt.toISOString(), quote: stored.summary, ordersEnabled: eligibility.ordersEnabled });
    }
    const metadataBase = dflowApiBase(process.env.DFLOW_METADATA_API_BASE, "metadata");
    const tradeBase = dflowApiBase(process.env.DFLOW_TRADE_API_BASE, "trade");
    const apiKey = process.env.DFLOW_API_KEY;
    if (!metadataBase || !tradeBase || !apiKey) throw new TradingError("dFlow is not configured", 503);
    const metadata = await fetch(new URL(`/api/v1/market/by-mint/${mapping.providerMarketId}`, metadataBase), { headers: { "x-api-key": apiKey }, redirect: "error", signal: AbortSignal.timeout(8_000), cache: "no-store" });
    if (!metadata.ok) throw new TradingError("Market metadata unavailable", 503);
    const market = dflowMarketForMint(await metadata.json(), mapping.providerMarketId, mapping.providerEventId);
    if (!market) throw new TradingError("Verified market outcome is not currently tradable", 409);
    const url = new URL("/order", tradeBase);
    url.search = new URLSearchParams({ inputMint: DFLOW_USDC_MINT, outputMint: mapping.providerMarketId, amount: input.amountMicros, slippageBps: String(input.slippageBps), predictionMarketSlippageBps: String(input.slippageBps), onlyDirectRoutes: "true", maxRouteLength: "1", allowAsyncExec: "false", transactionVersion: "v0" }).toString();
    const response = await fetch(url, { headers: { "x-api-key": apiKey }, redirect: "error", signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (!response.ok) throw new TradingError("No validated synchronous dFlow route is available", 409);
    const indicative = validatedDflowQuote(await response.json(), mapping.providerMarketId, input.amountMicros, input.slippageBps);
    if (!indicative || indicative.executionMode !== "sync") throw new TradingError("Quote failed synchronous-route safety validation", 503);
    const expiresAt = new Date(Date.now() + 30_000);
    const summary = { provider: "DFLOW", outcome: market.outcome, currency: "USDC", maximumLoss: Number(input.amountMicros) / 1_000_000, minimumShares: Number(indicative.minOutAmount) / 1_000_000, platformFee: 0, providerFees: "Included in the provider's minimum output; not separately itemized", source: "dFlow Trading API", observedAt: new Date().toISOString(), maximumNetworkSOL: 0.005, route: "sync" };
    const intent = await prisma.tradeIntent.create({ data: {
      userId, gameId: mapping.gameId, mappingId: mapping.id, provider: "DFLOW", idempotencyKey: key,
      maxLoss: Number(input.amountMicros) / 1_000_000, status: "QUOTED", expiresAt,
      quote: jsonValue({ walletId: input.walletId, requestHash, amountMicros: input.amountMicros, slippageBps: input.slippageBps, indicative, summary, marketTicker: market.ticker, outcome: market.outcome, settlementMint: DFLOW_USDC_MINT, geo: eligibility.geo, adultAcknowledgedAt: eligibility.adultAcknowledgedAt }),
    } });
    return tradeJson({ intentId: intent.id, expiresAt: expiresAt.toISOString(), quote: summary, ordersEnabled: eligibility.ordersEnabled });
  } catch (error) { return tradeError(error); }
}
