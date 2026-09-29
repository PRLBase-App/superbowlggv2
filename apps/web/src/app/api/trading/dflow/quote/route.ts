import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameSiteMutation } from "@/lib/wallet-link";
import { DFLOW_USDC_MINT, dflowApiBase, dflowMarketForMint, validatedDflowQuote } from "@/lib/dflow-quote";

export const dynamic = "force-dynamic";

const inputSchema = z.object({
  walletId: z.string().min(10),
  mappingId: z.string().min(10),
  amountMicros: z.string().regex(/^[1-9]\d{0,8}$/).refine((value) => {
    const amount = Number(value);
    return amount >= 1_000_000 && amount <= 25_000_000;
  }),
  slippageBps: z.number().int().min(1).max(50),
});

function noStore(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Produces an indicative intent only. No transaction bytes or signing authority leave this endpoint. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return noStore({ error: "Sign in required" }, 401);
  if (!sameSiteMutation(request)) return noStore({ error: "Invalid origin" }, 403);
  const idempotencyKey = request.headers.get("idempotency-key");
  if (!idempotencyKey || !/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey)) return noStore({ error: "Idempotency-Key required" }, 400);
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return noStore({ error: "Invalid quote request" }, 400);
  const { walletId, mappingId, amountMicros, slippageBps } = parsed.data;

  const [readFlag, tradeFlag, wallet, mapping, prior] = await Promise.all([
    prisma.featureFlag.findUnique({ where: { key: "markets.read" }, select: { enabled: true } }),
    prisma.featureFlag.findUnique({ where: { key: "trading.dflow" }, select: { enabled: true } }),
    prisma.connectedWallet.findFirst({ where: { id: walletId, userId: session.user.id, chain: "SOLANA", verifiedAt: { not: null }, revokedAt: null } }),
    prisma.externalMarketMapping.findFirst({ where: {
      id: mappingId, provider: "DFLOW", status: "VERIFIED", verifiedAt: { not: null },
      game: { status: { in: ["SCHEDULED", "LIVE"] }, league: { slug: "NFL" } },
    }, include: { game: { select: { id: true, scheduledAt: true, status: true } } } }),
    prisma.tradeIntent.findUnique({ where: { userId_idempotencyKey: { userId: session.user.id, idempotencyKey } } }),
  ]);
  if (!readFlag?.enabled || !tradeFlag?.enabled) return noStore({ error: "dFlow quotes are not enabled" }, 503);
  if (!wallet) return noStore({ error: "Verified Solana wallet required" }, 403);
  if (!mapping) return noStore({ error: "Verified NFL market mapping required" }, 404);
  const connection = await prisma.tradingConnection.findUnique({ where: { walletId_provider: { walletId, provider: "DFLOW" } } });
  if (!connection || connection.userId !== session.user.id || connection.revokedAt || connection.eligibilityStatus !== "VERIFIED") {
    return noStore({ error: "dFlow Proof/KYC verification required" }, 403);
  }
  const metadataBase = dflowApiBase(process.env.DFLOW_METADATA_API_BASE, "metadata");
  const tradeBase = dflowApiBase(process.env.DFLOW_TRADE_API_BASE, "trade");
  const apiKey = process.env.DFLOW_API_KEY;
  if (!metadataBase || !tradeBase || !apiKey) return noStore({ error: "dFlow quote service unavailable" }, 503);

  try {
    const proof = await fetch(`https://proof.dflow.net/verify/${wallet.address}`, { signal: AbortSignal.timeout(7_000), cache: "no-store" });
    if (!proof.ok) return noStore({ error: "Proof/KYC status unavailable; quotes remain blocked" }, 503);
    const proofStatus = (await proof.json() as { verified?: unknown }).verified;
    if (typeof proofStatus !== "boolean") return noStore({ error: "Proof/KYC status unavailable; quotes remain blocked" }, 503);
    if (!proofStatus) {
      await prisma.tradingConnection.update({ where: { id: connection.id }, data: { eligibilityStatus: "UNVERIFIED" } });
      return noStore({ error: "Current dFlow Proof/KYC verification required" }, 403);
    }
    if (prior) {
      const recorded = prior.quote as Record<string, unknown>;
      if (prior.provider !== "DFLOW" || prior.mappingId !== mappingId || recorded.walletId !== walletId || recorded.amountMicros !== amountMicros || recorded.slippageBps !== slippageBps) {
        return noStore({ error: "Idempotency-Key already used for another request" }, 409);
      }
      if (prior.expiresAt <= new Date()) return noStore({ error: "Quote expired; use a new Idempotency-Key" }, 409);
      return noStore({ intentId: prior.id, expiresAt: prior.expiresAt.toISOString(), quote: recorded.indicative });
    }
    const recent = await prisma.tradeIntent.count({ where: { userId: session.user.id, createdAt: { gte: new Date(Date.now() - 60_000) } } });
    if (recent >= 5) return noStore({ error: "Quote rate limit reached" }, 429);

    const metadataUrl = new URL(`/api/v1/market/by-mint/${mapping.providerMarketId}`, metadataBase);
    const metadataResponse = await fetch(metadataUrl, { headers: { "x-api-key": apiKey }, signal: AbortSignal.timeout(8_000), cache: "no-store" });
    if (!metadataResponse.ok) return noStore({ error: "Market metadata unavailable" }, 503);
    const market = dflowMarketForMint(await metadataResponse.json(), mapping.providerMarketId, mapping.providerEventId);
    if (!market) return noStore({ error: "Market is not available for this verified outcome" }, 409);

    const quoteUrl = new URL("/order", tradeBase);
    quoteUrl.searchParams.set("inputMint", DFLOW_USDC_MINT);
    quoteUrl.searchParams.set("outputMint", mapping.providerMarketId);
    quoteUrl.searchParams.set("amount", amountMicros);
    quoteUrl.searchParams.set("slippageBps", String(slippageBps));
    quoteUrl.searchParams.set("predictionMarketSlippageBps", String(slippageBps));
    // Omitting userPublicKey requests a non-executable quote; no transaction is returned to the browser.
    const quoteResponse = await fetch(quoteUrl, { headers: { "x-api-key": apiKey }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (!quoteResponse.ok) return noStore({ error: "No executable dFlow route is currently available" }, 503);
    const indicative = validatedDflowQuote(await quoteResponse.json(), mapping.providerMarketId, amountMicros, slippageBps);
    if (!indicative) return noStore({ error: "dFlow quote failed safety validation" }, 503);

    const expiresAt = new Date(Date.now() + 30_000);
    const quote = { walletId, amountMicros, slippageBps, indicative, marketTicker: market.ticker, outcome: market.outcome, settlementMint: DFLOW_USDC_MINT, provider: "DFLOW" };
    const intent = await prisma.tradeIntent.create({ data: {
      userId: session.user.id, gameId: mapping.gameId, mappingId, provider: "DFLOW", idempotencyKey,
      status: "QUOTED", maxLoss: Number(amountMicros) / 1_000_000, quote: quote as Prisma.InputJsonValue, expiresAt,
    } });
    return noStore({ intentId: intent.id, expiresAt: expiresAt.toISOString(), quote: indicative, market: { ticker: market.ticker, outcome: market.outcome } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return noStore({ error: "Idempotency-Key already used; retry with the same request" }, 409);
    console.error("[dflow] indicative quote unavailable", error);
    return noStore({ error: "dFlow quote service unavailable" }, 503);
  }
}
