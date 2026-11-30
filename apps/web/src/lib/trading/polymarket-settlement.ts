import { id } from "ethers";
import type { ClobTrade, OpenOrder } from "@polymarket/client";
import { TradingError } from "./errors";

// Official Polygon collateral proxy; source: /resources/contracts, accessed 2026-10-03.
export const POLY_PUSD_ADDRESS = "0xC011a7E12a19f7B1f670d46F03B03f3342E82DFB";

export function decimalMicros(value: string): bigint {
  if (!/^\d+(?:\.\d{1,6})?$/.test(value)) throw new TradingError("Unsupported provider amount", 503);
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole!) * 1_000_000n + BigInt(fraction.padEnd(6, "0"));
}

// These authenticated reads identify the taker by API-key owner and exact order hash,
// not by a counterparty/maker address. Missing observations never establish failure.
export function finalPolyTrades(order: OpenOrder, trades: (ClobTrade | undefined)[], credentialKey: string) {
  if (new Set(order.associateTrades).size !== order.associateTrades.length || trades.length !== order.associateTrades.length) return false;
  if (!trades.length || !trades.every((trade) => trade && trade.owner === credentialKey && trade.traderSide === "TAKER" && trade.side.toUpperCase() === "BUY" && trade.takerOrderId.toLowerCase() === order.id.toLowerCase() && BigInt(trade.assetId) === BigInt(order.assetId) && ["CONFIRMED", "TRADE_STATUS_CONFIRMED"].includes(trade.status.toUpperCase()) && /^0x[0-9a-fA-F]{64}$/.test(trade.transactionHash || ""))) return false;
  return trades.reduce((total, trade) => total + decimalMicros(trade!.size), 0n) === decimalMicros(order.sizeMatched) && decimalMicros(order.sizeMatched) === decimalMicros(order.originalSize);
}

type ReceiptLog = { address: string; topics: readonly string[]; data: string };
const transferTopic = id("Transfer(address,address,uint256)");

/** Net finalized collateral debit, including fees/refunds present in the receipts. */
export function observedCollateralDebit(logs: readonly ReceiptLog[], wallet: string, collateral: string): bigint {
  const walletTopic = `0x${wallet.slice(2).toLowerCase().padStart(64, "0")}`;
  let debit = 0n;
  for (const log of logs) {
    if (log.address.toLowerCase() !== collateral.toLowerCase() || log.topics[0]?.toLowerCase() !== transferTopic.toLowerCase()) continue;
    if (log.topics.length !== 3 || !/^0x[0-9a-fA-F]{64}$/.test(log.data)) throw new TradingError("Invalid collateral transfer evidence", 503);
    const amount = BigInt(log.data);
    if (log.topics[1]?.toLowerCase() === walletTopic) debit += amount;
    if (log.topics[2]?.toLowerCase() === walletTopic) debit -= amount;
  }
  return debit;
}
