import { polyClient } from "@/lib/trading/polymarket";
import { bridgeStatus, createDepositAddresses, depositAssetSummary, supportedAssets } from "@/lib/trading/bridge";
import { walletInput } from "@/lib/trading/funds";
import { requireTradeEligibility, tradeJson, tradeError, tradingRequest } from "@/lib/trading/server";

export const dynamic = "force-dynamic";

/**
 * Bridge deposit addresses for the user's Deposit Wallet. Assets sent there are converted to pUSD on Polygon.
 * Deposits only make sense for trading, so the full trading eligibility (region, provider availability) applies.
 */
export async function POST(request: Request) {
  try {
    const { userId, input } = await tradingRequest(request, "polymarket.deposit", walletInput);
    await requireTradeEligibility(request, "POLYMARKET", input.walletId, userId, input.adult);
    const client = await polyClient(userId, input.walletId);
    const [addresses, assets] = await Promise.all([createDepositAddresses(client.account.wallet), supportedAssets().catch(() => [])]);
    const recent = (await Promise.all(Object.values(addresses).filter((address): address is string => Boolean(address)).map((address) => bridgeStatus(address, 3).catch(() => [])))).flat()
      .sort((a, b) => (b.createdTimeMs ?? 0) - (a.createdTimeMs ?? 0)).slice(0, 5);
    return tradeJson({ depositWallet: client.account.wallet, addresses, assets: depositAssetSummary(assets), recent });
  } catch (error) { return tradeError(error); }
}
