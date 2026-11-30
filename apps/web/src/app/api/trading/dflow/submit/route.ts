import { z } from "zod";
import { prisma } from "@sbgg/db";
import { validateSignedDflow, validateDflowTransaction, solanaRpc, type DflowPrepared } from "@/lib/trading/dflow-transaction";
import { DFLOW_USDC_MINT, dflowApiBase, dflowMarketForMint } from "@/lib/dflow-quote";
import { tradingRequest, requireTradeEligibility, nflMapping, reserveSubmission, tradeJson, tradeError, TradingError } from "@/lib/trading/server";

export const dynamic = "force-dynamic";
const schema = z.object({ intentId: z.string().min(10).max(100), signedTransaction: z.string().min(100).max(1800), adult: z.literal(true) }).strict();

export async function POST(request: Request) {
  try {
    const { userId, key, input } = await tradingRequest(request, "dflow.submit", schema);
    const intent = await prisma.tradeIntent.findFirst({ where: { id: input.intentId, userId, provider: "DFLOW", idempotencyKey: key }, include: { orders: { orderBy: { submittedAt: "desc" }, take: 1 } } });
    if (!intent) throw new TradingError("Intent not found", 404);
    if (intent.orders[0]) return tradeJson({ orderId: intent.orders[0].id, status: intent.orders[0].status, retryable: false });
    if (intent.status !== "QUOTED" || intent.expiresAt <= new Date()) throw new TradingError("Quote expired; request a new quote", 409);
    const quote = intent.quote as { walletId: string; amountMicros: string; slippageBps: number; indicative: { minOutAmount: string }; prepared?: DflowPrepared; providerOrder?: unknown; settlementMint: string };
    if (!quote.prepared || !quote.providerOrder || quote.settlementMint !== DFLOW_USDC_MINT) throw new TradingError("Prepare and validate the transaction before signing", 409);
    const eligibility = await requireTradeEligibility(request, "DFLOW", quote.walletId, userId, input.adult, true);
    const mapping = await nflMapping(intent.mappingId, "DFLOW");
    if (quote.prepared.owner !== eligibility.wallet.address || quote.prepared.outputMint !== mapping.providerMarketId) throw new TradingError("Transaction is not bound to this wallet and market", 409);
    const signed = validateSignedDflow(input.signedTransaction, quote.prepared);
    const metadataBase = dflowApiBase(process.env.DFLOW_METADATA_API_BASE, "metadata");
    if (!metadataBase || !process.env.DFLOW_API_KEY) throw new TradingError("Market validation unavailable", 503);
    const metadata = await fetch(new URL(`/api/v1/market/by-mint/${mapping.providerMarketId}`, metadataBase), { headers: { "x-api-key": process.env.DFLOW_API_KEY }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8_000) });
    if (!metadata.ok || !dflowMarketForMint(await metadata.json(), mapping.providerMarketId, mapping.providerEventId)) throw new TradingError("Market is no longer accepting this outcome", 409);
    const checked = await validateDflowTransaction(quote.providerOrder, eligibility.wallet.address, mapping.providerMarketId, quote.amountMicros, quote.slippageBps, quote.indicative.minOutAmount);
    if (checked.messageHash !== quote.prepared.messageHash) throw new TradingError("Transaction integrity check failed", 409);
    const recorded = await reserveSubmission(intent.id, userId, { messageHash: checked.messageHash, signature: signed.signature, lastValidBlockHeight: checked.lastValidBlockHeight }, signed.signature);
    try {
      const signature = await solanaRpc().sendRawTransaction(signed.bytes, { skipPreflight: false, maxRetries: 0, minContextSlot: checked.contextSlot, preflightCommitment: "confirmed" });
      if (signature !== signed.signature) throw new Error("RPC signature mismatch");
      await prisma.$transaction([
        prisma.externalOrder.update({ where: { id: recorded.id }, data: { status: "ACCEPTED" } }),
        prisma.tradeIntent.update({ where: { id: intent.id }, data: { status: "ACCEPTED" } }),
      ]);
      return tradeJson({ orderId: recorded.id, status: "ACCEPTED", transactionId: signature, retryable: false, message: "Transaction broadcast; settlement is not yet confirmed" }, 202);
    } catch {
      await prisma.$transaction([
        prisma.externalOrder.update({ where: { id: recorded.id }, data: { status: "UNKNOWN" } }),
        prisma.tradeIntent.update({ where: { id: intent.id }, data: { status: "UNKNOWN" } }),
      ]);
      return tradeJson({ orderId: recorded.id, status: "UNKNOWN", retryable: false, message: "Broadcast outcome is unknown. Check this signature; do not create a replacement order." }, 202);
    }
  } catch (error) { return tradeError(error); }
}
