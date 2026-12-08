import { cache } from "react";
import { prisma } from "@sbgg/db";
import type { MessageKey } from "@/i18n/messages";
import { getPlusStatus } from "@/lib/plus/membership";
import { getSession } from "@/lib/session";

/** Whether the current reader is an SBGG+ member with spoiler-free mode on (for titles and other server text). */
export const getSpoilerFree = cache(async (): Promise<boolean> => {
  const session = await getSession();
  if (!session?.user.spoilerFree) return false;
  return (await getPlusStatus(session.user.id)).active;
});

/** Message key for a 1–5 "worth watching" rating. */
export function watchLabelKey(value: number): MessageKey {
  return `ui.spoiler.watch.${Math.max(1, Math.min(5, Math.round(value)))}` as MessageKey;
}

/** Whether a game has a result a spoiler-free reader should not see. */
export function hasResult(status: string): boolean {
  return status === "LIVE" || status === "FINAL";
}

export async function setSpoilerFree(userId: string, on: boolean): Promise<void> {
  await prisma.$transaction([prisma.user.update({ where: { id: userId }, data: { spoilerFree: on } }), prisma.alertProfile.updateMany({ where: { userId }, data: { spoilerFree: on } })]);
}
