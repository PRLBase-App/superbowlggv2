import { NextResponse } from "next/server";
import { getLiveCenterState } from "@/lib/live-state";

export const dynamic = "force-dynamic";

/** Public live-center snapshot for one game (field position, down & distance, win probability, team stats). */
export async function GET(_request: Request, { params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const state = await getLiveCenterState(gameId);
  if (!state) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(state, { headers: { "Cache-Control": state.status === "LIVE" ? "public, max-age=5, s-maxage=10" : "public, max-age=60, s-maxage=120" } });
}
