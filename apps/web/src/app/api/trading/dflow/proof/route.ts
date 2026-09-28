import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameSiteMutation } from "@/lib/wallet-link";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!sameSiteMutation(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const parsed = z.object({ walletId: z.string().min(10) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid wallet" }, { status: 400 });
  const wallet = await prisma.connectedWallet.findFirst({ where: { id: parsed.data.walletId, userId: session.user.id, chain: "SOLANA", revokedAt: null, verifiedAt: { not: null } } });
  if (!wallet) return NextResponse.json({ error: "Verified Solana wallet required" }, { status: 403 });
  const connection = await prisma.tradingConnection.findUnique({ where: { walletId_provider: { walletId: wallet.id, provider: "DFLOW" } } });
  if (connection && Date.now() - connection.updatedAt.getTime() < 60_000) return NextResponse.json({ status: connection.eligibilityStatus, retryAfter: 60 }, { status: 429 });
  let verified = false;
  try {
    const response = await fetch(`https://proof.dflow.net/verify/${wallet.address}`, { signal: AbortSignal.timeout(7_000), cache: "no-store" });
    if (!response.ok) throw new Error("Proof unavailable");
    const result = await response.json() as { verified?: unknown };
    if (typeof result.verified !== "boolean") throw new Error("Invalid Proof response");
    verified = result.verified;
  } catch {
    return NextResponse.json({ error: "Proof status unavailable; trading remains blocked", status: "UNKNOWN" }, { status: 503 });
  }
  const status = verified ? "VERIFIED" : "UNVERIFIED";
  await prisma.tradingConnection.upsert({
    where: { walletId_provider: { walletId: wallet.id, provider: "DFLOW" } },
    create: { userId: session.user.id, walletId: wallet.id, provider: "DFLOW", eligibilityStatus: status },
    update: { eligibilityStatus: status, revokedAt: null },
  });
  return NextResponse.json({ status }, { headers: { "Cache-Control": "no-store" } });
}
