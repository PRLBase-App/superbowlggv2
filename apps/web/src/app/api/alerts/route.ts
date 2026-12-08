import { NextResponse } from "next/server";
import { z } from "zod";
import { ALERT_LOCALES, ALERT_TYPES, FREE_ALERT_TEAM_LIMIT, FREE_ALERT_TYPES } from "@sbgg/core";
import { prisma } from "@sbgg/db";
import { getSession } from "@/lib/session";
import { sameOrigin } from "@/lib/plus/http";
import { loadPlusStatus } from "@/lib/plus/membership";

export const dynamic = "force-dynamic";

/** Link state for the settings page while it waits for the user to press Start in Telegram. */
export async function GET() {
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const profile = await prisma.alertProfile.findUnique({ where: { userId: session.user.id }, select: { chatId: true, telegramUsername: true, pausedAt: true } });
  return NextResponse.json({ linked: Boolean(profile?.chatId), username: profile?.telegramUsername ?? null, paused: Boolean(profile?.pausedAt) });
}

const patchSchema = z.object({
  teamIds: z.array(z.string().max(40)).max(40).optional(),
  types: z.array(z.enum(ALERT_TYPES)).max(ALERT_TYPES.length).optional(),
  spoilerFree: z.boolean().optional(),
  paused: z.boolean().optional(),
  locale: z.enum(ALERT_LOCALES).optional(),
});

/** Saves teams, alert types, spoiler-free mode, language and pause. Free accounts are limited server-side. */
export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request", code: "INVALID_REQUEST" }, { status: 400 });
  const input = parsed.data;
  const userId = session.user.id;
  const plus = (await loadPlusStatus(userId)).active;
  const teamIds = input.teamIds ? [...new Set(input.teamIds)] : undefined;
  const types = input.types ? [...new Set(input.types)] : undefined;
  if (!plus && ((teamIds && teamIds.length > FREE_ALERT_TEAM_LIMIT) || types?.some((type) => !FREE_ALERT_TYPES.includes(type)) || input.spoilerFree)) {
    return NextResponse.json({ error: "That needs SBGG+", code: "PLUS_REQUIRED" }, { status: 402 });
  }
  if (teamIds?.length) {
    const valid = await prisma.team.count({ where: { id: { in: teamIds }, league: { slug: "NFL" } } });
    if (valid !== teamIds.length) return NextResponse.json({ error: "Unknown team", code: "INVALID_REQUEST" }, { status: 400 });
  }
  const profile = await prisma.alertProfile.upsert({
    where: { userId },
    create: { userId, ...(types ? { types } : {}), spoilerFree: input.spoilerFree ?? false, ...(input.locale ? { locale: input.locale } : {}) },
    update: {
      ...(types ? { types } : {}),
      ...(input.spoilerFree !== undefined ? { spoilerFree: input.spoilerFree } : {}),
      ...(input.locale ? { locale: input.locale } : {}),
    },
    select: { chatId: true },
  });
  // One spoiler-free switch for the site and the alerts.
  if (input.spoilerFree !== undefined) await prisma.user.update({ where: { id: userId }, data: { spoilerFree: input.spoilerFree } });
  if (input.paused !== undefined && profile.chatId) {
    await prisma.alertProfile.update({ where: { userId }, data: { pausedAt: input.paused ? new Date() : null } });
  }
  if (teamIds) {
    // Keep existing rows (their order decides which team a lapsed free account keeps).
    await prisma.$transaction([
      prisma.alertTeam.deleteMany({ where: { userId, teamId: { notIn: teamIds } } }),
      prisma.alertTeam.createMany({ data: teamIds.map((teamId) => ({ userId, teamId })), skipDuplicates: true }),
    ]);
  }
  return NextResponse.json({ ok: true });
}

/** Disconnects Telegram (teams and types stay for a later reconnect). */
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in first", code: "AUTH_REQUIRED" }, { status: 401 });
  await prisma.alertProfile.updateMany({ where: { userId: session.user.id }, data: { chatId: null, telegramUsername: null, linkedAt: null, pausedAt: null, linkTokenHash: null, linkTokenExpiresAt: null } });
  return NextResponse.json({ ok: true });
}
