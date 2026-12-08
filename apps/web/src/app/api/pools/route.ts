import { NextResponse } from "next/server";
import { z } from "zod";
import { DEFAULT_BRACKET_SCORING, parseBracketScoring, parseSquaresPayouts } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { loadPlusStatus } from "@/lib/plus/membership";
import { currentPoolSeason, newPoolCode, poolLimits } from "@/lib/pools";
import { findSuperBowlGame } from "@/lib/squares";

const bodySchema = z.object({
  type: z.enum(["BRACKET", "SQUARES"]).default("BRACKET"),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).optional(),
  scoring: z.record(z.string(), z.number()).optional(),
  /** Squares: a specific upcoming game, or null/absent for the Super Bowl. */
  gameId: z.string().max(40).nullable().optional(),
  maxPerPlayer: z.number().int().min(1).max(100).optional(),
  reverse: z.boolean().optional(),
  payouts: z.record(z.string(), z.number()).optional(),
});

/** Creates a playoff bracket or squares pool; the organizer joins it right away. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Give your pool a name (2–60 characters)", code: "INVALID_REQUEST" }, { status: 400 });
  const input = parsed.data;

  let season = await currentPoolSeason();
  let gameId: string | null = null;
  if (input.type === "SQUARES" && input.gameId) {
    const game = await prisma.game.findFirst({
      where: { id: input.gameId, league: { slug: "NFL" }, status: "SCHEDULED", scheduledAt: { gt: new Date() } },
      select: { id: true, season: { select: { year: true } } },
    });
    if (!game) return NextResponse.json({ error: "Pick an upcoming NFL game", code: "INVALID_GAME" }, { status: 400 });
    gameId = game.id;
    season = game.season.year;
  } else if (input.type === "SQUARES") {
    gameId = (await findSuperBowlGame(season))?.id ?? null;
  }

  const plus = (await loadPlusStatus(session.user.id)).active;
  const owned = await prisma.pool.count({ where: { ownerId: session.user.id, season } });
  if (owned >= poolLimits(plus).pools) {
    return NextResponse.json({ error: plus ? "You reached the pool limit" : "Free accounts can run one pool. SBGG+ runs as many as you like.", code: plus ? "LIMIT" : "PLUS_REQUIRED" }, { status: plus ? 409 : 402 });
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const pool = await prisma.pool.create({
        data: {
          code: newPoolCode(),
          type: input.type,
          season,
          name: input.name,
          description: input.description || null,
          ownerId: session.user.id,
          scoring: input.type === "BRACKET" ? (input.scoring ? parseBracketScoring(input.scoring) : DEFAULT_BRACKET_SCORING) : {},
          members: { create: { userId: session.user.id } },
          ...(input.type === "SQUARES"
            ? {
                squares: {
                  create: {
                    gameId,
                    superBowl: !input.gameId,
                    maxPerPlayer: input.maxPerPlayer ?? 10,
                    reverse: input.reverse ?? false,
                    payouts: parseSquaresPayouts(input.payouts),
                    columnDigits: [],
                    rowDigits: [],
                  },
                },
              }
            : {}),
        },
        select: { code: true },
      });
      return NextResponse.json({ code: pool.code });
    } catch (error) {
      if (!(error instanceof Error && error.message.includes("Unique constraint"))) throw error;
    }
  }
  return NextResponse.json({ error: "Please try again", code: "RETRY" }, { status: 503 });
}
