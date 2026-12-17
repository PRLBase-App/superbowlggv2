import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { ORPHAN_ERROR_TEXT, checkOrphanLeague, parseSleeperLeagueId } from "@/lib/orphans/sleeper";

const MAX_OPEN_PER_USER = 5;

const bodySchema = z.object({
  league: z.string().trim().min(6).max(300),
  rosterId: z.number().int().positive().optional(),
  teamName: z.string().trim().max(60).optional(),
  note: z.string().trim().max(500).optional(),
});

/** Lists an orphan team from a Sleeper dynasty league. The league is checked against Sleeper before anything is stored. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Send a Sleeper league link or ID", code: "INVALID_REQUEST" }, { status: 400 });

  const leagueId = parseSleeperLeagueId(parsed.data.league);
  if (!leagueId) return NextResponse.json({ error: "Send a Sleeper league link or ID", code: "INVALID_REQUEST" }, { status: 400 });

  const openCount = await prisma.orphanListing.count({ where: { ownerId: session.user.id, status: "OPEN" } });
  if (openCount >= MAX_OPEN_PER_USER) return NextResponse.json({ error: `You can have ${MAX_OPEN_PER_USER} open listings at a time`, code: "LIMIT" }, { status: 429 });

  const existing = await prisma.orphanListing.findUnique({ where: { sleeperLeagueId: leagueId }, select: { id: true } });
  if (existing) return NextResponse.json({ error: "This league is already listed", code: "DUPLICATE", id: existing.id }, { status: 409 });

  const check = await checkOrphanLeague(leagueId);
  if (!check.ok) return NextResponse.json({ error: ORPHAN_ERROR_TEXT[check.error], code: check.error }, { status: check.error === "UNAVAILABLE" ? 503 : 422 });

  const { league, orphanRosterIds } = check.value;
  if (orphanRosterIds.length > 1 && !parsed.data.rosterId) {
    return NextResponse.json({ error: "This league has more than one orphan team. Choose the roster to list.", code: "CHOOSE_ROSTER", rosterIds: orphanRosterIds }, { status: 422 });
  }
  const rosterId = parsed.data.rosterId ?? orphanRosterIds[0]!;
  if (!orphanRosterIds.includes(rosterId)) return NextResponse.json({ error: "That roster is not an orphan team in this league", code: "INVALID_ROSTER" }, { status: 422 });

  const listing = await prisma.orphanListing.create({
    data: {
      sleeperLeagueId: league.id,
      leagueName: league.name,
      season: league.season,
      leagueType: "DYNASTY",
      totalRosters: league.totalRosters,
      rosterId,
      teamName: parsed.data.teamName || null,
      note: parsed.data.note || null,
      ownerId: session.user.id,
    },
    select: { id: true },
  });
  return NextResponse.json({ id: listing.id }, { status: 201 });
}
