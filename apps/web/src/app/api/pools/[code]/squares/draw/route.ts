import { NextResponse } from "next/server";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { getPool } from "@/lib/pools";
import { drawDigits, getSquaresBoard } from "@/lib/squares";

/** The organizer draws the numbers; this locks the board. Otherwise the worker draws them 15 minutes before kickoff. */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const pool = await getPool((await params).code);
  if (!pool || pool.type !== "SQUARES") return NextResponse.json({ error: "Pool not found", code: "NOT_FOUND" }, { status: 404 });
  if (pool.ownerId !== session.user.id) return NextResponse.json({ error: "Only the organizer can do that", code: "FORBIDDEN" }, { status: 403 });
  const board = await getSquaresBoard(pool.id);
  if (!board) return NextResponse.json({ error: "Pool not found", code: "NOT_FOUND" }, { status: 404 });
  if (board.drawnAt) return NextResponse.json({ error: "The numbers are already drawn", code: "ALREADY_DRAWN" }, { status: 409 });
  if (!(await prisma.squaresCell.count({ where: { poolId: pool.id } }))) return NextResponse.json({ error: "Claim some squares first", code: "EMPTY" }, { status: 409 });
  const digits = drawDigits();
  const result = await prisma.squaresBoard.updateMany({ where: { poolId: pool.id, drawnAt: null }, data: { ...digits, drawnAt: new Date() } });
  if (!result.count) return NextResponse.json({ error: "The numbers are already drawn", code: "ALREADY_DRAWN" }, { status: 409 });
  return NextResponse.json({ ok: true, ...digits });
}
