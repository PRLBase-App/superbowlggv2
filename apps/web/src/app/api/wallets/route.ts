import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { normalizeWalletAddress, sameSiteMutation, verifyWalletChallenge, walletChallengeMessage } from "@/lib/wallet-link";

export const dynamic = "force-dynamic";
const challengeSchema = z.object({ chain: z.enum(["EVM", "SOLANA"]), address: z.string().min(32).max(100), chainId: z.number().int().optional() });
const verifySchema = z.object({ challengeId: z.string().min(10), signature: z.string().min(64).max(300) });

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
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!sameSiteMutation(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!await available()) return NextResponse.json({ error: "Wallet linking is unavailable" }, { status: 503 });
  const parsed = challengeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid wallet request" }, { status: 400 });
  const { chain, chainId } = parsed.data;
  const address = normalizeWalletAddress(chain, parsed.data.address);
  if (!address || (chain === "EVM" && ![1, 137].includes(chainId ?? 137))) return NextResponse.json({ error: "Unsupported address or network" }, { status: 400 });
  const recent = await prisma.walletLinkChallenge.count({ where: { userId: session.user.id, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } });
  if (recent >= 5) return NextResponse.json({ error: "Too many wallet requests. Try again later." }, { status: 429 });
  const existing = await prisma.connectedWallet.findUnique({ where: { chain_address: { chain, address } }, select: { userId: true } });
  if (existing && existing.userId !== session.user.id) return NextResponse.json({ error: "Wallet belongs to another account" }, { status: 409 });
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + 5 * 60_000);
  const nonce = randomBytes(18).toString("hex");
  const origin = new URL(process.env.APP_URL || request.url).origin;
  const message = walletChallengeMessage({ chain, address, nonce, origin, issuedAt, expiresAt, chainId });
  const challenge = await prisma.walletLinkChallenge.create({ data: { userId: session.user.id, chain, address, nonce, message, expiresAt } });
  return NextResponse.json({ challengeId: challenge.id, message, expiresAt }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!sameSiteMutation(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (!await available()) return NextResponse.json({ error: "Wallet linking is unavailable" }, { status: 503 });
  const parsed = verifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid signature submission" }, { status: 400 });
  const challenge = await prisma.walletLinkChallenge.findUnique({ where: { id: parsed.data.challengeId } });
  if (!challenge || challenge.userId !== session.user.id || challenge.expiresAt <= new Date() || challenge.consumedAt) return NextResponse.json({ error: "Challenge expired or already used" }, { status: 409 });
  const consumed = await prisma.walletLinkChallenge.updateMany({ where: { id: challenge.id, userId: session.user.id, consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
  if (consumed.count !== 1) return NextResponse.json({ error: "Challenge already used" }, { status: 409 });
  if (!verifyWalletChallenge(challenge.chain as "EVM" | "SOLANA", challenge.address, challenge.message, parsed.data.signature)) return NextResponse.json({ error: "Signature does not match the wallet" }, { status: 400 });
  const existing = await prisma.connectedWallet.findUnique({ where: { chain_address: { chain: challenge.chain, address: challenge.address } } });
  if (existing && existing.userId !== session.user.id) return NextResponse.json({ error: "Wallet belongs to another account" }, { status: 409 });
  const wallet = await prisma.connectedWallet.upsert({
    where: { chain_address: { chain: challenge.chain, address: challenge.address } },
    create: { userId: session.user.id, chain: challenge.chain, address: challenge.address, verifiedAt: new Date() },
    update: { verifiedAt: new Date(), revokedAt: null },
  });
  return NextResponse.json({ id: wallet.id, chain: wallet.chain, address: wallet.address, verifiedAt: wallet.verifiedAt }, { headers: { "Cache-Control": "no-store" } });
}
