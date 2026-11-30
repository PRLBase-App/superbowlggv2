import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@sbgg/db";
import { createOrDeriveApiKey } from "@polymarket/client/actions";
import { polyAuthPayload, verifiesTypedSignature } from "@/lib/trading/polymarket-order";
import { attachPolyConnection, polyPublic } from "@/lib/trading/polymarket";
import { tradeJson, tradeError, tradingRequest, requireTradeEligibility, TradingError } from "@/lib/trading/server";
import type { TypedDataPayload } from "@polymarket/client";

export const dynamic = "force-dynamic";
const challengeInput = z.object({ walletId: z.string().min(10).max(100), adult: z.literal(true) }).strict();
const connectInput = challengeInput.extend({ challengeId: z.string().min(10).max(100), signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/), authorizeDepositWallet: z.literal(true) }).strict();

export async function POST(request: Request) {
  try {
    const { userId, input } = await tradingRequest(request, "polymarket.connect", challengeInput);
    const { wallet } = await requireTradeEligibility(request, "POLYMARKET", input.walletId, userId, input.adult);
    const payload = polyAuthPayload(wallet.address);
    const challenge = await prisma.walletLinkChallenge.create({ data: {
      userId, chain: "POLYMARKET_AUTH", address: wallet.address, nonce: randomBytes(18).toString("hex"),
      message: JSON.stringify(payload), expiresAt: new Date(Date.now() + 5 * 60_000),
    } });
    return tradeJson({ challengeId: challenge.id, payload, expiresAt: challenge.expiresAt.toISOString() });
  } catch (error) { return tradeError(error); }
}

export async function PATCH(request: Request) {
  try {
    const { userId, input } = await tradingRequest(request, "polymarket.connect", connectInput);
    const { wallet } = await requireTradeEligibility(request, "POLYMARKET", input.walletId, userId, input.adult);
    const challenge = await prisma.walletLinkChallenge.findFirst({ where: { id: input.challengeId, userId, chain: "POLYMARKET_AUTH", address: wallet.address, consumedAt: null, expiresAt: { gt: new Date() } } });
    if (!challenge) throw new TradingError("Authentication challenge expired or used", 409);
    const payload = JSON.parse(challenge.message) as TypedDataPayload;
    if (!verifiesTypedSignature(payload, input.signature, wallet.address)) throw new TradingError("Authentication signature does not match this wallet");
    const claimed = await prisma.walletLinkChallenge.updateMany({ where: { id: challenge.id, consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
    if (claimed.count !== 1) throw new TradingError("Authentication challenge already used", 409);
    const authRequest = { address: wallet.address, signature: input.signature, nonce: 0, timestamp: Number(payload.message.timestamp) } as Parameters<typeof createOrDeriveApiKey>[1];
    const creds = await createOrDeriveApiKey(polyPublic(), authRequest);
    return tradeJson({ connected: true, ...await attachPolyConnection(userId, wallet, creds) });
  } catch (error) { return tradeError(error); }
}

export async function DELETE(request: Request) {
  try {
    const { userId, input } = await tradingRequest(request, "polymarket.connect", z.object({ walletId: z.string().min(10).max(100) }).strict());
    const connection = await prisma.tradingConnection.findFirst({ where: { userId, walletId: input.walletId, provider: "POLYMARKET", revokedAt: null } });
    if (!connection) return tradeJson({ revoked: true });
    const client = await import("@/lib/trading/polymarket").then((module) => module.polyClient(userId, input.walletId));
    // Provider revocation must succeed before claiming it succeeded. Local wallet unlink remains independently available.
    await client.endAuthentication();
    await prisma.tradingConnection.update({ where: { id: connection.id }, data: { revokedAt: new Date(), encryptedCredentials: null, eligibilityStatus: "REVOKED" } });
    return tradeJson({ revoked: true });
  } catch (error) { return tradeError(error); }
}
