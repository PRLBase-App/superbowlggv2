import { NextResponse } from "next/server";
import { z } from "zod";
import { BRACKET_SLOTS, isCompleteBracket, sanitizePicks, type BracketPicks } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { bracketWindow, getPlayoffField, getPool } from "@/lib/pools";

const bodySchema = z.object({
  picks: z.partialRecord(z.enum(BRACKET_SLOTS), z.string().max(40)),
  tiebreaker: z.number().int().min(0).max(200).nullable().optional(),
});

/** Saves the member's bracket while picks are open. Invalid downstream picks are dropped server-side. */
export async function PUT(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const pool = await getPool((await params).code);
  if (!pool || pool.type !== "BRACKET") return NextResponse.json({ error: "Pool not found", code: "NOT_FOUND" }, { status: 404 });
  if (!pool.members.some((member) => member.userId === session.user.id)) return NextResponse.json({ error: "Join the pool first", code: "NOT_MEMBER" }, { status: 403 });
  const field = await getPlayoffField(pool.season);
  const window = bracketWindow(field);
  if (!field || window !== "open") return NextResponse.json({ error: window === "locked" ? "Picks are locked" : "Picks open when the playoff field is set", code: window === "locked" ? "LOCKED" : "NOT_OPEN" }, { status: 409 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid bracket", code: "INVALID_REQUEST" }, { status: 400 });
  const picks = sanitizePicks(field.seeds, parsed.data.picks as BracketPicks);
  const tiebreaker = parsed.data.tiebreaker ?? null;
  const complete = isCompleteBracket(field.seeds, picks) && tiebreaker !== null;
  await prisma.poolMember.update({
    where: { poolId_userId: { poolId: pool.id, userId: session.user.id } },
    data: { picks, tiebreaker, submittedAt: complete ? new Date() : null },
  });
  return NextResponse.json({ ok: true, picks, complete });
}
