import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { telegramWebhookSecret } from "@sbgg/core";
import { handleTelegramUpdate, telegramBot, type TelegramUpdate } from "@/lib/alerts";

export const dynamic = "force-dynamic";

function sameSecret(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** @sbggbot webhook. Telegram sends the secret registered with setWebhook in X-Telegram-Bot-Api-Secret-Token. */
export async function POST(request: Request) {
  const bot = telegramBot();
  if (!bot) return NextResponse.json({ error: "not configured" }, { status: 404 });
  if (!sameSecret(request.headers.get("x-telegram-bot-api-secret-token"), await telegramWebhookSecret(bot.token))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const update = (await request.json().catch(() => null)) as TelegramUpdate | null;
  if (update) {
    try {
      await handleTelegramUpdate(update);
    } catch (error) {
      // Acknowledge anyway: Telegram would otherwise redeliver the same update over and over.
      console.error("[alerts] telegram update failed", { updateId: update.update_id, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return NextResponse.json({ ok: true });
}
