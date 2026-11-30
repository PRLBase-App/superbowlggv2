import { prisma } from "@sbgg/db";
import { JsonRpcProvider } from "ethers";
import { DFLOW_USDC_MINT } from "@/lib/dflow-quote";
import { polyClient } from "./polymarket";
import { solanaRpc, type DflowPrepared } from "./dflow-transaction";
import { TradingError } from "./errors";
import { jsonValue } from "./server";
import { decimalMicros, finalPolyTrades, observedCollateralDebit, POLY_PUSD_ADDRESS } from "./polymarket-settlement";

const pendingStatuses = ["SUBMITTING", "UNKNOWN", "ACCEPTED"];

/** Observes status only. This function can NEVER post, sign, retry or replace an order. */
export async function reconcileOrder(id: string, userId?: string) {
  const recorded = await prisma.externalOrder.findFirst({ where: { id, ...(userId ? { intent: { userId } } : {}) }, include: { intent: { include: { mapping: true } } } });
  if (!recorded) throw new TradingError("Order not found", 404);
  if (!pendingStatuses.includes(recorded.status)) return { orderId: recorded.id, status: recorded.status, retryable: false };
  const quote = recorded.intent.quote as unknown as { walletId: string; amountMicros: string; prepared?: DflowPrepared };
  let status = recorded.status;
  let observation: unknown;
  if (!recorded.providerOrderId) throw new TradingError("Provider identifier unavailable; manual reconciliation required", 409);
  if (recorded.intent.provider === "POLYMARKET") {
    const client = await polyClient(recorded.intent.userId, quote.walletId);
    const order = await client.fetchOrder({ orderId: recorded.providerOrderId });
    if (order.makerAddress.toLowerCase() !== client.account.wallet.toLowerCase() || order.owner !== client.credentials.key || BigInt(order.assetId) !== BigInt(recorded.intent.mapping.providerMarketId) || order.side.toUpperCase() !== "BUY" || order.orderType !== "FOK" || order.id.toLowerCase() !== recorded.providerOrderId.toLowerCase()) {
      status = "INCIDENT";
    } else if (["CANCELED", "CANCELLED", "EXPIRED"].includes(order.status.toUpperCase()) && decimalMicros(order.sizeMatched) === 0n) {
      status = "CANCELED";
    } else if (decimalMicros(order.sizeMatched) > 0n && order.associateTrades.length > 0 && order.associateTrades.length <= 15) {
      const trades = await Promise.all(order.associateTrades.map(async (id) => {
        const page = await client.listAccountTrades({ id }).firstPage();
        return page.items.find((trade) => trade.id === id);
      }));
      if (finalPolyTrades(order, trades, client.credentials.key)) {
        const rpcUrl = process.env.POLYGON_RPC_URL;
        if (!rpcUrl || new URL(rpcUrl).protocol !== "https:") throw new TradingError("Polygon finality unavailable", 503);
        const rpc = new JsonRpcProvider(rpcUrl, 137, { staticNetwork: true });
        try {
          const finalized = await rpc.getBlock("finalized");
          const hashes = [...new Set(trades.map((trade) => trade!.transactionHash!))];
          const receipts = await Promise.all(hashes.map((hash) => rpc.getTransactionReceipt(hash)));
          if (finalized && receipts.every((receipt) => receipt && receipt.status === 1 && receipt.blockNumber <= finalized.number)) {
            const spent = observedCollateralDebit(receipts.flatMap((receipt) => receipt!.logs), client.account.wallet, POLY_PUSD_ADDRESS);
            status = spent > 0n && spent <= BigInt(quote.amountMicros) ? "SETTLED" : "INCIDENT";
            observation = { providerStatus: order.status, sizeMatched: order.sizeMatched, spentMicros: spent.toString(), finalizedBlock: finalized.number, transactionHashes: hashes, observedAt: new Date().toISOString() };
          }
        } finally { rpc.destroy(); }
      }
    }
    observation ??= { providerStatus: order.status, sizeMatched: order.sizeMatched, observedAt: new Date().toISOString() };
  } else if (recorded.intent.provider === "DFLOW") {
    const prepared = quote.prepared;
    if (!prepared || prepared.owner === "" || prepared.outputMint !== recorded.intent.mapping.providerMarketId) throw new TradingError("Transaction evidence unavailable", 409);
    const rpc = solanaRpc();
    const result = (await rpc.getSignatureStatuses([recorded.providerOrderId], { searchTransactionHistory: true })).value[0];
    if (result?.err) {
      status = "FAILED";
    } else if (result?.confirmationStatus === "finalized") {
      const transaction = await rpc.getTransaction(recorded.providerOrderId, { commitment: "finalized", maxSupportedTransactionVersion: 0 });
      if (transaction?.meta && !transaction.meta.err) {
        const pre = transaction.meta.preTokenBalances, post = transaction.meta.postTokenBalances;
        if (!pre || !post) throw new TradingError("Finalized token balance evidence unavailable", 503);
        const amount = (rows: typeof pre, mint: string) => rows.filter((balance) => balance.owner === prepared.owner && balance.mint === mint).reduce((sum, balance) => sum + BigInt(balance.uiTokenAmount.amount), 0n);
        const spent = amount(pre, DFLOW_USDC_MINT) - amount(post, DFLOW_USDC_MINT);
        const received = amount(post, prepared.outputMint) - amount(pre, prepared.outputMint);
        const keys = transaction.transaction.message.staticAccountKeys;
        const ownerIndex = keys.findIndex((key) => key.toBase58() === prepared.owner);
        const networkLoss = ownerIndex >= 0 ? transaction.meta.preBalances[ownerIndex]! - transaction.meta.postBalances[ownerIndex]! : Number.POSITIVE_INFINITY;
        status = spent > 0n && spent <= BigInt(prepared.amountMicros) && received >= BigInt(prepared.minOutAmount) && networkLoss <= 5_000_000 ? "SETTLED" : "INCIDENT";
        observation = { slot: transaction.slot, spentMicros: spent.toString(), receivedMicros: received.toString(), networkLamports: networkLoss, observedAt: new Date().toISOString() };
      }
    }
    observation ??= { confirmationStatus: result?.confirmationStatus ?? "not observed", observedAt: new Date().toISOString() };
    // Missing history or expiry alone is not proof that an already-broadcast transaction never landed.
  } else throw new TradingError("Unsupported provider", 409);

  await prisma.$transaction(async (tx) => {
    const previous = recorded.response && typeof recorded.response === "object" && !Array.isArray(recorded.response) ? recorded.response : null;
    const original = previous && "original" in previous ? previous.original : recorded.response;
    const updated = await tx.externalOrder.updateMany({ where: { id, status: { in: pendingStatuses } }, data: { status, response: jsonValue({ original, latestObservation: observation }), lastCheckedAt: new Date(), reconciledAt: status === "SETTLED" || status === "FAILED" || status === "CANCELED" ? new Date() : null } });
    if (updated.count === 1) await tx.tradeIntent.updateMany({ where: { id: recorded.intentId, status: { in: pendingStatuses } }, data: { status } });
  });
  const latest = await prisma.externalOrder.findUnique({ where: { id }, select: { status: true } });
  return { orderId: id, status: latest?.status ?? status, retryable: false };
}
