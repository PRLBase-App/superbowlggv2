import { alertLocale, entitles, env, poolReminderMessage, telegramCall, telegramMessage } from "@sbgg/core";
import { prisma } from "@sbgg/db";

const HOUR = 3_600_000;

/** Reminder stage for the time left before the lock: one a day ahead, one two hours ahead. */
export function reminderStage(lockAt: Date, now: Date): "24h" | "2h" | null {
  const left = lockAt.getTime() - now.getTime();
  if (left <= 0 || left > 24 * HOUR) return null;
  return left <= 2 * HOUR ? "2h" : "24h";
}

/**
 * SBGG+ pools: Telegram reminders to members whose bracket is not complete. Members need a linked Telegram chat;
 * each member gets each stage once (AlertDelivery is the ledger).
 */
export async function sendPoolReminders(now = new Date()): Promise<{ sent: number }> {
  const configuration = env();
  const token = configuration.TELEGRAM_BOT_TOKEN;
  if (!token) return { sent: 0 };
  const field = await prisma.playoffField.findFirst({ where: { final: true, lockAt: { gt: now, lte: new Date(now.getTime() + 24 * HOUR) } }, orderBy: { season: "desc" } });
  if (!field?.lockAt) return { sent: 0 };
  const stage = reminderStage(field.lockAt, now);
  if (!stage) return { sent: 0 };
  const pools = await prisma.pool.findMany({
    where: { season: field.season, type: "BRACKET", members: { some: { submittedAt: null } } },
    select: { id: true, code: true, name: true, ownerId: true, members: { where: { submittedAt: null }, select: { userId: true } } },
  });
  if (!pools.length) return { sent: 0 };
  const memberships = await prisma.membership.findMany({ where: { userId: { in: [...new Set(pools.map((pool) => pool.ownerId))] }, status: { in: ["ACTIVE", "PAST_DUE", "CANCELED"] } }, select: { userId: true, plan: true, status: true, currentPeriodEnd: true } });
  const plusOwners = new Set(memberships.filter((row) => entitles(row, now)).map((row) => row.userId));
  const appUrl = new URL(configuration.APP_URL).origin;
  const hours = Math.max(1, Math.round((field.lockAt.getTime() - now.getTime()) / HOUR));
  let sent = 0;
  for (const pool of pools) {
    if (!plusOwners.has(pool.ownerId)) continue;
    const profiles = await prisma.alertProfile.findMany({ where: { userId: { in: pool.members.map((member) => member.userId) }, chatId: { not: null }, pausedAt: null }, select: { userId: true, chatId: true, locale: true } });
    if (!profiles.length) continue;
    const key = `poolreminder:${pool.id}:${stage}`;
    const event = await prisma.alertEvent.upsert({ where: { key }, create: { key, types: [], teamIds: [], payload: { kind: "poolreminder", poolId: pool.id, stage }, dispatchedAt: now }, update: {}, select: { id: true } });
    for (const profile of profiles) {
      try {
        await prisma.alertDelivery.create({ data: { eventId: event.id, userId: profile.userId, status: "SENDING" } });
      } catch {
        continue;
      }
      const locale = alertLocale(profile.locale);
      const message = poolReminderMessage(locale, { pool: pool.name, hours, url: `${appUrl}${locale === "en" ? "" : `/${locale}`}/pools/${pool.code}/bracket` });
      const result = await telegramCall(token, "sendMessage", telegramMessage(profile.chatId!, message.text, { url: message.url, label: message.button }));
      await prisma.alertDelivery.update({ where: { eventId_userId: { eventId: event.id, userId: profile.userId } }, data: { status: result.ok ? "SENT" : "FAILED", error: result.ok ? null : (result.description ?? "").slice(0, 300) } });
      if (result.ok) sent += 1;
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  }
  return { sent };
}
