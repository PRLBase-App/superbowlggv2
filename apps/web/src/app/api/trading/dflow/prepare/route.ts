import { z } from "zod";
import { prisma } from "@sbgg/db";
import { DFLOW_USDC_MINT, dflowApiBase, dflowMarketForMint } from "@/lib/dflow-quote";
import { validateDflowTransaction, MAX_PRIORITY_LAMPORTS, type DflowPrepared } from "@/lib/trading/dflow-transaction";
import { tradingRequest, requireTradeEligibility, nflMapping, jsonValue, tradeJson, tradeError, TradingError } from "@/lib/trading/server";

export const dynamic = "force-dynamic";
const schema = z.object({ intentId: z.string().min(10).max(100), adult: z.literal(true) }).strict();

export async function POST(request: Request) {
  let claimedId: string | undefined;
  try {
    const { userId, key, input } = await tradingRequest(request, "dflow.prepare", schema);
    const intent = await prisma.tradeIntent.findFirst({ where: { id: input.intentId, userId, provider: "DFLOW", idempotencyKey: key } });
    if (!intent || intent.status !== "QUOTED" || intent.expiresAt <= new Date()) throw new TradingError("Quote expired, busy or already submitted", 409);
    const quote = intent.quote as { walletId: string; amountMicros: string; slippageBps: number; indicative: { minOutAmount: string }; prepared?: DflowPrepared };
    const eligibility = await requireTradeEligibility(request, "DFLOW", quote.walletId, userId, input.adult);
    const mapping = await nflMapping(intent.mappingId, "DFLOW");
    if (quote.prepared) return tradeJson({ intentId: intent.id, expiresAt: intent.expiresAt.toISOString(), transaction: quote.prepared.transaction, messageHash: quote.prepared.messageHash, ordersEnabled: eligibility.ordersEnabled });
    const claimed = await prisma.tradeIntent.updateMany({ where: { id: intent.id, status: "QUOTED", expiresAt: { gt: new Date() } }, data: { status: "PREPARING" } });
    if (claimed.count !== 1) throw new TradingError("Quote is already being prepared", 409);
    claimedId = intent.id;
    const base = dflowApiBase(process.env.DFLOW_TRADE_API_BASE, "trade");
    const metadataBase = dflowApiBase(process.env.DFLOW_METADATA_API_BASE, "metadata");
    const apiKey = process.env.DFLOW_API_KEY;
    if (!base || !metadataBase || !apiKey) throw new TradingError("dFlow is not configured", 503);
    const metadata = await fetch(new URL(`/api/v1/market/by-mint/${mapping.providerMarketId}`, metadataBase), { headers: { "x-api-key": apiKey }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8_000) });
    if (!metadata.ok || !dflowMarketForMint(await metadata.json(), mapping.providerMarketId, mapping.providerEventId)) throw new TradingError("Reviewed market is no longer available", 409);
    const url = new URL("/order", base);
    url.search = new URLSearchParams({
      inputMint: DFLOW_USDC_MINT, outputMint: mapping.providerMarketId, amount: quote.amountMicros,
      userPublicKey: eligibility.wallet.address, destinationWallet: eligibility.wallet.address,
      slippageBps: String(quote.slippageBps), predictionMarketSlippageBps: String(quote.slippageBps),
      onlyDirectRoutes: "true", maxRouteLength: "1", allowSyncExec: "true", allowAsyncExec: "false", restrictRevertMint: "true",
      transactionVersion: "v0", prioritizationFeeMaxLamports: String(MAX_PRIORITY_LAMPORTS), platformFeeBps: "0", platformFeeScale: "0",
    }).toString();
    const response = await fetch(url, { headers: { "x-api-key": apiKey }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new TradingError("No executable synchronous route is available", 409);
    const providerOrder: unknown = await response.json();
    const prepared = await validateDflowTransaction(providerOrder, eligibility.wallet.address, mapping.providerMarketId, quote.amountMicros, quote.slippageBps, quote.indicative.minOutAmount);
    const saved = await prisma.tradeIntent.updateMany({ where: { id: intent.id, status: "PREPARING", expiresAt: { gt: new Date() } }, data: { status: "QUOTED", quote: jsonValue({ ...quote, prepared, providerOrder }) } });
    if (saved.count !== 1) throw new TradingError("Quote expired during transaction validation", 409);
    claimedId = undefined;
    return tradeJson({ intentId: intent.id, expiresAt: intent.expiresAt.toISOString(), transaction: prepared.transaction, messageHash: prepared.messageHash, ordersEnabled: eligibility.ordersEnabled });
  } catch (error) {
    if (claimedId) await prisma.tradeIntent.updateMany({ where: { id: claimedId, status: "PREPARING" }, data: { status: "QUOTED" } });
    return tradeError(error);
  }
}
