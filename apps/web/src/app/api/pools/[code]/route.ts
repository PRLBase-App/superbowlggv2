import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBracketScoring, parseSquaresPayouts } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { loadPlusStatus } from "@/lib/plus/membership";
import { bracketWindow, getPlayoffField, getPool } from "@/lib/pools";
import { getSquaresBoard, squaresLocked } from "@/lib/squares";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  scoring: z.record(z.string(), z.number()).optional(),
  maxPerPlayer: z.number().int().min(1).max(100).optional(),
  reverse: z.boolean().optional(),
  payouts: z.record(z.string(), z.number()).optional(),
});

async function ownerContext(request: Request, code: string) {
  if (!sameOrigin(request)) return { error: NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 }) };
  const session = await getSession();
  if (!session?.user) return { error: NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 }) };
  const pool = await getPool(code);
  if (!pool) return { error: NextResponse.json({ error: "Pool not found", code: "NOT_FOUND" }, { status: 404 }) };
  if (pool.ownerId !== session.user.id) return { error: NextResponse.json({ error: "Only the organizer can do that", code: "FORBIDDEN" }, { status: 403 }) };
  return { pool, session };
}

/** Organizer settings: name, notes, color (SBGG+), bracket points or squares rules (until the lock). */
export async function PATCH(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const context = await ownerContext(request, (await params).code);
  if (context.error) return context.error;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid settings", code: "INVALID_REQUEST" }, { status: 400 });
  const input = parsed.data;
  if (input.color !== undefined && input.color !== null && !(await loadPlusStatus(context.pool.ownerId)).active) {
    return NextResponse.json({ error: "Pool colors come with SBGG+", code: "PLUS_REQUIRED" }, { status: 402 });
  }
  const squaresInput = input.maxPerPlayer !== undefined || input.reverse !== undefined || input.payouts !== undefined;
  if (input.scoring && (context.pool.type !== "BRACKET" || bracketWindow(await getPlayoffField(context.pool.season)) === "locked")) {
    return NextResponse.json({ error: "Points cannot change after picks lock", code: "LOCKED" }, { status: 409 });
  }
  if (squaresInput) {
    const board = context.pool.type === "SQUARES" ? await getSquaresBoard(context.pool.id) : null;
    if (!board || squaresLocked(board)) return NextResponse.json({ error: "Rules cannot change once the numbers are drawn", code: "LOCKED" }, { status: 409 });
    await prisma.squaresBoard.update({
      where: { poolId: board.poolId },
      data: {
        ...(input.maxPerPlayer !== undefined ? { maxPerPlayer: input.maxPerPlayer } : {}),
        ...(input.reverse !== undefined ? { reverse: input.reverse } : {}),
        ...(input.payouts !== undefined ? { payouts: parseSquaresPayouts(input.payouts) } : {}),
      },
    });
  }
  await prisma.pool.update({
    where: { id: context.pool.id },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.scoring ? { scoring: parseBracketScoring(input.scoring) } : {}),
    },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const context = await ownerContext(request, (await params).code);
  if (context.error) return context.error;
  await prisma.pool.delete({ where: { id: context.pool.id } });
  return NextResponse.json({ ok: true });
}
