import { NextResponse } from "next/server";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";

/** Toggles the signed-in user's interest. The owner sees only the count; contact happens through Sleeper. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in to show interest", code: "AUTH_REQUIRED" }, { status: 401 });
  const { id } = await params;
  const listing = await prisma.orphanListing.findUnique({ where: { id }, select: { ownerId: true, status: true } });
  if (!listing || listing.status !== "OPEN") return NextResponse.json({ error: "This listing is closed", code: "NOT_OPEN" }, { status: 404 });
  if (listing.ownerId === session.user.id) return NextResponse.json({ error: "This is your own listing", code: "OWN_LISTING" }, { status: 400 });

  const key = { listingId_userId: { listingId: id, userId: session.user.id } };
  const existing = await prisma.orphanInterest.findUnique({ where: key, select: { id: true } });
  if (existing) await prisma.orphanInterest.delete({ where: key });
  else await prisma.orphanInterest.create({ data: { listingId: id, userId: session.user.id } });
  const count = await prisma.orphanInterest.count({ where: { listingId: id } });
  return NextResponse.json({ interested: !existing, count });
}
