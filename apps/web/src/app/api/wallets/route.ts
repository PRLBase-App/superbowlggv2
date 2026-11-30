import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { normalizeWalletAddress, verifyWalletChallenge, walletChallengeMessage } from "@/lib/wallet-link";
import { tradingRequest, tradeJson, tradeError } from "@/lib/trading/server";

export const dynamic = "force-dynamic";
const challengeSchema = z.object({ chain: z.enum(["EVM", "SOLANA"]), address: z.string().min(32).max(100), chainId: z.number().int().optional() }).strict();
const verifySchema = z.object({ challengeId: z.string().min(10).max(100), signature: z.string().min(64).max(300) }).strict();

async function available() {
  const flag = await prisma.featureFlag.findUnique({ where: { key: "wallet.connect" }, select: { enabled: true } });
  return flag?.enabled === true && Boolean(process.env.NEXT_PUBLIC_REOWN_PROJECT_ID);
}

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const wallets = await prisma.connectedWallet.findMany({ where: { userId: session.user.id, revokedAt: null }, select: { id: true, chain: true, address: true, verifiedAt: true }, orderBy: { verifiedAt: "desc" } });
  return NextResponse.json({ wallets }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  try {
    const { userId, input } = await tradingRequest(request, "wallet.challenge", challengeSchema);
    if (!await available()) return NextResponse.json({ error: "Wallet linking is unavailable" }, { status: 503 });
    const { chain, chainId } = input;
    const address = normalizeWalletAddress(chain, input.address);
    if (!address || (chain === "EVM" && ![1, 137].includes(chainId ?? 137))) return NextResponse.json({ error: "Unsupported address or network" }, { status: 400 });
    const recent = await prisma.walletLinkChallenge.count({ where: { userId, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } });
    if (recent >= 5) return NextResponse.json({ error: "Too many wallet requests. Try again later." }, { status: 429 });
    const existing = await prisma.connectedWallet.findUnique({ where: { chain_address: { chain, address } }, select: { userId: true } });
    if (existing && existing.userId !== userId) return NextResponse.json({ error: "Wallet belongs to another account" }, { status: 409 });
    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + 5 * 60_000);
    const nonce = randomBytes(18).toString("hex");
    const origin = new URL(process.env.APP_URL || request.url).origin;
    const message = walletChallengeMessage({ chain, address, nonce, origin, issuedAt, expiresAt, chainId });
    const challenge = await prisma.walletLinkChallenge.create({ data: { userId, chain, address, nonce, message, expiresAt } });
    return tradeJson({ challengeId: challenge.id, message, expiresAt });
  } catch (error) { return tradeError(error); }
}

export async function PATCH(request: Request) {
  try {
    const { userId, input } = await tradingRequest(request, "wallet.verify", verifySchema);
    if (!await available()) return NextResponse.json({ error: "Wallet linking is unavailable" }, { status: 503 });
    const challenge = await prisma.walletLinkChallenge.findUnique({ where: { id: input.challengeId } });
    if (!challenge || challenge.userId !== userId || challenge.expiresAt <= new Date() || challenge.consumedAt) return NextResponse.json({ error: "Challenge expired or already used" }, { status: 409 });
    const consumed = await prisma.walletLinkChallenge.updateMany({ where: { id: challenge.id, userId, consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
    if (consumed.count !== 1) return NextResponse.json({ error: "Challenge already used" }, { status: 409 });
    if (!verifyWalletChallenge(challenge.chain as "EVM" | "SOLANA", challenge.address, challenge.message, input.signature)) return NextResponse.json({ error: "Signature does not match the wallet" }, { status: 400 });
    const existing = await prisma.connectedWallet.findUnique({ where: { chain_address: { chain: challenge.chain, address: challenge.address } } });
    if (existing && existing.userId !== userId) return NextResponse.json({ error: "Wallet belongs to another account" }, { status: 409 });
    // A concurrent first link must hit the unique constraint, never silently update another user's wallet.
    const wallet = existing ? await prisma.connectedWallet.update({ where: { id: existing.id }, data: { verifiedAt: new Date(), revokedAt: null } }) : await prisma.connectedWallet.create({ data: { userId, chain: challenge.chain, address: challenge.address, verifiedAt: new Date() } });
    return tradeJson({ id: wallet.id, chain: wallet.chain, address: wallet.address, verifiedAt: wallet.verifiedAt });
  } catch (error) { return tradeError(error); }
}
