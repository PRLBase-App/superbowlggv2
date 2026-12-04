import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { jurisdictionAllowed, managedMappingCurrent, rolloutAllowsOrders, providerGeoAllows, trustedGeo, type TradingProvider } from "./policy";
import { TradingError } from "./errors";
export { TradingError } from "./errors";

export function tradeJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "Vary": "Cookie" } });
}

export function tradeError(error: unknown) {
  if (error instanceof TradingError) return tradeJson({ error: error.message }, error.status);
  if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) return tradeJson({ error: "Concurrent request; reload the existing intent before retrying" }, 409);
  // SDK exceptions can contain credential headers, provider bodies and RPC secrets. Never log them.
  console.error("[trading] operation unavailable", { type: error instanceof Error ? error.name : "unknown" });
  return tradeJson({ error: "Trading service unavailable; no new order will be retried automatically" }, 503);
}

async function boundedJson(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new TradingError("JSON body required", 415);
  if (Number(request.headers.get("content-length") || 0) > 20_000) throw new TradingError("Request too large", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new TradingError("Request body required");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 20_000) { await reader.cancel(); throw new TradingError("Request too large", 413); }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw new TradingError("Invalid JSON"); }
}

export async function tradingRequest<T extends z.ZodType>(request: Request, scope: string, schema: T) {
  const session = await getSession();
  if (!session) throw new TradingError("Sign in required", 401);
  const expected = process.env.APP_URL || (process.env.NODE_ENV !== "production" ? request.url : "");
  if (!expected || request.headers.get("origin") !== new URL(expected).origin) throw new TradingError("Invalid origin", 403);
  const key = request.headers.get("idempotency-key");
  if (!key || !/^[A-Za-z0-9_-]{16,100}$/.test(key)) throw new TradingError("Idempotency-Key required");
  const parsed = schema.safeParse(await boundedJson(request));
  if (!parsed.success) throw new TradingError("Invalid trading request");
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${session.user.id}))`;
    const count = await tx.tradingRequestAudit.count({ where: { userId: session.user.id, scope, createdAt: { gt: new Date(Date.now() - 60_000) } } });
    if (count >= 10) throw new TradingError("Trading request limit reached; try again in a minute", 429);
    await tx.tradingRequestAudit.create({ data: { userId: session.user.id, scope } });
  });
  return { userId: session.user.id, key, input: parsed.data as z.output<T> };
}

export async function requireTradeEligibility(request: Request, provider: TradingProvider, walletId: string, userId: string, adult: boolean, order = false) {
  if (!adult) throw new TradingError("Confirm that you are at least 21 and legally eligible", 403);
  const prefix = provider.toLowerCase();
  const [flags, wallet] = await Promise.all([
    prisma.featureFlag.findMany({ where: { key: { in: ["markets.read", "wallet.connect", `trading.${prefix}.quotes`, `trading.${prefix}`] } } }),
    prisma.connectedWallet.findFirst({ where: { id: walletId, userId, chain: provider === "DFLOW" ? "SOLANA" : "EVM", verifiedAt: { not: null }, revokedAt: null } }),
  ]);
  const enabled = (key: string) => flags.some((flag) => flag.key === key && flag.enabled);
  if (!enabled("markets.read") || !enabled("wallet.connect") || !enabled(`trading.${prefix}.quotes`)) throw new TradingError("Provider quote preparation is not enabled", 503);
  if (!wallet) throw new TradingError("Verified linked wallet required", 403);
  const geo = trustedGeo(request);
  if (!jurisdictionAllowed(provider, geo, process.env[`TRADING_${provider}_COUNTRIES`])) throw new TradingError("Your region is unavailable or could not be verified", 403);
  if (order && (!enabled(`trading.${prefix}`) || !rolloutAllowsOrders(provider, wallet.address))) throw new TradingError("Provider orders are not enabled for this rollout", 503);
  if (provider === "POLYMARKET") {
    // This checks provider availability at our egress, NOT the user's country. User location comes only from the authenticated edge evidence above.
    const response = await fetch("https://polymarket.com/api/geoblock", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
    if (!response.ok || !providerGeoAllows(await response.json())) throw new TradingError("Polymarket currently restricts order preparation", 403);
  } else {
    await requireDflowProof(wallet.address);
  }
  return { wallet, geo: geo!, adultAcknowledgedAt: new Date().toISOString(), ordersEnabled: enabled(`trading.${prefix}`) && rolloutAllowsOrders(provider, wallet.address) };
}

export async function requireDflowProof(address: string) {
  const response = await fetch(`https://proof.dflow.net/verify/${address}`, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7_000) });
  if (!response.ok) throw new TradingError("Proof/KYC status unavailable; trading remains blocked", 503);
  const raw = await response.json() as { verified?: unknown };
  if (raw.verified !== true) throw new TradingError(raw.verified === false ? "Current dFlow Proof/KYC verification required" : "Proof/KYC status unavailable", raw.verified === false ? 403 : 503);
}

export const quoteInput = z.object({
  walletId: z.string().min(10).max(100), mappingId: z.string().min(10).max(100),
  amountMicros: z.string().regex(/^[1-9]\d{0,8}$/).refine((value) => BigInt(value) >= 1_000_000n && BigInt(value) <= 25_000_000n),
  slippageBps: z.number().int().min(1).max(50), adult: z.literal(true),
}).strict();

export async function nflMapping(id: string, provider: TradingProvider) {
  const mapping = await prisma.externalMarketMapping.findFirst({ where: {
    id, provider, status: "VERIFIED", verifiedAt: { not: null },
    game: { status: { in: ["SCHEDULED", "LIVE"] }, league: { slug: "NFL" } },
  }, include: { game: { select: { id: true, scheduledAt: true, status: true, homeTeam: { select: { name: true } }, awayTeam: { select: { name: true } } } } } });
  if (!mapping) throw new TradingError("Verified active NFL market mapping required", 404);
  if (!managedMappingCurrent(mapping.evidence, mapping.game)) throw new TradingError("Market identity is stale or the schedule changed; wait for provider re-verification", 409);
  return mapping;
}

export async function requireNoUnresolvedOrder(userId: string, walletId: string, provider: TradingProvider) {
  const pending = await prisma.tradeIntent.findFirst({ where: { userId, provider, status: { in: ["SUBMITTING", "UNKNOWN", "ACCEPTED", "INCIDENT"] }, quote: { path: ["walletId"], equals: walletId } }, select: { id: true } });
  if (pending) throw new TradingError("This wallet has an unresolved order. Check its status before creating a replacement.", 409);
}

export function jsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value, (_, part) => typeof part === "bigint" ? part.toString() : part)) as Prisma.InputJsonValue;
}

export async function reserveSubmission(intentId: string, userId: string, response: unknown, providerOrderId?: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
    const intent = await tx.tradeIntent.findFirst({ where: { id: intentId, userId } });
    const quote = intent?.quote as { walletId?: unknown } | undefined;
    if (!intent || typeof quote?.walletId !== "string") throw new TradingError("Intent wallet evidence is missing", 409);
    const unresolved = await tx.tradeIntent.findFirst({ where: { id: { not: intentId }, userId, provider: intent.provider, status: { in: ["SUBMITTING", "UNKNOWN", "ACCEPTED", "INCIDENT"] }, quote: { path: ["walletId"], equals: quote.walletId } } });
    if (unresolved) throw new TradingError("Resolve this wallet's existing order before submitting another", 409);
    const claimed = await tx.tradeIntent.updateMany({ where: { id: intentId, userId, status: "QUOTED", expiresAt: { gt: new Date() } }, data: { status: "SUBMITTING" } });
    if (claimed.count !== 1) throw new TradingError("Intent is expired or already submitted; check its order status", 409);
    return tx.externalOrder.create({ data: { intentId, providerOrderId, status: "SUBMITTING", response: jsonValue(response) } });
  });
}
