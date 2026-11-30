import { NextResponse } from "next/server";
import { prisma } from "@sbgg/db";
import { z } from "zod";
import { tradingRequest, tradeJson, tradeError } from "@/lib/trading/server";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId } = await tradingRequest(request, "wallet.unlink", z.object({}).strict());
    const { id } = await params;
    const wallet = await prisma.connectedWallet.findFirst({ where: { id, userId } });
    if (!wallet) return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
    if (wallet.revokedAt) return tradeJson({ ok: true });
    await prisma.$transaction([
      prisma.connectedWallet.update({ where: { id }, data: { revokedAt: new Date() } }),
      prisma.tradingConnection.updateMany({ where: { walletId: id, userId }, data: { revokedAt: new Date(), encryptedCredentials: null, eligibilityStatus: "REVOKED" } }),
    ]);
    return tradeJson({ ok: true });
  } catch (error) { return tradeError(error); }
}
