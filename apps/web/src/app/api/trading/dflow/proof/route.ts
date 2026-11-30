import { z } from "zod";
import { prisma } from "@sbgg/db";
import { tradingRequest, tradeJson, tradeError, TradingError } from "@/lib/trading/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { userId, input } = await tradingRequest(request, "dflow.proof", z.object({ walletId: z.string().min(10).max(100), refresh: z.boolean().optional() }).strict());
    const wallet = await prisma.connectedWallet.findFirst({ where: { id: input.walletId, userId, chain: "SOLANA", revokedAt: null, verifiedAt: { not: null } } });
    if (!wallet) throw new TradingError("Verified Solana wallet required", 403);
    const connection = await prisma.tradingConnection.findUnique({ where: { walletId_provider: { walletId: wallet.id, provider: "DFLOW" } } });
    // This cache is for settings display only. Every quote/prepare/submit independently checks live Proof.
    if (!input.refresh && connection && !connection.revokedAt && Date.now() - connection.updatedAt.getTime() < 60_000) return tradeJson({ status: connection.eligibilityStatus, observedAt: connection.updatedAt.toISOString(), cached: true });
    let verified = false;
    try {
      const response = await fetch(`https://proof.dflow.net/verify/${wallet.address}`, { signal: AbortSignal.timeout(7_000), cache: "no-store", redirect: "error" });
      if (!response.ok) throw new Error("Proof unavailable");
      const result = await response.json() as { verified?: unknown };
      if (typeof result.verified !== "boolean") throw new Error("Invalid Proof response");
      verified = result.verified;
    } catch {
      return tradeJson({ error: "Proof status unavailable; trading remains blocked", status: "UNKNOWN" }, 503);
    }
    const status = verified ? "VERIFIED" : "UNVERIFIED";
    await prisma.tradingConnection.upsert({
      where: { walletId_provider: { walletId: wallet.id, provider: "DFLOW" } },
      create: { userId, walletId: wallet.id, provider: "DFLOW", eligibilityStatus: status },
      update: { eligibilityStatus: status, revokedAt: null },
    });
    return tradeJson({ status, observedAt: new Date().toISOString(), cached: false });
  } catch (error) { return tradeError(error); }
}
