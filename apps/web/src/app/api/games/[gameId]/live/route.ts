import { NextResponse } from "next/server";
import { prisma } from "@sbgg/db";
import { liveFreshness } from "@/lib/live-freshness";
import { liveEventCursorTime, mergeLiveEventPage } from "@/lib/live-event-page";

export const dynamic = "force-dynamic";

function decodeCursor(value: string | null): { at: Date; id: string } | null {
  if (!value) return null;
  if (value.length > 300) throw new Error("Invalid cursor");
  try {
    const [timestamp, id] = Buffer.from(value, "base64url").toString("utf8").split("|");
    const at = new Date(timestamp ?? "");
    if (Number.isNaN(at.getTime()) || !id || !/^[a-z0-9]{10,40}$/.test(id)) throw new Error("Invalid cursor");
    return { at, id };
  } catch { throw new Error("Invalid cursor"); }
}

export async function GET(request: Request, { params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  let after: ReturnType<typeof decodeCursor>;
  try { after = decodeCursor(new URL(request.url).searchParams.get("after")); }
  catch { return NextResponse.json({ error: "Invalid cursor" }, { status: 400 }); }
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: { status: true, quarter: true, clock: true, homeScore: true, awayScore: true, providerUpdatedAt: true, liveSource: true },
  });
  if (!game) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const select = {
    id: true, type: true, quarter: true, clock: true, description: true,
    homeScore: true, awayScore: true, observedAt: true, providerUpdatedAt: true,
    correctedAt: true, revision: true, provider: true, sequence: true,
  } as const;
  const [observed, corrected, playByPlay] = await Promise.all([prisma.gameEvent.findMany({
    where: {
      gameId, correctedAt: null,
      ...(after ? { OR: [{ observedAt: { gt: after.at } }, { observedAt: after.at, id: { gt: after.id } }] } : {}),
    },
    orderBy: [{ observedAt: "asc" }, { id: "asc" }],
    take: 100,
    select,
  }), prisma.gameEvent.findMany({
    where: {
      gameId, correctedAt: { not: null },
      ...(after ? { OR: [{ correctedAt: { gt: after.at } }, { correctedAt: after.at, id: { gt: after.id } }] } : {}),
    },
    orderBy: [{ correctedAt: "asc" }, { id: "asc" }],
    take: 100,
    select,
  }), prisma.gameEvent.findFirst({ where: { gameId, provider: "nflverse" }, select: { id: true } })]);
  const updates = mergeLiveEventPage(observed, corrected);
  const last = updates.at(-1);
  const cursor = last ? Buffer.from(`${liveEventCursorTime(last).toISOString()}|${last.id}`).toString("base64url") : new URL(request.url).searchParams.get("after");
  return NextResponse.json({
    status: game.status,
    homeScore: game.homeScore,
    awayScore: game.awayScore,
    quarter: game.quarter,
    clock: game.clock,
    updates,
    cursor,
    source: game.liveSource ?? "sports provider",
    lastUpdatedAt: game.providerUpdatedAt,
    freshness: liveFreshness(game.status, game.providerUpdatedAt),
    playByPlayAvailable: Boolean(playByPlay),
  }, { headers: { "Cache-Control": "no-store" } });
}
