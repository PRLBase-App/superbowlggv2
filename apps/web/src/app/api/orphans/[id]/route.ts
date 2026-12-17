import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";

const bodySchema = z.object({ status: z.literal("CLOSED") });

/** The listing owner closes it once the team has a new manager. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const { id } = await params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request", code: "INVALID_REQUEST" }, { status: 400 });
  const listing = await prisma.orphanListing.findUnique({ where: { id }, select: { ownerId: true } });
  if (!listing) return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  if (listing.ownerId !== session.user.id) return NextResponse.json({ error: "Only the listing owner can close it", code: "FORBIDDEN" }, { status: 403 });
  await prisma.orphanListing.update({ where: { id }, data: { status: "CLOSED" } });
  return NextResponse.json({ ok: true });
}
