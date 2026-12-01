import { TradingError } from "./errors";
import { WITHDRAW_DESTINATIONS, type WithdrawDestination } from "./withdraw-destinations";
export { WITHDRAW_DESTINATIONS, validRecipient, type AddressFamily, type WithdrawDestination } from "./withdraw-destinations";

/**
 * Polymarket Bridge (https://docs.polymarket.com/trading/bridge/deposit): deposit addresses that convert
 * assets from other chains into pUSD for a Deposit Wallet, and withdrawal addresses that bridge pUSD out.
 * Requests leave through the Polymarket egress dispatcher like every other *.polymarket.com call.
 */
const BRIDGE = "https://bridge.polymarket.com";
const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export interface BridgeAddresses { evm: string | null; svm: string | null; btc: string | null; tron: string | null }
export interface SupportedAsset { chainId: string; chainName: string; symbol: string; name: string; address: string; decimals: number | null; minCheckoutUsd: number | null }

function builderHeader(): Record<string, string> {
  const code = process.env.POLYMARKET_BUILDER_CODE?.trim();
  // Optional attribution header; a malformed code would make the bridge reject the request, so omit it.
  return code && /^0x[0-9a-fA-F]{64}$/.test(code) ? { "X-Builder-Code": code } : {};
}

async function bridgeJson(path: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(`${BRIDGE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Accept: "application/json", ...builderHeader(), ...init.headers },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new TradingError("The Polymarket bridge is temporarily unavailable", 503);
  return body;
}

export function parseBridgeAddresses(body: unknown): BridgeAddresses {
  const root = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const nested = root.address && typeof root.address === "object" ? (root.address as Record<string, unknown>) : root;
  const pick = (key: string) => (typeof nested[key] === "string" && (nested[key] as string).length >= 20 ? nested[key] as string : null);
  const addresses = { evm: pick("evm"), svm: pick("svm"), btc: pick("btc"), tron: pick("tron") };
  if (addresses.evm && !EVM_ADDRESS.test(addresses.evm)) throw new TradingError("Unexpected bridge address format", 502);
  return addresses;
}

export async function createDepositAddresses(depositWallet: string): Promise<BridgeAddresses> {
  if (!EVM_ADDRESS.test(depositWallet)) throw new TradingError("Invalid deposit wallet", 400);
  return parseBridgeAddresses(await bridgeJson("/deposit", { method: "POST", body: JSON.stringify({ address: depositWallet }) }));
}

/** Generate only at the moment of withdrawal (per Polymarket guidance); each address is bound to one destination. */
export async function createWithdrawalAddresses(input: { depositWallet: string; toChainId: string; toTokenAddress: string; recipient: string }): Promise<BridgeAddresses> {
  if (!EVM_ADDRESS.test(input.depositWallet)) throw new TradingError("Invalid deposit wallet", 400);
  if (!/^\d{1,12}$/.test(input.toChainId)) throw new TradingError("Choose a supported destination chain", 400);
  if (input.recipient.length < 20 || input.recipient.length > 100) throw new TradingError("Enter a valid destination address", 400);
  return parseBridgeAddresses(await bridgeJson("/withdraw", { method: "POST", body: JSON.stringify({ address: input.depositWallet, toChainId: input.toChainId, toTokenAddress: input.toTokenAddress, recipientAddr: input.recipient }) }));
}

let assetsCache: { at: number; assets: SupportedAsset[] } | null = null;

export async function supportedAssets(): Promise<SupportedAsset[]> {
  if (assetsCache && Date.now() - assetsCache.at < 3_600_000) return assetsCache.assets;
  const body = await bridgeJson("/supported-assets") as { supportedAssets?: unknown[] };
  const assets = (Array.isArray(body.supportedAssets) ? body.supportedAssets : []).flatMap((raw): SupportedAsset[] => {
    const row = raw as Record<string, unknown>;
    const token = (row.token ?? {}) as Record<string, unknown>;
    if (typeof row.chainId !== "string" && typeof row.chainId !== "number") return [];
    return [{
      chainId: String(row.chainId), chainName: String(row.chainName ?? row.chainId), symbol: String(token.symbol ?? ""), name: String(token.name ?? ""),
      address: String(token.address ?? ""), decimals: typeof token.decimals === "number" ? token.decimals : null,
      minCheckoutUsd: typeof row.minCheckoutUsd === "number" ? row.minCheckoutUsd : null,
    }];
  });
  assetsCache = { at: Date.now(), assets };
  return assets;
}

/** Polymarket collateral on Polygon (6 decimals). Withdrawals always send pUSD to the bridge's `evm` address. */
export const PUSD_POLYGON = "0xC011a7E12a19f7B1f670d46F03B03f3342E82DFB";
export const POLYGON_CHAIN_ID = "137";

/** Resolve a reviewed destination that the bridge still supports; returns its current minimum in micros. */
export function resolveDestination(id: string, assets: SupportedAsset[]): { destination: WithdrawDestination; minimumMicros: bigint } {
  const destination = WITHDRAW_DESTINATIONS.find((candidate) => candidate.id === id);
  if (!destination) throw new TradingError("Choose a supported withdrawal destination", 400);
  const listed = assets.find((asset) => asset.chainId === destination.chainId && asset.address.toLowerCase() === destination.token.toLowerCase());
  if (!listed) throw new TradingError("This destination is temporarily not supported by the Polymarket bridge", 409);
  const minimumUsd = Math.max(listed.minCheckoutUsd ?? 2, 1);
  return { destination, minimumMicros: BigInt(Math.ceil(minimumUsd * 1_000_000)) };
}

export interface BridgeTransaction { fromChainId: string; fromAmountBaseUnit: string; toChainId: string; status: string; txHash: string | null; createdTimeMs: number | null }

export function parseBridgeStatus(body: unknown): BridgeTransaction[] {
  const rows = body && typeof body === "object" && Array.isArray((body as { transactions?: unknown }).transactions) ? (body as { transactions: unknown[] }).transactions : [];
  return rows.flatMap((raw): BridgeTransaction[] => {
    const row = raw && typeof raw === "object" ? raw as Record<string, unknown> : null;
    if (!row || typeof row.status !== "string") return [];
    return [{
      fromChainId: String(row.fromChainId ?? ""), fromAmountBaseUnit: String(row.fromAmountBaseUnit ?? "0"), toChainId: String(row.toChainId ?? ""),
      status: row.status, txHash: typeof row.txHash === "string" ? row.txHash : null, createdTimeMs: typeof row.createdTimeMs === "number" ? row.createdTimeMs : null,
    }];
  });
}

/** Newest-first transfers seen at a bridge address (deposit or withdrawal). */
export async function bridgeStatus(bridgeAddress: string, limit = 5): Promise<BridgeTransaction[]> {
  if (!/^[0-9A-Za-z]{20,100}$/.test(bridgeAddress)) throw new TradingError("Invalid bridge address", 400);
  return parseBridgeStatus(await bridgeJson(`/status/${bridgeAddress}?limit=${Math.min(Math.max(limit, 1), 20)}`));
}

export interface BridgeQuote { estOutputUsd: number | null; estCheckoutTimeMs: number | null; totalImpactUsd: number | null; minReceived: number | null }

/** Best-effort fee preview; a missing quote never blocks a withdrawal the user explicitly confirms. */
export async function withdrawalQuote(input: { amountMicros: bigint; destination: WithdrawDestination; recipient: string }): Promise<BridgeQuote | null> {
  try {
    const body = await bridgeJson("/quote", { method: "POST", body: JSON.stringify({
      fromAmountBaseUnit: input.amountMicros.toString(), fromChainId: POLYGON_CHAIN_ID, fromTokenAddress: PUSD_POLYGON,
      recipientAddress: input.recipient, toChainId: input.destination.chainId, toTokenAddress: input.destination.token,
    }) }) as Record<string, unknown>;
    const fees = (body.estFeeBreakdown ?? {}) as Record<string, unknown>;
    const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
    return { estOutputUsd: num(body.estOutputUsd), estCheckoutTimeMs: num(body.estCheckoutTimeMs), totalImpactUsd: num(fees.totalImpactUsd), minReceived: num(fees.minReceived) };
  } catch { return null; }
}

/** Assets shown next to the deposit addresses, grouped by the address family the user must send to. */
export function depositAssetSummary(assets: SupportedAsset[]) {
  const wanted = new Set(["USDC", "USDT", "USDC.e", "ETH", "SOL", "BTC", "pUSD"]);
  const chainFamily = (asset: SupportedAsset): "evm" | "svm" | "btc" | "tron" => (asset.chainName === "Solana" ? "svm" : asset.chainName === "Bitcoin" ? "btc" : asset.chainName === "Tron" ? "tron" : "evm");
  const seen = new Set<string>();
  return assets.filter((asset) => wanted.has(asset.symbol) && !/lightning|hypercore|lighter/i.test(asset.chainName)).flatMap((asset) => {
    const key = `${asset.chainName}:${asset.symbol}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ family: chainFamily(asset), chain: asset.chainName, symbol: asset.symbol, minimumUsd: asset.minCheckoutUsd }];
  });
}
