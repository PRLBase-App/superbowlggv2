import { prisma } from "@sbgg/db";
import { OrderSide, OrderType, type TypedDataPayload } from "@polymarket/client";
import { prepareMarketOrder } from "@polymarket/client/actions";
import { observedPolyBuilder } from "@/lib/trading/polymarket-builder";
import { polyClient, polyBuyingPower, polyMarket, observedPolyFees } from "@/lib/trading/polymarket";
import { maximumPolyFeeMicros, polyOrderContents, priceBound } from "@/lib/trading/polymarket-order";
import { payloadHash } from "@/lib/trading/crypto";
import { tradingRequest, quoteInput, requireTradeEligibility, requireNoUnresolvedOrder, nflMapping, jsonValue, tradeJson, tradeError, TradingError } from "@/lib/trading/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { userId, key, input } = await tradingRequest(request, "polymarket.quote", quoteInput);
    const eligibility = await requireTradeEligibility(request, "POLYMARKET", input.walletId, userId, input.adult);
    await requireNoUnresolvedOrder(userId, input.walletId, "POLYMARKET");
    const mapping = await nflMapping(input.mappingId, "POLYMARKET");
    const requestHash = payloadHash(input);
    const prior = await prisma.tradeIntent.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey: key } } });
    if (prior) {
      const stored = prior.quote as Record<string, unknown>;
      if (prior.provider !== "POLYMARKET" || stored.requestHash !== requestHash) throw new TradingError("Idempotency-Key is bound to a different request", 409);
      if (prior.status !== "QUOTED" || prior.expiresAt <= new Date()) throw new TradingError("Intent expired or submitted; check its order status", 409);
      return tradeJson({ intentId: prior.id, expiresAt: prior.expiresAt.toISOString(), quote: stored.summary, signaturePayload: stored.signaturePayload, ordersEnabled: eligibility.ordersEnabled });
    }
    const client = await polyClient(userId, input.walletId);
    const market = await polyMarket(mapping.providerMarketId, mapping.providerEventId);
    await polyBuyingPower(client, input.amountMicros);
    const book = await client.fetchOrderBook({ assetId: mapping.providerMarketId });
    if (book.conditionId !== market.conditionId || BigInt(book.assetId) !== BigInt(mapping.providerMarketId) || typeof book.timestamp !== "number" || Math.abs(Date.now() - book.timestamp) > 60_000) throw new TradingError("Order book is unavailable or stale", 503);
    const asks = book.asks.filter((level) => Number(level.size) > 0 && Number(level.price) > 0 && Number(level.price) < 1);
    if (!asks.length) throw new TradingError("No sell liquidity is available", 409);
    const bestAsk = asks.reduce((best, level) => Math.min(best, Number(level.price)), 1);
    const maxPrice = priceBound(bestAsk, book.tickSize, input.slippageBps);
    const fees = await observedPolyFees(market.conditionId, market.feesEnabled);
    const builder = await observedPolyBuilder();
    const builderCode = builder.code, builderRate = builder.taker;
    // Budget against the largest possible platform fee on [0, maxPrice], not just the latest ask.
    maximumPolyFeeMicros("1", "1", Number(maxPrice), fees.rate, fees.exponent, builderRate);
    const p = Math.min(Number(maxPrice), 0.5);
    const feePerShareMax = fees.rate * (p * (1 - p)) ** fees.exponent;
    const budget = Number(input.amountMicros) / 1_000_000;
    const notional = (budget - 0.0001) / (1 + feePerShareMax / Number(maxPrice) + builderRate);
    const workflow = await prepareMarketOrder(client, {
      assetId: mapping.providerMarketId, side: OrderSide.BUY, orderType: OrderType.FOK,
      amount: notional.toFixed(6), maxSpend: (budget - 0.0001).toFixed(6), maxPrice, builderCode,
    });
    const step = await workflow.next();
    if (step.done || step.value.kind !== "signOrder") throw new TradingError("Provider did not prepare an order", 503);
    const signaturePayload = jsonValue(step.value.payload) as unknown as TypedDataPayload;
    await workflow.return(undefined as never);
    const contents = polyOrderContents(signaturePayload, client.account.wallet, mapping.providerMarketId);
    if (String(contents.builder).toLowerCase() !== builderCode.toLowerCase()) throw new TradingError("Prepared builder attribution does not match the observed fee configuration", 409);
    const feeMaximum = maximumPolyFeeMicros(String(contents.takerAmount), String(contents.makerAmount), Number(maxPrice), fees.rate, fees.exponent, builderRate);
    if (BigInt(String(contents.makerAmount)) + feeMaximum > BigInt(input.amountMicros)) throw new TradingError("All-in order cost exceeds the approved maximum loss", 409);
    if (BigInt(String(contents.makerAmount)) * 1_000_000n > BigInt(String(contents.takerAmount)) * BigInt(Math.round(Number(maxPrice) * 1_000_000))) throw new TradingError("Prepared price exceeds the approved limit", 409);
    const shares = Number(contents.takerAmount) / 1_000_000;
    const liquidity = asks.filter((level) => Number(level.price) <= Number(maxPrice)).reduce((sum, level) => sum + Number(level.size), 0);
    if (shares < Number(book.minOrderSize) || shares > liquidity) throw new TradingError("Insufficient liquidity for the bounded fill-or-kill order", 409);
    const summary = { provider: "POLYMARKET", outcome: market.outcome, currency: "pUSD", maximumLoss: budget, maximumPrice: Number(maxPrice), minimumShares: shares, feeMaximum: Number(feeMaximum) / 1_000_000, fillPolicy: "FOK", depositWallet: client.account.wallet, source: "Polymarket CLOB", observedAt: new Date(book.timestamp).toISOString() };
    const expiresAt = new Date(Date.now() + 30_000);
    const intent = await prisma.tradeIntent.create({ data: {
      userId, gameId: mapping.gameId, mappingId: mapping.id, provider: "POLYMARKET", idempotencyKey: key,
      maxLoss: budget, status: "QUOTED", expiresAt,
      quote: jsonValue({ walletId: input.walletId, requestHash, amountMicros: input.amountMicros, slippageBps: input.slippageBps, signaturePayload, signaturePayloadHash: payloadHash(signaturePayload), summary, fees: { ...fees, builderRate, builderCode, builderObservedAt: builder.observedAt }, geo: eligibility.geo, adultAcknowledgedAt: eligibility.adultAcknowledgedAt }),
    } });
    return tradeJson({ intentId: intent.id, expiresAt: expiresAt.toISOString(), quote: summary, signaturePayload, ordersEnabled: eligibility.ordersEnabled });
  } catch (error) { return tradeError(error); }
}
