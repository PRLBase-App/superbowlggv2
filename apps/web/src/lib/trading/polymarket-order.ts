import { TypedDataEncoder, verifyTypedData, hexlify, toUtf8Bytes } from "ethers";
import { OrderSide, OrderType, type SignedOrder, type TypedDataPayload } from "@polymarket/client";
import { TradingError } from "./errors";

export const POLY_EXCHANGES = new Set([
  "0xe111180000d2663c0091e4f400237545b87b996b",
  "0xe2222d279d744050d28e00520010520000310f59",
  "0xe3333700ca9d93003f00f0f71f8515005f6c00aa",
]);

function signingTypes(payload: TypedDataPayload) {
  return Object.fromEntries(Object.entries(payload.types).filter(([name]) => name !== "EIP712Domain").map(([name, fields]) => [name, [...fields]]));
}

export function verifiesTypedSignature(payload: TypedDataPayload, signature: string, owner: string): boolean {
  try { return /^0x[0-9a-fA-F]{130}$/.test(signature) && verifyTypedData(payload.domain, signingTypes(payload), payload.message, signature).toLowerCase() === owner.toLowerCase(); }
  catch { return false; }
}

export function polyAuthPayload(address: string, now = Date.now()): TypedDataPayload {
  return {
    domain: { name: "ClobAuthDomain", version: "1", chainId: 137 },
    types: { EIP712Domain: [{ name: "name", type: "string" }, { name: "version", type: "string" }, { name: "chainId", type: "uint256" }], ClobAuth: [{ name: "address", type: "address" }, { name: "timestamp", type: "string" }, { name: "nonce", type: "uint256" }, { name: "message", type: "string" }] },
    primaryType: "ClobAuth", message: { address, timestamp: String(Math.floor(now / 1000)), nonce: 0, message: "This message attests that I control the given wallet" },
  };
}

export function polyOrderContents(payload: TypedDataPayload, account: string, assetId: string) {
  const contents = payload.message.contents as Record<string, unknown> | undefined;
  if (payload.primaryType !== "TypedDataSign" || payload.domain.name !== "Polymarket CTF Exchange" || !["2", "3"].includes(payload.domain.version || "") || payload.domain.chainId !== 137 || !POLY_EXCHANGES.has(payload.domain.verifyingContract?.toLowerCase() || "")) throw new TradingError("Unexpected Polymarket signing domain", 409);
  if (payload.message.name !== "DepositWallet" || payload.message.version !== "1" || Number(payload.message.chainId) !== 137 || String(payload.message.verifyingContract).toLowerCase() !== account.toLowerCase()) throw new TradingError("Order is not bound to the deposit wallet", 409);
  if (!contents || String(contents.maker).toLowerCase() !== account.toLowerCase() || String(contents.signer).toLowerCase() !== account.toLowerCase() || Number(contents.signatureType) !== 3 || Number(contents.side) !== 0 || BigInt(String(contents.tokenId)) !== BigInt(assetId)) throw new TradingError("Order identity does not match the quote", 409);
  if (BigInt(String(contents.makerAmount)) <= 0n || BigInt(String(contents.takerAmount)) <= 0n || BigInt(String(contents.salt)) > BigInt(Number.MAX_SAFE_INTEGER)) throw new TradingError("Invalid order amounts", 409);
  return contents;
}

// ERC-7739 envelope used by the official SDK's Deposit Wallet owner path.
// The type string is taken from the SDK payload, not a second hard-coded order schema.
export function polySignedOrder(payload: TypedDataPayload, signature: string, owner: string, account: string, assetId: string): { order: SignedOrder; orderHash: string } {
  const contents = polyOrderContents(payload, account, assetId);
  if (!verifiesTypedSignature(payload, signature, owner)) throw new TradingError("Wallet signature does not match the prepared order", 400);
  const orderTypes = { Order: [...payload.types.Order] };
  const contentsType = TypedDataEncoder.from(orderTypes).encodeType("Order");
  const domainHash = TypedDataEncoder.hashDomain(payload.domain);
  const contentsHash = TypedDataEncoder.hashStruct("Order", orderTypes, contents);
  const wrapped = `${signature}${domainHash.slice(2)}${contentsHash.slice(2)}${hexlify(toUtf8Bytes(contentsType)).slice(2)}${contentsType.length.toString(16).padStart(4, "0")}`;
  const order = {
    builder: String(contents.builder), expiration: 0, maker: account, signer: account,
    makerAmount: String(contents.makerAmount), takerAmount: String(contents.takerAmount),
    metadata: String(contents.metadata), orderType: OrderType.FOK, salt: String(contents.salt),
    side: OrderSide.BUY, signatureType: 3, timestamp: String(contents.timestamp), tokenId: assetId, signature: wrapped,
  } as SignedOrder;
  return { order, orderHash: TypedDataEncoder.hash(payload.domain, orderTypes, contents) };
}

export function priceBound(bestAsk: number, tick: number, slippageBps: number): string {
  if (!Number.isFinite(bestAsk) || bestAsk <= 0 || bestAsk >= 1 || !Number.isFinite(tick) || tick <= 0 || !Number.isInteger(slippageBps) || slippageBps < 1 || slippageBps > 50) throw new TradingError("Invalid price inputs", 503);
  const askMicros = BigInt(Math.round(bestAsk * 1_000_000));
  const tickMicros = BigInt(Math.round(tick * 1_000_000));
  const limit = askMicros * BigInt(10_000 + slippageBps) / 10_000n / tickMicros * tickMicros;
  if (limit < askMicros || limit > 1_000_000n - tickMicros) throw new TradingError("No acceptable price within the selected slippage", 409);
  return (Number(limit) / 1_000_000).toFixed(6);
}

export function maximumPolyFeeMicros(sharesMicros: string, notionalMicros: string, maxPrice: number, rate: number, exponent: number, builderRate: number): bigint {
  if ([maxPrice, rate, exponent, builderRate].some((value) => !Number.isFinite(value)) || maxPrice <= 0 || maxPrice >= 1 || rate < 0 || rate > 1 || exponent < 0 || exponent > 8 || builderRate < 0 || builderRate > 0.01) throw new TradingError("Fee data is unavailable or unsupported", 503);
  const p = Math.min(maxPrice, 0.5);
  const platform = Number(sharesMicros) * rate * (p * (1 - p)) ** exponent;
  return BigInt(Math.ceil(platform + Number(notionalMicros) * builderRate));
}
