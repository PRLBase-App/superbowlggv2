import { NextResponse } from "next/server";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { releaseOpenSquares } from "@/lib/squares";
import { sameOrigin } from "@/lib/plus/http";
import { loadPlusStatus } from "@/lib/plus/membership";
import { getPool, poolLimits } from "@/lib/pools";

/** Join by invite link. The organizer's plan decides how many members fit. */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const pool = await getPool((await params).code);
  if (!pool) return NextResponse.json({ error: "Pool not found", code: "NOT_FOUND" }, { status: 404 });
  if (pool.members.some((member) => member.userId === session.user.id)) return NextResponse.json({ ok: true });
  const limit = poolLimits((await loadPlusStatus(pool.ownerId)).active).members;
  if (pool.members.length >= limit) return NextResponse.json({ error: "This pool is full", code: "FULL" }, { status: 409 });
  await prisma.poolMember.create({ data: { poolId: pool.id, userId: session.user.id } });
  return NextResponse.json({ ok: true });
}

/** Leave a pool (the organizer deletes it instead). */
export async function DELETE(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const pool = await getPool((await params).code);
  if (!pool) return NextResponse.json({ error: "Pool not found", code: "NOT_FOUND" }, { status: 404 });
  if (pool.ownerId === session.user.id) return NextResponse.json({ error: "Organizers delete the pool instead", code: "OWNER" }, { status: 409 });
  await prisma.poolMember.deleteMany({ where: { poolId: pool.id, userId: session.user.id } });
  await releaseOpenSquares(pool.id, session.user.id);
  return NextResponse.json({ ok: true });
}
