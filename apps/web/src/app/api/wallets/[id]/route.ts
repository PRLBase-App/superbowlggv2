import { NextResponse } from "next/server";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameSiteMutation } from "@/lib/wallet-link";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!sameSiteMutation(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const { id } = await params;
  const wallet = await prisma.connectedWallet.findFirst({ where: { id, userId: session.user.id, revokedAt: null } });
  if (!wallet) return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
  await prisma.$transaction([
    prisma.connectedWallet.update({ where: { id }, data: { revokedAt: new Date() } }),
    prisma.tradingConnection.updateMany({ where: { walletId: id, userId: session.user.id }, data: { revokedAt: new Date(), encryptedCredentials: null, eligibilityStatus: "REVOKED" } }),
  ]);
  return NextResponse.json({ ok: true });
}
