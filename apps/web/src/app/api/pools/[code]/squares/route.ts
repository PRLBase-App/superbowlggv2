import { NextResponse } from "next/server";
import { z } from "zod";
import { isSquaresCell } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { loadPlusStatus } from "@/lib/plus/membership";
import { getPool, poolLimits } from "@/lib/pools";
import { getSquaresBoard, playerKeys, squaresLocked } from "@/lib/squares";

const bodySchema = z.object({
  cell: z.number().int(),
  /** Organizer only: give the square to a member or a name, or clear it (null). Members omit it to toggle their own. */
  assign: z.union([z.object({ userId: z.string().max(40) }), z.object({ guestName: z.string().trim().min(1).max(40) }), z.null()]).optional(),
});

const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status });

/** Claim or release a square while the board is open (before the numbers are drawn and before kickoff). */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!sameOrigin(request)) return json({ error: "Forbidden", code: "FORBIDDEN" }, 403);
  const session = await getSession();
  if (!session?.user) return json({ error: "Sign in first", code: "AUTH_REQUIRED" }, 401);
  const pool = await getPool((await params).code);
  if (!pool || pool.type !== "SQUARES") return json({ error: "Pool not found", code: "NOT_FOUND" }, 404);
  if (!pool.members.some((member) => member.userId === session.user.id)) return json({ error: "Join the pool first", code: "NOT_MEMBER" }, 403);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !isSquaresCell(parsed.data.cell)) return json({ error: "Invalid square", code: "INVALID_REQUEST" }, 400);
  const { cell, assign } = parsed.data;
  const board = await getSquaresBoard(pool.id);
  if (!board) return json({ error: "Pool not found", code: "NOT_FOUND" }, 404);
  if (squaresLocked(board)) return json({ error: "The board is locked", code: "LOCKED" }, 409);
  const organizer = pool.ownerId === session.user.id;
  const key = { poolId_cell: { poolId: pool.id, cell } };
  const existing = await prisma.squaresCell.findUnique({ where: key, select: { userId: true, guestName: true } });

  if (assign !== undefined) {
    if (!organizer) return json({ error: "Only the organizer can do that", code: "FORBIDDEN" }, 403);
    if (assign === null) {
      await prisma.squaresCell.deleteMany({ where: { poolId: pool.id, cell } });
      return json({ ok: true, cell, owner: null });
    }
    if ("userId" in assign && !pool.members.some((member) => member.userId === assign.userId)) return json({ error: "Not a member", code: "NOT_MEMBER" }, 400);
    const owner = "userId" in assign ? { userId: assign.userId, guestName: null } : { userId: null, guestName: assign.guestName };
    const cells = await prisma.squaresCell.findMany({ where: { poolId: pool.id, NOT: { cell } }, select: { userId: true, guestName: true } });
    const players = playerKeys([...cells, owner]);
    if (players.size > poolLimits((await loadPlusStatus(pool.ownerId)).active).members) return json({ error: "This pool is full", code: "FULL" }, 409);
    await prisma.squaresCell.upsert({ where: key, create: { poolId: pool.id, cell, ...owner }, update: { ...owner, claimedAt: new Date() } });
    return json({ ok: true, cell, owner });
  }

  if (existing) {
    if (existing.userId !== session.user.id) return json({ error: "That square is taken", code: "TAKEN" }, 409);
    await prisma.squaresCell.delete({ where: key });
    return json({ ok: true, cell, owner: null });
  }
  const mine = await prisma.squaresCell.count({ where: { poolId: pool.id, userId: session.user.id } });
  if (mine >= board.maxPerPlayer) return json({ error: `Up to ${board.maxPerPlayer} squares each`, code: "MAX_SQUARES", max: board.maxPerPlayer }, 409);
  try {
    await prisma.squaresCell.create({ data: { poolId: pool.id, cell, userId: session.user.id } });
  } catch {
    return json({ error: "That square is taken", code: "TAKEN" }, 409);
  }
  return json({ ok: true, cell, owner: { userId: session.user.id } });
}
