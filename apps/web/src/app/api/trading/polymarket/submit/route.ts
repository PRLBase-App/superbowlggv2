import { z } from "zod";
import { prisma } from "@sbgg/db";
import type { TypedDataPayload } from "@polymarket/client";
import { observedPolyBuilder } from "@/lib/trading/polymarket-builder";
import { polyClient, polyBuyingPower, polyMarket, observedPolyFees } from "@/lib/trading/polymarket";
import { maximumPolyFeeMicros, polySignedOrder } from "@/lib/trading/polymarket-order";
import { payloadHash } from "@/lib/trading/crypto";
import { tradingRequest, requireTradeEligibility, nflMapping, reserveSubmission, jsonValue, tradeJson, tradeError, TradingError } from "@/lib/trading/server";

export const dynamic = "force-dynamic";
const schema = z.object({ intentId: z.string().min(10).max(100), signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/), adult: z.literal(true) }).strict();

export async function POST(request: Request) {
  try {
    const { userId, key, input } = await tradingRequest(request, "polymarket.submit", schema);
    const intent = await prisma.tradeIntent.findFirst({ where: { id: input.intentId, userId, provider: "POLYMARKET", idempotencyKey: key }, include: { orders: { orderBy: { submittedAt: "desc" }, take: 1 } } });
    if (!intent) throw new TradingError("Intent not found", 404);
    if (intent.orders[0]) return tradeJson({ orderId: intent.orders[0].id, status: intent.orders[0].status, retryable: false });
    if (intent.status !== "QUOTED" || intent.expiresAt <= new Date()) throw new TradingError("Quote expired; request a new quote", 409);
    const quote = intent.quote as unknown as { walletId: string; amountMicros: string; signaturePayload: TypedDataPayload; signaturePayloadHash: string; summary: { maximumPrice: number }; fees: { builderCode: string } };
    const eligibility = await requireTradeEligibility(request, "POLYMARKET", quote.walletId, userId, input.adult, true);
    const mapping = await nflMapping(intent.mappingId, "POLYMARKET");
    const client = await polyClient(userId, quote.walletId);
    const market = await polyMarket(mapping.providerMarketId, mapping.providerEventId);
    if (payloadHash(quote.signaturePayload) !== quote.signaturePayloadHash) throw new TradingError("Prepared order integrity check failed", 409);
    const { order, orderHash } = polySignedOrder(quote.signaturePayload, input.signature, eligibility.wallet.address, client.account.wallet, mapping.providerMarketId);
    if (order.builder.toLowerCase() !== quote.fees.builderCode.toLowerCase()) throw new TradingError("Signed builder attribution does not match the approved quote", 409);
    const currentFees = await observedPolyFees(market.conditionId, market.feesEnabled);
    const builderRate = (await observedPolyBuilder(quote.fees.builderCode)).taker;
    const maximumFee = maximumPolyFeeMicros(order.takerAmount, order.makerAmount, quote.summary.maximumPrice, currentFees.rate, currentFees.exponent, builderRate);
    if (BigInt(order.makerAmount) + maximumFee > BigInt(quote.amountMicros)) throw new TradingError("Fees changed; request a new quote", 409);
    await polyBuyingPower(client, quote.amountMicros);
    const recorded = await reserveSubmission(intent.id, userId, { orderHash, signedPayloadHash: payloadHash(order), preparedAt: intent.createdAt.toISOString() }, orderHash);
    try {
      // Only the immutable server-prepared order is posted. No server wallet key exists.
      const result = await client.postOrder(order);
      const status = !result.ok ? "REJECTED" : result.orderId.toLowerCase() !== orderHash.toLowerCase() ? "UNKNOWN" : "ACCEPTED";
      await prisma.$transaction([
        prisma.externalOrder.update({ where: { id: recorded.id }, data: { status, providerOrderId: result.ok ? result.orderId : orderHash, response: jsonValue({ orderHash, result }), reconciledAt: !result.ok ? new Date() : null } }),
        prisma.tradeIntent.update({ where: { id: intent.id }, data: { status } }),
      ]);
      return tradeJson({ orderId: recorded.id, status, retryable: false, message: result.ok ? "Order accepted for processing; settlement is not yet confirmed" : "Provider rejected this order" }, result.ok ? 202 : 409);
    } catch {
      // A transport error is not proof of rejection. Persist ambiguity and reconcile by the deterministic order hash.
      await prisma.$transaction([
        prisma.externalOrder.update({ where: { id: recorded.id }, data: { status: "UNKNOWN" } }),
        prisma.tradeIntent.update({ where: { id: intent.id }, data: { status: "UNKNOWN" } }),
      ]);
      return tradeJson({ orderId: recorded.id, status: "UNKNOWN", retryable: false, message: "Submission outcome is unknown. Check status; do not create a replacement order." }, 202);
    }
  } catch (error) { return tradeError(error); }
}
