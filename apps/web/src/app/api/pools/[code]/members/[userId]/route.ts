import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { releaseOpenSquares } from "@/lib/squares";
import { sameOrigin } from "@/lib/plus/http";
import { loadPlusStatus } from "@/lib/plus/membership";
import { getPool } from "@/lib/pools";

const patchSchema = z.object({ paid: z.boolean().optional(), paymentNote: z.string().trim().max(200).nullable().optional() });

async function organizer(request: Request, params: Promise<{ code: string; userId: string }>) {
  if (!sameOrigin(request)) return { error: NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 }) };
  const session = await getSession();
  if (!session?.user) return { error: NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 }) };
  const { code, userId } = await params;
  const pool = await getPool(code);
  if (!pool) return { error: NextResponse.json({ error: "Pool not found", code: "NOT_FOUND" }, { status: 404 }) };
  if (pool.ownerId !== session.user.id) return { error: NextResponse.json({ error: "Only the organizer can do that", code: "FORBIDDEN" }, { status: 403 }) };
  if (!pool.members.some((member) => member.userId === userId)) return { error: NextResponse.json({ error: "Not a member", code: "NOT_FOUND" }, { status: 404 }) };
  return { pool, userId };
}

/** Payment tracker (SBGG+): the organizer marks who paid. Notes only; no money moves through superbowl.gg. */
export async function PATCH(request: Request, { params }: { params: Promise<{ code: string; userId: string }> }) {
  const context = await organizer(request, params);
  if (context.error) return context.error;
  if (!(await loadPlusStatus(context.pool.ownerId)).active) return NextResponse.json({ error: "The payment tracker comes with SBGG+", code: "PLUS_REQUIRED" }, { status: 402 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request", code: "INVALID_REQUEST" }, { status: 400 });
  await prisma.poolMember.update({
    where: { poolId_userId: { poolId: context.pool.id, userId: context.userId } },
    data: { ...(parsed.data.paid !== undefined ? { paid: parsed.data.paid } : {}), ...(parsed.data.paymentNote !== undefined ? { paymentNote: parsed.data.paymentNote || null } : {}) },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ code: string; userId: string }> }) {
  const context = await organizer(request, params);
  if (context.error) return context.error;
  if (context.userId === context.pool.ownerId) return NextResponse.json({ error: "Organizers cannot remove themselves", code: "OWNER" }, { status: 409 });
  await prisma.poolMember.delete({ where: { poolId_userId: { poolId: context.pool.id, userId: context.userId } } });
  await releaseOpenSquares(context.pool.id, context.userId);
  return NextResponse.json({ ok: true });
}
