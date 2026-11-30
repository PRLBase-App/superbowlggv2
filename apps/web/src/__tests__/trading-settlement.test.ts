import { describe, expect, it } from "vitest";
import { id } from "ethers";
import type { ClobTrade, OpenOrder } from "@polymarket/client";
import { decimalMicros, finalPolyTrades, observedCollateralDebit } from "@/lib/trading/polymarket-settlement";

// Deliberately synthetic finalized-read fixtures. No live account/order/trade is created.
const hash = `0x${"12".repeat(32)}`, txHash = `0x${"34".repeat(32)}`;
const order = { id: hash, assetId: "123", owner: "test-key", side: "BUY", originalSize: "2", sizeMatched: "2", associateTrades: ["test-trade"] } as OpenOrder;
const trade = { id: "test-trade", takerOrderId: hash, assetId: "123", owner: "test-key", traderSide: "TAKER", side: "BUY", size: "2", status: "TRADE_STATUS_CONFIRMED", transactionHash: txHash } as ClobTrade;

describe("Polymarket finalized order evidence", () => {
  it("supports the current SDK's prefixed confirmed status and exact full FOK fill", () => {
    expect(finalPolyTrades(order, [trade], "test-key")).toBe(true);
    expect(finalPolyTrades(order, [{ ...trade, status: "CONFIRMED" }], "test-key")).toBe(true);
  });
  it("does not treat partial, unmatched, different-account or unfinalized observations as settlement", () => {
    for (const changed of [{ owner: "other-key" }, { traderSide: "MAKER" as const }, { takerOrderId: `0x${"56".repeat(32)}` }, { assetId: "456" }, { side: "SELL" }, { size: "1" }, { status: "TRADE_STATUS_MINED" }, { transactionHash: undefined }]) {
      expect(finalPolyTrades(order, [{ ...trade, ...changed } as ClobTrade], "test-key")).toBe(false);
    }
    expect(finalPolyTrades({ ...order, sizeMatched: "1" } as OpenOrder, [{ ...trade, size: "1" } as ClobTrade], "test-key")).toBe(false);
    expect(finalPolyTrades(order, [undefined], "test-key")).toBe(false);
    expect(finalPolyTrades({ ...order, associateTrades: ["test-trade", "test-trade"] }, [trade, trade], "test-key")).toBe(false);
  });
  it("keeps measured zero and large amounts precise, rejecting unsupported decimals", () => {
    expect(decimalMicros("0")).toBe(0n);
    expect(decimalMicros("9007199254740993.000001")).toBe(9007199254740993000001n);
    expect(() => decimalMicros("0.0000001")).toThrow();
  });
  it("audits net collateral debits and refunds, excluding other tokens/wallets", () => {
    const wallet = `0x${"11".repeat(20)}`, other = `0x${"22".repeat(20)}`, collateral = `0x${"33".repeat(20)}`;
    const topic = (address: string) => `0x${address.slice(2).padStart(64, "0")}`;
    const log = (from: string, to: string, amount: bigint, address = collateral) => ({ address, topics: [id("Transfer(address,address,uint256)"), topic(from), topic(to)], data: `0x${amount.toString(16).padStart(64, "0")}` });
    expect(observedCollateralDebit([log(wallet, other, 1_050_000n), log(other, wallet, 50_000n), log(other, other, 9_000_000n), log(wallet, other, 9_000_000n, other)], wallet, collateral)).toBe(1_000_000n);
    expect(observedCollateralDebit([], wallet, collateral)).toBe(0n);
    expect(() => observedCollateralDebit([{ ...log(wallet, other, 1n), data: "0xinvalid" }], wallet, collateral)).toThrow();
  });
});
