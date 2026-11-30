import { prisma } from "@sbgg/db";
import { rolloutMode } from "@/lib/trading/policy";
import { polymarketServerAvailability } from "@/lib/trading/readiness";
import { tradeJson, tradeError } from "@/lib/trading/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Read-only infrastructure status, not a user's eligibility or a trading quote. */
export async function GET() {
  try {
    const [flags, serverAvailability] = await Promise.all([
      prisma.featureFlag.findMany({ where: { key: { in: ["trading.polymarket", "trading.polymarket.quotes", "trading.dflow", "trading.dflow.quotes"] } } }),
      polymarketServerAvailability(),
    ]);
    const enabled = (key: string) => flags.some((flag) => flag.key === key && flag.enabled);
    return tradeJson({
      observedAt: new Date().toISOString(),
      providers: {
        polymarket: {
          rollout: rolloutMode("POLYMARKET"),
          quoteFlagEnabled: enabled("trading.polymarket.quotes"),
          orderFlagEnabled: enabled("trading.polymarket"),
          serverAvailability,
          message: serverAvailability.status === "RESTRICTED" ? "Polymarket currently restricts this server connection. In-app trading is unavailable." : serverAvailability.status === "UNKNOWN" ? "Polymarket availability could not be verified. In-app trading remains unavailable." : !enabled("trading.polymarket.quotes") ? "Polymarket quote preparation is not enabled." : "Provider availability does not establish your eligibility. Verified location, wallet ownership, balance, approvals and an individual order signature are still required.",
        },
        dflow: {
          rollout: rolloutMode("DFLOW"),
          quoteFlagEnabled: enabled("trading.dflow.quotes"),
          orderFlagEnabled: enabled("trading.dflow"),
          supportedExecution: "sync-v0-only",
          message: !enabled("trading.dflow.quotes") ? "dFlow trading is not enabled. Proof/KYC setup remains available." : "Fresh Proof/KYC, verified location and a server-validated supported route are required. Async routes are not supported.",
        },
      },
      scope: "Infrastructure observation only; no user eligibility, KYC approval, account quote, order submission or money-test result.",
    });
  } catch (error) { return tradeError(error); }
}
