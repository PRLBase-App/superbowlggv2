import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { loadPlusStatus } from "@/lib/plus/membership";
import { getPool } from "@/lib/pools";

const bodySchema = z.object({ body: z.string().trim().min(1).max(500) });

/** Message board (pools run by an SBGG+ organizer). Members post; the organizer can delete. */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const pool = await getPool((await params).code);
  if (!pool) return NextResponse.json({ error: "Pool not found", code: "NOT_FOUND" }, { status: 404 });
  if (!pool.members.some((member) => member.userId === session.user.id)) return NextResponse.json({ error: "Join the pool first", code: "NOT_MEMBER" }, { status: 403 });
  if (!(await loadPlusStatus(pool.ownerId)).active) return NextResponse.json({ error: "The message board comes with SBGG+", code: "PLUS_REQUIRED" }, { status: 402 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write 1–500 characters", code: "INVALID_REQUEST" }, { status: 400 });
  const recent = await prisma.poolMessage.count({ where: { poolId: pool.id, userId: session.user.id, createdAt: { gte: new Date(Date.now() - 60_000) } } });
  if (recent >= 5) return NextResponse.json({ error: "Slow down a little", code: "RATE_LIMITED" }, { status: 429 });
  await prisma.poolMessage.create({ data: { poolId: pool.id, userId: session.user.id, body: parsed.data.body } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const pool = await getPool((await params).code);
  const id = new URL(request.url).searchParams.get("id");
  if (!pool || !id) return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  const message = await prisma.poolMessage.findFirst({ where: { id, poolId: pool.id }, select: { userId: true } });
  if (!message || (message.userId !== session.user.id && pool.ownerId !== session.user.id)) return NextResponse.json({ error: "Not allowed", code: "FORBIDDEN" }, { status: 403 });
  await prisma.poolMessage.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
