import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sbgg/db";
import { requireAdmin } from "@/lib/session";
import { validMarketIdentity } from "@/lib/external-market-mapping";

const createSchema = z.object({
  gameId: z.string().min(10), provider: z.enum(["POLYMARKET", "DFLOW"]),
  providerEventId: z.string().trim().min(1).max(200),
  providerMarketId: z.string().trim().min(10).max(100),
  label: z.string().trim().min(5).max(200), url: z.string().url().nullable().default(null),
});
const verifySchema = z.object({ id: z.string().min(10), verificationNote: z.string().trim().min(20).max(500) });

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const expected = process.env.APP_URL ? new URL(process.env.APP_URL).origin : new URL(request.url).origin;
  return origin === expected;
}

export async function POST(request: Request) {
  const session = await requireAdmin();
  if (session.user.role !== "SUPER_ADMIN" || !sameOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid market mapping" }, { status: 400 });
  const input = parsed.data;
  if (!validMarketIdentity(input.provider, input.providerMarketId, input.url)) return NextResponse.json({ error: "Invalid provider market identity" }, { status: 400 });
  const game = await prisma.game.findUnique({ where: { id: input.gameId }, select: { id: true, league: { select: { slug: true } } } });
  if (!game || game.league.slug !== "NFL") return NextResponse.json({ error: "NFL game not found" }, { status: 404 });
  const mapping = await prisma.externalMarketMapping.upsert({
    where: { provider_providerMarketId: { provider: input.provider, providerMarketId: input.providerMarketId } },
    create: { ...input, status: "REVIEW" },
    update: { ...input, status: "REVIEW", verifiedAt: null },
  });
  await prisma.adminAuditLog.create({ data: { adminId: session.user.id, action: "externalMarketMapping.review", entityType: "ExternalMarketMapping", entityId: mapping.id, details: { gameId: input.gameId, provider: input.provider, marketId: input.providerMarketId } } });
  return NextResponse.json({ id: mapping.id, status: mapping.status }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await requireAdmin();
  if (session.user.role !== "SUPER_ADMIN" || !sameOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = verifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Verification note required" }, { status: 400 });
  const mapping = await prisma.externalMarketMapping.findUnique({ where: { id: parsed.data.id } });
  if (!mapping || mapping.status !== "REVIEW") return NextResponse.json({ error: "Mapping is not awaiting review" }, { status: 409 });
  if (!validMarketIdentity(mapping.provider, mapping.providerMarketId, mapping.url)) return NextResponse.json({ error: "Invalid provider identity" }, { status: 400 });
  await prisma.$transaction([
    prisma.externalMarketMapping.update({ where: { id: mapping.id }, data: { status: "VERIFIED", verifiedAt: new Date() } }),
    prisma.adminAuditLog.create({ data: { adminId: session.user.id, action: "externalMarketMapping.verify", entityType: "ExternalMarketMapping", entityId: mapping.id, details: { note: parsed.data.verificationNote } } }),
  ]);
  return NextResponse.json({ ok: true, id: mapping.id });
}
