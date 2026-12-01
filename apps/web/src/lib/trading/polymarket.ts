import { prisma } from "@sbgg/db";
import { AssetType, createPublicClient, createSecureClient, forkEnvironmentConfig, SignerType, WalletType, type AccountIdentity, type ApiKeyCreds, type Signer } from "@polymarket/client";
import { builderApiKey } from "@polymarket/client/node";
import { fetchBalanceAllowance } from "@polymarket/client/actions";
import { openCredentials, sealCredentials } from "./crypto";
import { TradingError } from "./errors";

export type PolyConnection = { account: AccountIdentity; credentials: ApiKeyCreds };

export function polyEnvironment() {
  const rpc = process.env.POLYGON_RPC_URL;
  if (!rpc || new URL(rpc).protocol !== "https:") throw new TradingError("Polygon RPC is not configured", 503);
  return forkEnvironmentConfig({ name: "superbowl-production", rpc, relayerMaxPolls: 10, relayerPollFrequencyMs: 500 });
}

export function polyBuilder() {
  const key = process.env.POLYMARKET_BUILDER_API_KEY;
  const secret = process.env.POLYMARKET_BUILDER_SECRET;
  const passphrase = process.env.POLYMARKET_BUILDER_PASSPHRASE;
  if (!key || !secret || !passphrase) throw new TradingError("Superbowl builder authentication is not configured", 503);
  return builderApiKey({ key, secret, passphrase });
}

export function readOnlySigner(address: string): Signer {
  const deny = async (): Promise<never> => { throw new TradingError("Server has no wallet signing authority", 503); };
  return { getAddress: async () => address as AccountIdentity["signer"], signTypedData: deny, signMessage: deny, sendTransaction: deny };
}

function context(userId: string, walletId: string) { return `superbowl:POLYMARKET:${userId}:${walletId}`; }

export async function attachPolyConnection(userId: string, wallet: { id: string; address: string }, credentials: ApiKeyCreds) {
  // Validate the encryption configuration BEFORE asking the relayer to deploy a wallet.
  sealCredentials(null, context(userId, wallet.id));
  const client = await createSecureClient({ environment: polyEnvironment(), signer: readOnlySigner(wallet.address), credentials, apiKey: polyBuilder() });
  if (client.account.signerType !== SignerType.OWNER || client.account.walletType !== WalletType.DEPOSIT_WALLET || client.account.signer.toLowerCase() !== wallet.address.toLowerCase()) throw new TradingError("A deterministic owner-controlled Deposit Wallet is required", 403);
  const stored: PolyConnection = { account: client.account, credentials: client.credentials };
  await prisma.tradingConnection.upsert({
    where: { walletId_provider: { walletId: wallet.id, provider: "POLYMARKET" } },
    create: { userId, walletId: wallet.id, provider: "POLYMARKET", eligibilityStatus: "CONNECTED", encryptedCredentials: sealCredentials(stored, context(userId, wallet.id)) },
    update: { eligibilityStatus: "CONNECTED", revokedAt: null, encryptedCredentials: sealCredentials(stored, context(userId, wallet.id)) },
  });
  return { depositWallet: client.account.wallet };
}

export async function polyClient(userId: string, walletId: string) {
  const connection = await prisma.tradingConnection.findFirst({ where: { userId, walletId, provider: "POLYMARKET", revokedAt: null, encryptedCredentials: { not: null }, wallet: { verifiedAt: { not: null }, revokedAt: null } }, include: { wallet: true } });
  if (!connection?.encryptedCredentials) throw new TradingError("Connect Polymarket in wallet settings first", 403);
  const stored = openCredentials<PolyConnection>(connection.encryptedCredentials, context(userId, walletId));
  if (stored.account.signerType !== SignerType.OWNER || stored.account.walletType !== WalletType.DEPOSIT_WALLET || stored.account.signer.toLowerCase() !== connection.wallet.address.toLowerCase()) throw new TradingError("Provider connection does not match this wallet", 403);
  const client = await createSecureClient({ environment: polyEnvironment(), apiKey: polyBuilder(), wallet: stored.account.wallet, credentials: stored.credentials, signer: readOnlySigner(connection.wallet.address) });
  if (client.account.signerType !== SignerType.OWNER || client.account.walletType !== WalletType.DEPOSIT_WALLET || client.account.wallet.toLowerCase() !== stored.account.wallet.toLowerCase()) throw new TradingError("Provider account identity changed; reconnect your wallet", 403);
  return client;
}

export function polyPublic() { return createPublicClient({ environment: polyEnvironment() }); }

export async function polyBuyingPower(client: Awaited<ReturnType<typeof polyClient>>, budgetMicros: string) {
  const [closedOnly, approvals, balances] = await Promise.all([
    client.fetchClosedOnlyMode(), client.fetchTradingApprovalsState(), fetchBalanceAllowance(client, { assetType: AssetType.COLLATERAL }),
  ]);
  if (closedOnly) throw new TradingError("This Polymarket account cannot open new positions", 403);
  if (!approvals.isFullyApproved) throw new TradingError("Enable trading on the Funds page (one free signature) before quoting", 409);
  if (BigInt(balances.balance) < BigInt(budgetMicros)) throw new TradingError("Insufficient pUSD balance; add funds on the Funds page", 409);
}

export async function polyMarket(assetId: string, eventId: string) {
  if (!/^(?:[1-9]\d{0,77}|0x[0-9a-fA-F]{64})$/.test(assetId)) throw new TradingError("Unsupported mapped asset", 409);
  const url = new URL("https://gamma-api.polymarket.com/markets");
  url.searchParams.set("clob_token_ids", assetId);
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7_000) });
  const rows = response.ok ? await response.json() as Record<string, unknown>[] : [];
  if (!Array.isArray(rows)) throw new TradingError("Market metadata unavailable", 503);
  for (const row of rows) {
    let assets: string[] = [], outcomes: string[] = [];
    try {
      assets = typeof row.clobTokenIds === "string" ? JSON.parse(row.clobTokenIds) : row.clobTokenIds as string[];
      outcomes = typeof row.outcomes === "string" ? JSON.parse(row.outcomes) : row.outcomes as string[];
    } catch { continue; }
    const index = Array.isArray(assets) ? assets.findIndex((value) => BigInt(value) === BigInt(assetId)) : -1;
    const matches = Array.isArray(row.events) && row.events.some((event: { id?: unknown }) => String(event.id) === eventId);
    if (index < 0 || !matches || row.active !== true || row.closed !== false || row.acceptingOrders !== true || row.enableOrderBook !== true || !/^0x[0-9a-fA-F]{64}$/.test(String(row.conditionId)) || !Array.isArray(outcomes) || typeof outcomes[index] !== "string") continue;
    return { conditionId: String(row.conditionId), outcome: outcomes[index]!, feesEnabled: row.feesEnabled };
  }
  throw new TradingError("The reviewed event/outcome is not accepting orders", 409);
}

export async function observedPolyFees(conditionId: string, feesEnabled: unknown) {
  // SDK metadata defaults absent fees to zero. Require an observed declaration instead.
  const response = await fetch(`https://clob.polymarket.com/clob-markets/${conditionId}`, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7_000) });
  if (!response.ok) throw new TradingError("Current fee data unavailable", 503);
  const raw = await response.json() as { fd?: { r?: unknown; e?: unknown } | null };
  if (raw.fd && typeof raw.fd.r === "number" && typeof raw.fd.e === "number") return { rate: raw.fd.r, exponent: raw.fd.e };
  if (feesEnabled === false && raw.fd == null) return { rate: 0, exponent: 0 };
  throw new TradingError("Current market fees are unknown", 503);
}
