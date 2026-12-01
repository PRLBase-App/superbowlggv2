import { polyClient } from "@/lib/trading/polymarket";
import { accountState, recentOperations, requireFundsAccess, walletInput } from "@/lib/trading/funds";
import { tradeJson, tradeError, tradingRequest } from "@/lib/trading/server";

export const dynamic = "force-dynamic";

/** Balance, trading-approval state and recent deposits/withdrawals for the user's Polymarket Deposit Wallet. */
export async function POST(request: Request) {
  try {
    const { userId, input } = await tradingRequest(request, "polymarket.account", walletInput);
    await requireFundsAccess(userId, input.walletId);
    const client = await polyClient(userId, input.walletId);
    const [state, operations] = await Promise.all([accountState(client), recentOperations(userId)]);
    return tradeJson({ ...state, operations });
  } catch (error) { return tradeError(error); }
}
